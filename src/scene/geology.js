/**
 * geology.js — Builds the static stratigraphy (fill, aquifer, aquitard),
 * the water table dashed line, and surface decoration trees.
 * Exports createGeology(scene) → { fill, aquifer, aquitard }.
 */

import * as THREE from 'three'
import { COLORS, DIM } from '../config.js'

export function createGeology(scene) {
  const fill      = _makeLayer(scene, DIM.SCENE_X, DIM.FILL_H,     DIM.SCENE_Z, DIM.FILL_Y,     COLORS.FILL)
  // Transparent so the barrier inside is visible through the aquifer body
  const aquifer   = _makeLayer(scene, DIM.SCENE_X, DIM.AQUIFER_H,  DIM.SCENE_Z, DIM.AQUIFER_Y,  COLORS.AQUIFER, { transparent: true, opacity: 0.72 })
  const aquitard  = _makeLayer(scene, DIM.SCENE_X, DIM.AQUITARD_H, DIM.SCENE_Z, DIM.AQUITARD_Y, COLORS.AQUITARD)

  _makeWaterTable(scene)
  _makeTrees(scene)

  return { fill, aquifer, aquitard }
}

// --- Helpers ---

function _makeLayer(scene, w, h, d, centerY, color, matProps = {}) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color, ...matProps })
  )
  mesh.position.y = centerY
  scene.add(mesh)
  return mesh
}

function _makeWaterTable(scene) {
  // Two perpendicular dashed segments form a cross at the water table
  // elevation, visible from any camera angle.
  const y = DIM.WATER_TABLE_Y
  const hx = DIM.SCENE_X / 2  // half-length along X
  const hz = DIM.SCENE_Z / 2  // half-length along Z

  const pts = [
    new THREE.Vector3(-hx, y, 0),
    new THREE.Vector3( hx, y, 0),
    new THREE.Vector3(0, y, -hz),
    new THREE.Vector3(0, y,  hz),
  ]

  const geo = new THREE.BufferGeometry().setFromPoints(pts)
  // BufferGeometry.setFromPoints creates a single continuous line, so we
  // use LineSegments with manually paired indices instead.
  geo.setIndex([0, 1, 2, 3])

  const mat = new THREE.LineDashedMaterial({
    color:       COLORS.TREATED,
    opacity:     0.5,
    transparent: true,
    dashSize:    0.4,
    gapSize:     0.25,
  })

  const line = new THREE.LineSegments(geo, mat)
  line.computeLineDistances()
  scene.add(line)
}

function _makeTrees(scene) {
  const positions = [
    [-5,  2.5],
    [ 5, -2.0],
    [ 8,  2.0],
  ]
  for (const [x, z] of positions) {
    _makeTree(scene, x, z)
  }
}

function _makeTree(scene, x, z) {
  const base = DIM.FILL_Y + DIM.FILL_H / 2 // top surface of fill layer = y 3.0

  // Trunk — 6-sided cylinder for low-poly look
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.09, 0.45, 6),
    new THREE.MeshStandardMaterial({ color: '#6b4226' })
  )
  trunk.position.set(x, base + 0.225, z)
  trunk.rotation.y = Math.random() * Math.PI // slight random rotation for variety

  // Foliage — 6-sided cone
  const foliage = new THREE.Mesh(
    new THREE.ConeGeometry(0.28, 0.75, 6),
    new THREE.MeshStandardMaterial({ color: '#2d6a2d' })
  )
  foliage.position.set(x, base + 0.45 + 0.375, z)
  foliage.rotation.y = trunk.rotation.y

  scene.add(trunk)
  scene.add(foliage)
}
