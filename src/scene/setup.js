/**
 * setup.js — Creates and configures the Three.js renderer, camera, lights,
 * and OrbitControls. Exports createScene() used by main.js.
 */

import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'

export function createScene() {
  // --- Scene ---
  const scene = new THREE.Scene()

  // --- Renderer ---
  const renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setPixelRatio(window.devicePixelRatio)
  renderer.setSize(window.innerWidth, window.innerHeight)
  renderer.setClearColor('#1a1a1f')

  // --- Camera (§5.2) ---
  const camera = new THREE.PerspectiveCamera(
    50,
    window.innerWidth / window.innerHeight,
    0.1,
    200
  )
  camera.position.set(15, 5, 15)
  camera.lookAt(0, 0, 0)

  // --- Lights (§5.3) ---
  const ambientLight = new THREE.AmbientLight('#ffffff', 0.4)
  scene.add(ambientLight)

  const dirLight = new THREE.DirectionalLight('#ffffff', 0.8)
  dirLight.position.set(10, 15, 10)
  scene.add(dirLight)

  // --- OrbitControls (§5.2) ---
  const controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.dampingFactor = 0.05
  controls.minDistance = 8
  controls.maxDistance = 40
  controls.maxPolarAngle = Math.PI / 2 - 0.05

  // --- Resize handler ---
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight
    camera.updateProjectionMatrix()
    renderer.setSize(window.innerWidth, window.innerHeight)
  })

  return { scene, camera, renderer, controls }
}
