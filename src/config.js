/**
 * config.js — Shared constants: colors, scene dimensions, simulation defaults.
 * All numeric values carry units in inline comments.
 */

// --- Color palette (§5.1) ---
export const COLORS = {
  BG:          '#1a1a1f',
  FILL:        '#8b6f47', // surface / fill layer
  AQUIFER:     '#d4b896', // sand/gravel aquifer
  AQUITARD:    '#5a3a28', // confining layer
  PLUME:       '#a855f7', // contaminated groundwater (TCE/PCE)
  TREATED:     '#3b82f6', // treated water downstream
  ZVI:         '#2a2a2a', // zero-valent iron grains in barrier
  SAND:        '#d4b896', // sand fraction in barrier (same as aquifer)
  FLOW_ARROWS: '#ef4444', // Darcy flow direction indicators
  LABELS:      '#e5e5e5', // UI text on dark background
}

// --- Scene dimensions (§5.4) — all values in visual meters ---
export const DIM = {
  // Overall scene envelope
  SCENE_X: 20, // m — total length (flow direction)
  SCENE_Z:  8, // m — total width / depth
  SCENE_Y:  6, // m — total height

  // Fill / surface layer: y ∈ [2.5, 3.0]
  FILL_Y:  2.75, // m — layer center
  FILL_H:  0.50, // m — layer height

  // Aquifer (sand/gravel): y ∈ [-1.5, 2.5]
  AQUIFER_Y:  0.50, // m — layer center
  AQUIFER_H:  4.00, // m — layer height

  // Aquitard (confining unit): y ∈ [-2.5, -1.5]
  AQUITARD_Y: -2.00, // m — layer center
  AQUITARD_H:  1.00, // m — layer height

  // Water table elevation (top of aquifer)
  WATER_TABLE_Y: 2.5, // m

  // PRB barrier (§4.1): 20:8:1 visual proportion
  BARRIER_W: 0.6, // m — thickness along X (flow direction)
  BARRIER_H: 5.0, // m — height (spans aquifer + 0.5 m into aquitard)
  BARRIER_D: 8.0, // m — depth along Z (same as scene width)

  // Plume source ("hot spot") position
  PLUME_SOURCE_X: -7.0, // m
  PLUME_SOURCE_Y:  0.5, // m
  PLUME_SOURCE_Z:  0.0, // m
}
