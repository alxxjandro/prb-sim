/**
 * plume.js — Particle system representing the contaminant plume (TCE/PCE).
 * Particles travel via advection + anisotropic random walk (§4.4), transition
 * through three states (upstream → inBarrier → downstream), and interpolate
 * colour purple→blue across the barrier thickness (§4.5).
 * Exports createPlume(scene) → { points, update(dt, params) }.
 *
 * NOTE: particles represent stylised advective-dispersive transport.
 * They do NOT solve the ADR equation (§7 restriction 1).
 */

import * as THREE from 'three'
import { darcyVelocity, N_E } from './physics.js'
import { COLORS, DIM } from '../config.js'

// ─── Constants ───────────────────────────────────────────────────────────────

const COUNT = 3000  // particle pool size

// Particle states
const S_UPSTREAM   = 0
const S_IN_BARRIER = 1
const S_DOWNSTREAM = 2

// Barrier x bounds (derived once)
const BX_MIN = -DIM.BARRIER_W * 0.5  // -0.3 m
const BX_MAX =  DIM.BARRIER_W * 0.5  //  0.3 m

// Animation velocity scale: (m/day · speedMultiplier) → scene units / second.
// Chosen so K=20, i=0.01, speedMult=10 → v=0.667 m/day → ~1 unit/s → ~17 s crossing.
// Equivalent acceleration: ~1.5×10⁴ × speedMultiplier (max ≈ 1.5×10⁶ at slider 100).
const VELOCITY_SCALE = 0.15  // demo value, no source

// Anisotropic random-walk diffusion intensities — σ in scene units / √second.
// Ratio 70:7:1 from §4.4 dispersivities (1 m / 0.1 m / 0.015 m).
// Magnitude tuned so exit plume widths are visually legible.
const SIGMA_BASE = 0.007  // demo value, no source
const SIGMA_X    = 70 * SIGMA_BASE  // 0.49  — longitudinal  (flow direction)
const SIGMA_Z    =  7 * SIGMA_BASE  // 0.049 — transverse horizontal
const SIGMA_Y    =  1 * SIGMA_BASE  // 0.007 — transverse vertical

// In-barrier velocity reduction factor (§5 Fase 5)
const BARRIER_SPEED_FACTOR = 0.3

// Colour endpoints (THREE.Color stores 0–1 floats)
const C_PLUME   = new THREE.Color(COLORS.PLUME)    // purple #a855f7
const C_TREATED = new THREE.Color(COLORS.TREATED)  // blue   #3b82f6

// Source jitter half-widths (particles emitted in a small cloud, not a single point)
const JITTER_X = 0.15  // m
const JITTER_Y = 0.10  // m
const JITTER_Z = 0.25  // m

// ─── Internal helpers ────────────────────────────────────────────────────────

// Box-Muller Gaussian N(0, 1)
function gauss() {
  const u = 1 - Math.random()  // avoid log(0)
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * Math.random())
}

// ─── Factory ─────────────────────────────────────────────────────────────────

export function createPlume(scene) {

  // CPU-side particle state
  const px     = new Float32Array(COUNT)
  const py     = new Float32Array(COUNT)
  const pz     = new Float32Array(COUNT)
  const pstate = new Uint8Array(COUNT)   // S_UPSTREAM | S_IN_BARRIER | S_DOWNSTREAM
  const alive  = new Uint8Array(COUNT)   // 0 = pooled, 1 = active

  // GPU-mapped flat arrays (position xyz, colour rgb per particle)
  const posArr = new Float32Array(COUNT * 3)
  const colArr = new Float32Array(COUNT * 3)

  // Park all dead particles below the scene so they are invisible
  for (let i = 0; i < COUNT; i++) posArr[i * 3 + 1] = -100

  // Build Three.js geometry & material
  const geometry = new THREE.BufferGeometry()
  const posAttr  = new THREE.BufferAttribute(posArr, 3)
  const colAttr  = new THREE.BufferAttribute(colArr, 3)
  posAttr.setUsage(THREE.DynamicDrawUsage)
  colAttr.setUsage(THREE.DynamicDrawUsage)
  geometry.setAttribute('position', posAttr)
  geometry.setAttribute('color',    colAttr)

  const material = new THREE.PointsMaterial({
    size:            0.15,
    vertexColors:    true,
    transparent:     true,
    opacity:         0.7,
    sizeAttenuation: true,
  })

  const points = new THREE.Points(geometry, material)
  // All particles share one draw call; bounding sphere would be misleading
  points.frustumCulled = false
  scene.add(points)

  // Pool management
  let nextFree  = 0  // next candidate slot in wrap-around search
  let emitAccum = 0  // fractional particle accumulator for sub-frame emission

  // ── Pool helpers ──

  function _activate() {
    // Find the next dead slot (O(N) worst case, negligible for 3 000 particles)
    for (let k = 0; k < COUNT; k++) {
      const i = (nextFree + k) % COUNT
      if (!alive[i]) {
        nextFree  = (i + 1) % COUNT
        alive[i]  = 1
        pstate[i] = S_UPSTREAM
        px[i] = DIM.PLUME_SOURCE_X + (Math.random() - 0.5) * 2 * JITTER_X
        py[i] = DIM.PLUME_SOURCE_Y + (Math.random() - 0.5) * 2 * JITTER_Y
        pz[i] = DIM.PLUME_SOURCE_Z + (Math.random() - 0.5) * 2 * JITTER_Z
        _writePos(i)
        _writeColor(i, 0)
        return
      }
    }
    // Pool exhausted — particles recycle as they exit; no-op here
  }

  function _park(i) {
    alive[i]          = 0
    posArr[i * 3]     = 0
    posArr[i * 3 + 1] = -100
    posArr[i * 3 + 2] = 0
  }

  function _writePos(i) {
    posArr[i * 3]     = px[i]
    posArr[i * 3 + 1] = py[i]
    posArr[i * 3 + 2] = pz[i]
  }

  // t = 0 → purple (contaminated), t = 1 → blue (treated)
  function _writeColor(i, t) {
    colArr[i * 3]     = C_PLUME.r + (C_TREATED.r - C_PLUME.r) * t
    colArr[i * 3 + 1] = C_PLUME.g + (C_TREATED.g - C_PLUME.g) * t
    colArr[i * 3 + 2] = C_PLUME.b + (C_TREATED.b - C_PLUME.b) * t
  }

  // ── Per-frame update ──

  function update(dt, params) {
    if (params.paused) return

    const v     = darcyVelocity(params.K, params.i, N_E)
    const advX  = v * params.speedMultiplier * VELOCITY_SCALE * dt  // advective step (scene units)
    const sqDt  = Math.sqrt(dt)  // √dt for frame-rate-independent Brownian motion

    // Emit new particles using a fractional accumulator
    emitAccum += (params.emissionRate ?? 50) * dt
    while (emitAccum >= 1) {
      emitAccum -= 1
      _activate()
    }

    // Advance every active particle
    for (let i = 0; i < COUNT; i++) {
      if (!alive[i]) continue

      const sf = pstate[i] === S_IN_BARRIER ? BARRIER_SPEED_FACTOR : 1.0

      // Advection in +X, anisotropic random walk (§4.4 ratio 70:7:1)
      px[i] += (advX + gauss() * SIGMA_X * sqDt) * sf
      py[i] +=  gauss() * SIGMA_Y * sqDt * sf
      pz[i] +=  gauss() * SIGMA_Z * sqDt * sf

      // Hard-clamp to aquifer and scene bounds (prevents escape into geology)
      py[i] = Math.max(-1.45, Math.min(2.45, py[i]))
      pz[i] = Math.max(-3.95, Math.min(3.95, pz[i]))

      // State machine transitions
      if (pstate[i] === S_UPSTREAM   && px[i] >= BX_MIN) pstate[i] = S_IN_BARRIER
      if (pstate[i] === S_IN_BARRIER && px[i] >  BX_MAX) pstate[i] = S_DOWNSTREAM

      // Recycle particle once it exits the domain
      if (px[i] > DIM.SCENE_X * 0.5) {
        _park(i)
        continue
      }

      // Colour: linear interpolation purple→blue across barrier thickness (§4.5)
      let t = 0
      if (pstate[i] === S_IN_BARRIER) {
        t = (px[i] - BX_MIN) / DIM.BARRIER_W  // 0 at entry face, 1 at exit face
        t = Math.max(0, Math.min(1, t))
      } else if (pstate[i] === S_DOWNSTREAM) {
        t = 1
      }

      _writePos(i)
      _writeColor(i, t)
    }

    posAttr.needsUpdate = true
    colAttr.needsUpdate = true
  }

  function reset() {
    for (let i = 0; i < COUNT; i++) {
      if (alive[i]) _park(i)
    }
    emitAccum = 0
    posAttr.needsUpdate = true
  }

  return { points, update, reset }
}
