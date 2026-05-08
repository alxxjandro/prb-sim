/**
 * vegetation.js — Dense, varied surface vegetation planted on the displaced
 * terrain via geology.getSurfaceHeightAt(x, z).
 * Uses InstancedMesh throughout: 8 draw calls cover all 70 objects.
 * Randomness is non-deterministic (Math.random) — positions vary per load,
 * which is acceptable for a demo.
 * Exports createVegetation(scene, geology).
 */

import * as THREE from 'three'

// ── Counts (total = 70, within the ≤80 FPS budget) ───────────────────────────
const N_TREES  = 40
const N_ROCKS  = 18
const N_BUSHES = 12

// ── Placement bounds (kept inside the scene envelope) ────────────────────────
const X_MIN = -9, X_MAX = 9
const Z_MIN = -3.5, Z_MAX = 3.5

// No trees within this horizontal radius of the barrier (x=0, z=0)
// — keeps the "Barrera ZVI" label readable.
const BARRIER_CLEAR = 1.5

// ── Tree type definitions ─────────────────────────────────────────────────────
//   trunkH        — trunk height in local geometry units (before uniform scale)
//   foliageHalfH  — centre offset above trunk top (half-height or radius × scaleY)
//   foliageScaleY — non-uniform Y stretch applied to foliage (1 = none)
const TREE_DEFS = {
  A: {                                          // pino (pine)
    foliageColor:  '#2d5a2d',
    foliageGeo:    () => new THREE.ConeGeometry(0.25, 1.0, 7),
    trunkH:        0.4,
    foliageHalfH:  0.50,
    foliageScaleY: 1.0,
  },
  B: {                                          // frondoso (rounded broadleaf)
    foliageColor:  '#3a6b3a',
    foliageGeo:    () => new THREE.SphereGeometry(0.4, 7, 5),
    trunkH:        0.4,
    foliageHalfH:  0.28,    // 0.4 radius × 0.7 scaleY
    foliageScaleY: 0.7,
  },
  C: {                                          // alto (tall conifer)
    foliageColor:  '#1f4a1f',
    foliageGeo:    () => new THREE.ConeGeometry(0.20, 1.4, 6),
    trunkH:        0.6,
    foliageHalfH:  0.70,
    foliageScaleY: 1.0,
  },
}

// Shared trunk geometries (A and B use the same; C is taller)
const _trunkGeoAB = new THREE.CylinderGeometry(0.06, 0.07, 0.4, 5)
const _trunkGeoC  = new THREE.CylinderGeometry(0.06, 0.07, 0.6, 5)

// Reused dummy for matrix composition
const _dummy = new THREE.Object3D()

// ── Main export ───────────────────────────────────────────────────────────────
export function createVegetation(scene, geology) {
  const { getSurfaceHeightAt } = geology

  // Generate placement positions
  const allTrees = _genPos(N_TREES,  BARRIER_CLEAR, getSurfaceHeightAt)
  const rocks    = _genPos(N_ROCKS,  0,             getSurfaceHeightAt)
  const bushes   = _genPos(N_BUSHES, 0,             getSurfaceHeightAt)

  // Assign tree types randomly and split
  const treeTypes = allTrees.map(() => ['A', 'B', 'C'][Math.floor(Math.random() * 3)])
  const posA = allTrees.filter((_, i) => treeTypes[i] === 'A')
  const posB = allTrees.filter((_, i) => treeTypes[i] === 'B')
  const posC = allTrees.filter((_, i) => treeTypes[i] === 'C')

  const matTrunk = new THREE.MeshStandardMaterial({ color: '#4a3020' })
  _buildTreeGroup(scene, posA, TREE_DEFS.A, _trunkGeoAB, matTrunk)
  _buildTreeGroup(scene, posB, TREE_DEFS.B, _trunkGeoAB, matTrunk)
  _buildTreeGroup(scene, posC, TREE_DEFS.C, _trunkGeoC,  matTrunk)

  _buildRocks(scene, rocks)
  _buildBushes(scene, bushes)
}

// ── Position generator ────────────────────────────────────────────────────────
function _genPos(n, minDistFromOrigin, getSurfaceHeightAt) {
  const out = []
  while (out.length < n) {
    const x = X_MIN + Math.random() * (X_MAX - X_MIN)
    const z = Z_MIN + Math.random() * (Z_MAX - Z_MIN)
    if (minDistFromOrigin > 0 && x * x + z * z < minDistFromOrigin * minDistFromOrigin) continue
    out.push({ x, z, y: getSurfaceHeightAt(x, z) })
  }
  return out
}

// ── Tree group (foliage + trunk, both InstancedMesh) ─────────────────────────
function _buildTreeGroup(scene, positions, def, trunkGeo, matTrunk) {
  const n = positions.length
  if (n === 0) return

  const foliageMesh = new THREE.InstancedMesh(
    def.foliageGeo(),
    new THREE.MeshStandardMaterial({ color: def.foliageColor }),
    n
  )
  const trunkMesh = new THREE.InstancedMesh(trunkGeo, matTrunk, n)

  foliageMesh.instanceMatrix.setUsage(THREE.StaticDrawUsage)
  trunkMesh.instanceMatrix.setUsage(THREE.StaticDrawUsage)

  for (let i = 0; i < n; i++) {
    const { x, y, z } = positions[i]
    const sc = 0.7 + Math.random() * 0.6     // uniform scale 0.7–1.3
    const ry = Math.random() * Math.PI * 2

    // Trunk: sink 0.03 × scale below surface to avoid z-fighting with the
    // displaced terrain plane. Visually the base is flush with the ground.
    _dummy.position.set(x, y - 0.03 * sc + sc * def.trunkH * 0.5, z)
    _dummy.rotation.set(0, ry, 0)
    _dummy.scale.set(sc, sc, sc)
    _dummy.updateMatrix()
    trunkMesh.setMatrixAt(i, _dummy.matrix)

    // Foliage: centre sits at trunk top + half-height of foliage shape
    const trunkTop = y + sc * def.trunkH
    _dummy.position.set(x, trunkTop + sc * def.foliageHalfH, z)
    _dummy.scale.set(sc, sc * def.foliageScaleY, sc)
    _dummy.updateMatrix()
    foliageMesh.setMatrixAt(i, _dummy.matrix)
  }

  foliageMesh.instanceMatrix.needsUpdate = true
  trunkMesh.instanceMatrix.needsUpdate   = true
  scene.add(foliageMesh)
  scene.add(trunkMesh)
}

// ── Rocks ─────────────────────────────────────────────────────────────────────
function _buildRocks(scene, positions) {
  const n      = positions.length
  const BASE_R = 0.12

  // Jitter the shared icosahedron to break the perfect geodesic symmetry.
  // All instances share the same jittered shape; size variation comes from
  // per-instance non-uniform scale.
  const geo = new THREE.IcosahedronGeometry(BASE_R, 0)
  const pa  = geo.attributes.position.array
  for (let i = 0; i < pa.length; i++) {
    pa[i] += (Math.random() - 0.5) * BASE_R * 0.40   // ±20% of radius per axis
  }
  geo.attributes.position.needsUpdate = true
  geo.computeVertexNormals()

  // White base material — per-instance colour supplies actual grey shade
  const mat  = new THREE.MeshStandardMaterial({ color: 0xffffff })
  const mesh = new THREE.InstancedMesh(geo, mat, n)
  mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage)

  const baseCol = new THREE.Color('#6b6b6b')

  for (let i = 0; i < n; i++) {
    const { x, y, z } = positions[i]
    const sc  = 0.5 + Math.random() * 1.0          // scale 0.5–1.5

    // Embed rock centre at 50% of its radius below surface so it reads as
    // partially buried — a natural look for scattered surface rocks.
    _dummy.position.set(x, y + BASE_R * sc * 0.5, z)
    _dummy.rotation.set(
      (Math.random() - 0.5) * 0.8,
      Math.random() * Math.PI * 2,
      (Math.random() - 0.5) * 0.4,
    )
    // Random Y compression (0.5–1.2) gives a mix of rounded and flat rocks
    _dummy.scale.set(sc, sc * (0.5 + Math.random() * 0.7), sc)
    _dummy.updateMatrix()
    mesh.setMatrixAt(i, _dummy.matrix)

    // Per-instance brightness variation ±15%
    const bright = 0.85 + Math.random() * 0.30
    mesh.setColorAt(i, baseCol.clone().multiplyScalar(bright))
  }

  mesh.instanceMatrix.needsUpdate = true
  mesh.instanceColor.needsUpdate  = true
  scene.add(mesh)
}

// ── Bushes ────────────────────────────────────────────────────────────────────
function _buildBushes(scene, positions) {
  const n   = positions.length
  const R   = 0.15
  const geo = new THREE.SphereGeometry(R, 6, 4)
  const mat = new THREE.MeshStandardMaterial({ color: '#2a4a2a' })
  const mesh = new THREE.InstancedMesh(geo, mat, n)
  mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage)

  for (let i = 0; i < n; i++) {
    const { x, y, z } = positions[i]
    const sc = 0.7 + Math.random() * 0.6     // 0.7–1.3

    // Squash Y to 0.5 for flattened bush silhouette; embed 25% into ground
    _dummy.position.set(x, y + R * sc * 0.25, z)
    _dummy.rotation.set(0, Math.random() * Math.PI * 2, 0)
    _dummy.scale.set(sc, sc * 0.5, sc)
    _dummy.updateMatrix()
    mesh.setMatrixAt(i, _dummy.matrix)
  }

  mesh.instanceMatrix.needsUpdate = true
  scene.add(mesh)
}
