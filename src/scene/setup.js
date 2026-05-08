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
  // Shadows are intentionally OFF (§8 condition: >50 FPS sustained required).
  // The scene has 3 000 dynamic Points, a transparent aquifer pass, and an
  // InstancedMesh of 400 grains — shadow maps would require every opaque mesh
  // to be rendered twice per frame and stress mid-range laptops.  To enable:
  //   renderer.shadowMap.enabled = true
  //   renderer.shadowMap.type    = THREE.PCFSoftShadowMap
  //   dirLight.castShadow        = true
  //   …plus castShadow / receiveShadow on each geology/barrier mesh.
  // Verify >50 FPS in Stats.js before committing.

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
