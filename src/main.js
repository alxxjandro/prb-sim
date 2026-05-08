/**
 * main.js — Entry point. Mounts the canvas, wires up all scene modules,
 * and drives the render loop.
 */

import './style.css'
import * as THREE from 'three'
import { createScene }        from './scene/setup.js'
import { createGeology }      from './scene/geology.js'
import { createBarrier }      from './scene/barrier.js'
import { createFlowArrows }   from './scene/flowArrows.js'
import { createPlume }        from './simulation/plume.js'
import { createControlPanel } from './ui/controlPanel.js'

const { scene, camera, renderer, controls } = createScene()
document.body.appendChild(renderer.domElement)

createGeology(scene)
const barrier    = createBarrier(scene)
const flowArrows = createFlowArrows(scene)
const plume      = createPlume(scene)

// Shared simulation state — the control panel mutates this object in place.
// plume.update() reads it by reference every frame, so all slider changes
// take effect on the very next animation tick with no extra wiring.
const simParams = {
  // ── Simulación ──
  speedMultiplier:    10,     // demo value, no source
  paused:             false,
  // ── Pluma ──
  emissionRate:       50,     // particles/second
  mostrarPluma:       true,
  // ── Acuífero ──
  K:                  20,     // m/day — USGS Cape Cod mid-range
  i:                  0.01,   // adimensional — typical field gradient
  mostrarFlechas:     true,
  // ── Barrera ──
  eficiencia:         95,     // % degradation — demo value, no source
  mostrarComposicion: true,
  // ── Vista ──
  mostrarEtiquetas:   true,
}

createControlPanel(simParams, { camera, controls, plume, flowArrows, barrier })

const clock = new THREE.Clock()

// --- Render loop ---
function animate() {
  requestAnimationFrame(animate)
  const dt = clock.getDelta()
  controls.update()
  plume.update(dt, simParams)
  renderer.render(scene, camera)
}
animate()
