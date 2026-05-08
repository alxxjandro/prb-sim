/**
 * geology.js — Stratigraphy with organic surface displacement via simplex noise.
 * Three displaced horizontal surfaces: terrain top, fill/aquifer interface,
 * aquifer/aquitard interface. Layer bodies remain flat boxes (straight lateral
 * faces). Aquifer body carries per-vertex colour variation.
 * Exports createGeology(scene) → { fill, aquifer, aquitard }
 *         getSurfaceHeightAt(x, z) → world Y of terrain surface
 */

import * as THREE from 'three'
import { createNoise2D } from 'simplex-noise'
import { COLORS, DIM } from '../config.js'

// ── Seeded PRNG (Mulberry32) — no extra dependency ────────────────────────────
function _prng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// ── Noise instances (different seeds → independent fields) ────────────────────
const _nSurface = createNoise2D(_prng(42))   // terrain top
const _nFillAq  = createNoise2D(_prng(137))  // fill / aquifer boundary
const _nAqAqt   = createNoise2D(_prng(251))  // aquifer / aquitard boundary
const _nColor   = createNoise2D(_prng(93))   // aquifer vertex colour

// ── Displacement parameters ───────────────────────────────────────────────────
const SURF_AMP   = 0.30; const SURF_FREQ   = 0.15
const FILLAQ_AMP = 0.15; const FILLAQ_FREQ = 0.12
const AQAQT_AMP  = 0.20; const AQAQT_FREQ  = 0.10

// ── Base elevations ───────────────────────────────────────────────────────────
const Y_SURFACE = DIM.FILL_Y + DIM.FILL_H / 2       // 3.0
const Y_FILLAQ  = DIM.WATER_TABLE_Y                  // 2.5
const Y_AQAQT   = DIM.AQUITARD_Y + DIM.AQUITARD_H / 2  // −1.5

// ── Exported surface sampler (used by Fase 11 for vegetation placement) ───────
export function getSurfaceHeightAt(x, z) {
  // abs-only: surface always bumps UP from 3.0 — never dips below fill body top
  return Y_SURFACE + Math.abs(_nSurface(x * SURF_FREQ, z * SURF_FREQ)) * SURF_AMP
}

// ── Internal interface samplers ───────────────────────────────────────────────
function _fillAqY(x, z) {
  return Y_FILLAQ + _nFillAq(x * FILLAQ_FREQ, z * FILLAQ_FREQ) * FILLAQ_AMP
}

function _aqAqtY(x, z) {
  // Taper to zero within ±2.5 m of the barrier (x=0) so the interface never
  // undercuts the barrier base at y=−2.5.
  const taper = Math.min(1, Math.abs(x) / 2.5)
  return Y_AQAQT + _nAqAqt(x * AQAQT_FREQ, z * AQAQT_FREQ) * AQAQT_AMP * taper
}

// ── Main export ───────────────────────────────────────────────────────────────
export function createGeology(scene) {
  // Flat layer bodies (provide the four straight lateral faces + bottom/top)
  const fill     = _makeBox(scene, DIM.SCENE_X, DIM.FILL_H,     DIM.SCENE_Z,
                             DIM.FILL_Y,     COLORS.FILL)
  const aquitard = _makeBox(scene, DIM.SCENE_X, DIM.AQUITARD_H, DIM.SCENE_Z,
                             DIM.AQUITARD_Y, COLORS.AQUITARD)
  const aquifer  = _makeAquifer(scene)

  // Displaced horizontal surfaces (cover the flat tops / layer interfaces)
  _makeDisplacedSurface(scene, getSurfaceHeightAt,
    new THREE.MeshStandardMaterial({ color: COLORS.FILL }))

  _makeDisplacedSurface(scene, _fillAqY,
    new THREE.MeshStandardMaterial({ color: COLORS.FILL, side: THREE.DoubleSide }))

  _makeDisplacedSurface(scene, _aqAqtY,
    new THREE.MeshStandardMaterial({ color: COLORS.AQUITARD, side: THREE.DoubleSide }))

  _makeWaterTable(scene)

  // Vegetation is handled by vegetation.js (Fase 11) using getSurfaceHeightAt
  return { fill, aquifer, aquitard, getSurfaceHeightAt }
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function _makeBox(scene, w, h, d, centerY, color, extra = {}) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color, ...extra })
  )
  mesh.position.y = centerY
  scene.add(mesh)
  return mesh
}

// Aquifer: transparent box with low-frequency per-vertex colour variation
function _makeAquifer(scene) {
  const segX = 32, segY = 4, segZ = 16
  const geo  = new THREE.BoxGeometry(
    DIM.SCENE_X, DIM.AQUIFER_H, DIM.SCENE_Z, segX, segY, segZ
  )

  const base = new THREE.Color(COLORS.AQUIFER)  // #d4b896
  const pos  = geo.attributes.position.array
  const n    = pos.length / 3
  const cols = new Float32Array(n * 3)

  for (let i = 0; i < n; i++) {
    // pos x/z are local coords; mesh.position.y = AQUIFER_Y but x/z unchanged
    const t = _nColor(pos[i * 3] * 0.08, pos[i * 3 + 2] * 0.08) * 0.10
    cols[i * 3]     = Math.max(0, Math.min(1, base.r + t))
    cols[i * 3 + 1] = Math.max(0, Math.min(1, base.g + t))
    cols[i * 3 + 2] = Math.max(0, Math.min(1, base.b + t))
  }

  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3))

  const mesh = new THREE.Mesh(geo,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      transparent:  true,
      opacity:      0.72,
    })
  )
  mesh.position.y = DIM.AQUIFER_Y
  scene.add(mesh)
  return mesh
}

// Build a PlaneGeometry (64×32 segments), rotate to horizontal (XZ),
// displace each vertex Y via heightFn(x,z), then recompute normals.
function _makeDisplacedSurface(scene, heightFn, material, segX = 64, segZ = 32) {
  const geo = new THREE.PlaneGeometry(DIM.SCENE_X, DIM.SCENE_Z, segX, segZ)
  geo.rotateX(-Math.PI / 2)  // XY-plane → XZ-plane, normal = +Y

  const pos = geo.attributes.position.array
  for (let i = 0; i < pos.length; i += 3) {
    // After rotateX the array holds: [x, 0, z] per vertex
    pos[i + 1] = heightFn(pos[i], pos[i + 2])
  }
  geo.attributes.position.needsUpdate = true
  geo.computeVertexNormals()

  const mesh = new THREE.Mesh(geo, material)
  scene.add(mesh)
  return mesh
}

// Wavy water-table indicator: dense polylines sampling the fill/aquifer
// interface so the dashed line follows the displaced boundary.
function _makeWaterTable(scene) {
  const mat = new THREE.LineDashedMaterial({
    color: COLORS.TREATED, opacity: 0.5, transparent: true,
    dashSize: 0.4, gapSize: 0.25,
  })

  const N_X = 64, N_Z = 32
  const hx  = DIM.SCENE_X / 2
  const hz  = DIM.SCENE_Z / 2

  // Along X at z=0
  const ptsX = []
  for (let j = 0; j <= N_X; j++) {
    const x = -hx + j * (DIM.SCENE_X / N_X)
    ptsX.push(new THREE.Vector3(x, _fillAqY(x, 0), 0))
  }
  const lx = new THREE.Line(new THREE.BufferGeometry().setFromPoints(ptsX), mat)
  lx.computeLineDistances()
  scene.add(lx)

  // Along Z at x=0
  const ptsZ = []
  for (let j = 0; j <= N_Z; j++) {
    const z = -hz + j * (DIM.SCENE_Z / N_Z)
    ptsZ.push(new THREE.Vector3(0, _fillAqY(0, z), z))
  }
  const lz = new THREE.Line(new THREE.BufferGeometry().setFromPoints(ptsZ), mat.clone())
  lz.computeLineDistances()
  scene.add(lz)
}

