/**
 * main.js — Entry point. Mounts the canvas, initialises the scene,
 * adds a temporary test cube at the origin, and drives the render loop.
 */

import './style.css'
import * as THREE from 'three'
import { createScene } from './scene/setup.js'

const { scene, camera, renderer, controls } = createScene()
document.body.appendChild(renderer.domElement)

// --- Temporary reference cube (removed in Fase 2) ---
const testCube = new THREE.Mesh(
  new THREE.BoxGeometry(1, 1, 1),
  new THREE.MeshStandardMaterial({ color: '#e5e5e5' })
)
scene.add(testCube)
const boxHelper = new THREE.BoxHelper(testCube, '#ef4444')
scene.add(boxHelper)

// --- Render loop ---
function animate() {
  requestAnimationFrame(animate)
  controls.update()
  renderer.render(scene, camera)
}
animate()
