/**
 * main.js — Entry point. Mounts the canvas, wires up all scene modules,
 * and drives the render loop.
 */

import './style.css'
import * as THREE from 'three'
import Stats                  from 'three/addons/libs/stats.module.js'
import { createScene }        from './scene/setup.js'
import { createGeology }      from './scene/geology.js'
import { createVegetation }   from './scene/vegetation.js'
import { createBarrier }      from './scene/barrier.js'
import { createFlowArrows }   from './scene/flowArrows.js'
import { createPlume }        from './simulation/plume.js'
import { createControlPanel } from './ui/controlPanel.js'
import { createOverlay }      from './ui/overlay.js'
import { DIM }                from './config.js'

// ── Scene setup ───────────────────────────────────────────────────────────────

const { scene, camera, renderer, controls } = createScene()
document.body.appendChild(renderer.domElement)

const geology = createGeology(scene)
createVegetation(scene, geology)
const barrier    = createBarrier(scene)
const flowArrows = createFlowArrows(scene)
const plume      = createPlume(scene)

// ── Shared simulation state ───────────────────────────────────────────────────
// The control panel mutates this object in place; plume.update() reads it by
// reference each frame so slider changes take effect immediately.

const simParams = {
  // ── Simulación ──
  speedMultiplier:    10,    // demo value, no source
  paused:             false,
  // ── Pluma ──
  emissionRate:       50,    // particles/second
  mostrarPluma:       true,
  // ── Acuífero ──
  K:                  20,    // m/day — USGS Cape Cod mid-range
  i:                  0.01,  // adimensional — typical field gradient
  mostrarFlechas:     true,
  // ── Barrera ──
  eficiencia:         95,    // % degradation — demo value, no source
  mostrarComposicion: true,
  // ── Vista ──
  mostrarEtiquetas:   true,
  // CSS2D labels hidden by default on narrow viewports to reduce clutter
  mostrarEtiquetas3D: window.innerWidth >= 768,
}

createControlPanel(simParams, { camera, controls, plume, flowArrows, barrier })

const overlay = createOverlay(scene)
overlay.updateEfficiency(simParams.eficiencia)
overlay.setLabels3DVisible(simParams.mostrarEtiquetas3D)

// ── Stats.js ──────────────────────────────────────────────────────────────────
// Hidden by default. Show with: ?debug in URL, or press S to toggle.

const stats = new Stats()
stats.showPanel(0)
document.body.appendChild(stats.dom)
stats.dom.style.display = 'none'  // hidden until explicitly requested

if (new URLSearchParams(window.location.search).has('debug')) {
  stats.dom.style.display = ''
}

window.addEventListener('keydown', e => {
  if (e.key === 's' || e.key === 'S') {
    stats.dom.style.display = stats.dom.style.display === 'none' ? '' : 'none'
  }
})

// ── Intro camera animation ────────────────────────────────────────────────────
// Zoom-in from (30, 10, 30) → (15, 5, 15) over 1.5 s, ease-out cubic.

const INTRO_FROM = new THREE.Vector3(30, 10, 30)
const INTRO_TO   = new THREE.Vector3(15,  5, 15)
const INTRO_DUR  = 1.5   // seconds

camera.position.copy(INTRO_FROM)
camera.lookAt(0, 0, 0)
controls.enabled = false

let introElapsed = 0
let introActive  = true

// ── Barrier hover tooltip ─────────────────────────────────────────────────────
// Invisible hit-zone box covering the PRB volume.

const barrierHitZone = new THREE.Mesh(
  new THREE.BoxGeometry(DIM.BARRIER_W, DIM.BARRIER_H, DIM.BARRIER_D),
  new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
)
scene.add(barrierHitZone)

const tooltip = document.createElement('div')
tooltip.id = 'barrier-tooltip'
tooltip.textContent = 'Fe⁰ + TCE/PCE → etileno + Cl⁻ (no tóxicos)  |  PCE→TCE→cis-DCE→VC→C₂H₄'
document.body.appendChild(tooltip)

const raycaster = new THREE.Raycaster()
const mouse     = new THREE.Vector2()

window.addEventListener('mousemove', e => {
  mouse.x =  (e.clientX / window.innerWidth)  * 2 - 1
  mouse.y = -(e.clientY / window.innerHeight) * 2 + 1
  tooltip.style.left = (e.clientX + 14) + 'px'
  tooltip.style.top  = (e.clientY - 10) + 'px'
})

// ── Change trackers (avoid DOM writes every frame) ────────────────────────────
let prevEtiquetas   = simParams.mostrarEtiquetas
let prevEtiquetas3D = simParams.mostrarEtiquetas3D
let prevEficiencia  = simParams.eficiencia

// ── Render loop ───────────────────────────────────────────────────────────────

const clock = new THREE.Clock()

function animate() {
  requestAnimationFrame(animate)
  const dt = clock.getDelta()

  // Intro animation — lerp camera, hand off to OrbitControls when done
  if (introActive) {
    introElapsed = Math.min(introElapsed + dt, INTRO_DUR)
    const t     = introElapsed / INTRO_DUR
    const eased = 1 - Math.pow(1 - t, 3)         // ease-out cubic
    camera.position.lerpVectors(INTRO_FROM, INTRO_TO, eased)
    camera.lookAt(0, 0, 0)
    if (introElapsed >= INTRO_DUR) {
      introActive = false
      controls.target.set(0, 0, 0)
      controls.enabled = true
    }
  } else {
    controls.update()
  }

  // Simulation tick
  plume.update(dt, simParams)

  // Render — WebGL first, then CSS2D labels on top
  renderer.render(scene, camera)
  overlay.css2dRenderer.render(scene, camera)

  // Stats — after render calls so it measures a complete frame
  stats.update()

  // CSS2D label opacity fade: full at d < 18, zero at d > 30
  const camDist   = camera.position.length()
  const labelAlpha = camDist < 18 ? 1 : camDist > 30 ? 0 : 1 - (camDist - 18) / 12
  overlay.setLabels3DOpacity(labelAlpha)

  // Barrier tooltip via raycasting (mouse only — no mobile equivalent)
  raycaster.setFromCamera(mouse, camera)
  const hits = raycaster.intersectObject(barrierHitZone)
  tooltip.style.display = hits.length > 0 ? 'block' : 'none'

  // Reactive toggles — touch DOM only when state actually changes
  if (simParams.mostrarEtiquetas !== prevEtiquetas) {
    overlay.setVisible(simParams.mostrarEtiquetas)
    prevEtiquetas = simParams.mostrarEtiquetas
  }
  if (simParams.mostrarEtiquetas3D !== prevEtiquetas3D) {
    overlay.setLabels3DVisible(simParams.mostrarEtiquetas3D)
    prevEtiquetas3D = simParams.mostrarEtiquetas3D
  }
  if (simParams.eficiencia !== prevEficiencia) {
    overlay.updateEfficiency(simParams.eficiencia)
    prevEficiencia = simParams.eficiencia
  }
}
animate()
