/**
 * flowArrows.js — Static Darcy flow direction indicators inside the aquifer.
 * All arrows point in +X (flow direction). Returns a THREE.Group so the
 * control panel can toggle visibility with a single group.visible assignment.
 * Exports createFlowArrows(scene) → THREE.Group.
 */

import * as THREE from 'three'
import { COLORS, DIM } from '../config.js'

// Arrow geometry — proportions chosen to read clearly at scene scale
const ARROW_LENGTH      = 1.2   // m
const ARROW_HEAD_LENGTH = 0.30  // m — 25 % of length
const ARROW_HEAD_WIDTH  = 0.14  // m

// +X unit vector — all arrows share the same direction
const DIR = new THREE.Vector3(1, 0, 0)

// 8 positions: 4 upstream (x < 0) + 4 downstream (x > 0)
// Spread across two y levels and two z offsets to fill the aquifer volume.
// y ∈ [-1.5, 2.5] aquifer bounds; avoid y near ±boundary to stay well inside.
const POSITIONS = [
  // upstream — far and near
  [ -7.0,  0.7, -2.2 ],
  [ -7.0, -0.5,  2.2 ],
  [ -2.8,  0.7,  2.2 ],
  [ -2.8, -0.5, -2.2 ],
  // downstream — near and far
  [  2.8,  0.7, -2.2 ],
  [  2.8, -0.5,  2.2 ],
  [  7.0,  0.7,  2.2 ],
  [  7.0, -0.5, -2.2 ],
]

export function createFlowArrows(scene) {
  const group = new THREE.Group()

  for (const [x, y, z] of POSITIONS) {
    const arrow = new THREE.ArrowHelper(
      DIR,
      new THREE.Vector3(x, y, z),
      ARROW_LENGTH,
      COLORS.FLOW_ARROWS,
      ARROW_HEAD_LENGTH,
      ARROW_HEAD_WIDTH
    )
    group.add(arrow)
  }

  scene.add(group)
  return group
}
