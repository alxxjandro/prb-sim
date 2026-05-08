/**
 * barrier.js — Builds the Permeable Reactive Barrier (PRB): a subtle
 * EdgesGeometry outline defining the volume and an InstancedMesh of 400
 * small spheres representing the ZVI + sand granular fill (§4.2).
 * Exports createBarrier(scene) → { grains, outline }.
 */

import * as THREE from 'three'
import { COLORS, DIM } from '../config.js'

const GRAIN_COUNT  = 400
const GRAIN_RADIUS = 0.05  // m — §3 spec value
const ZVI_FRACTION = 0.80  // 80% ZVI / 20% sand by count (§4.2)

export function createBarrier(scene) {
  const outline = _makeOutline(scene)
  const grains  = _makeGrains(scene)
  return { grains, outline }
}

// --- Helpers ---

function _makeOutline(scene) {
  const boxGeo = new THREE.BoxGeometry(DIM.BARRIER_W, DIM.BARRIER_H, DIM.BARRIER_D)
  const edges  = new THREE.EdgesGeometry(boxGeo)
  boxGeo.dispose() // edges has copied what it needs

  const line = new THREE.LineSegments(
    edges,
    new THREE.LineBasicMaterial({ color: '#aaaaaa', transparent: true, opacity: 0.4 })
  )
  scene.add(line)
  return line
}

function _makeGrains(scene) {
  // Low-poly sphere: 6 width segments × 5 height segments — good at this scale
  const sphereGeo = new THREE.SphereGeometry(GRAIN_RADIUS, 6, 5)
  // White base so setColorAt values appear unmodified
  const mat       = new THREE.MeshStandardMaterial({ color: 0xffffff })
  const mesh      = new THREE.InstancedMesh(sphereGeo, mat, GRAIN_COUNT)
  mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage)

  const dummy     = new THREE.Object3D()
  const colorZVI  = new THREE.Color(COLORS.ZVI)
  const colorSand = new THREE.Color(COLORS.SAND)

  const hW = DIM.BARRIER_W / 2
  const hH = DIM.BARRIER_H / 2
  const hD = DIM.BARRIER_D / 2

  for (let i = 0; i < GRAIN_COUNT; i++) {
    dummy.position.set(
      (Math.random() - 0.5) * 2 * hW,
      (Math.random() - 0.5) * 2 * hH,
      (Math.random() - 0.5) * 2 * hD
    )
    dummy.updateMatrix()
    mesh.setMatrixAt(i, dummy.matrix)
    mesh.setColorAt(i, Math.random() < ZVI_FRACTION ? colorZVI : colorSand)
  }

  mesh.instanceMatrix.needsUpdate = true
  mesh.instanceColor.needsUpdate  = true
  scene.add(mesh)
  return mesh
}
