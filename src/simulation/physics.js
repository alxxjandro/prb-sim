/**
 * physics.js — Darcy seepage velocity calculator (§4.3).
 * Exports darcyVelocity(K, i, n_e) and the N_E constant.
 */

export const N_E = 0.3  // adimensional — effective porosity (mid-range for sand/gravel)

/**
 * Returns seepage velocity in m/day.
 * Formula: v = (K · i) / n_e  — Darcy's law rearranged for pore velocity.
 * @param {number} K   Hydraulic conductivity, m/day (0.5–80 for sand/gravel, USGS Cape Cod)
 * @param {number} i   Hydraulic gradient, dimensionless (0.001–0.05, typical field range)
 * @param {number} n_e Effective porosity, dimensionless (default N_E = 0.3)
 */
export function darcyVelocity(K, i, n_e = N_E) {
  return (K * i) / n_e  // m/day
}
