/**
 * controlPanel.js — lil-gui control panel for the PRB simulation.
 * Exports createControlPanel(state, refs).
 *
 * @param {object} state  Shared simulation-parameter object (mutated in place).
 *                        plume.update() reads this object every frame, so any
 *                        slider change takes effect on the very next tick.
 * @param {object} refs   Three.js handles needed for visibility toggles and
 *                        the camera preset: { camera, controls, plume,
 *                        flowArrows, barrier }
 */

import { GUI } from "lil-gui";

export function createControlPanel(state, refs) {
  const { camera, controls, plume, flowArrows, barrier } = refs;

  const gui = new GUI({ container: document.getElementById("gui-container") });
  gui.title("Permeable Reactive Barriers");

  // ── Simulación ──────────────────────────────────────────────────────────
  const simFolder = gui.addFolder("Simulación");

  simFolder.add(state, "speedMultiplier", 0, 100, 1).name("velocidad");

  simFolder.add(state, "paused").name("pausar");

  // Button: park every active particle and restart emission from zero
  simFolder
    .add({ reiniciarPluma: () => plume.reset() }, "reiniciarPluma")
    .name("reiniciarPluma");

  // ── Pluma ────────────────────────────────────────────────────────────────
  const plumaFolder = gui.addFolder("Pluma");

  plumaFolder.add(state, "emissionRate", 10, 200, 1).name("emisionPorSeg");

  plumaFolder
    .add(state, "mostrarPluma")
    .name("mostrarPluma")
    .onChange((v) => {
      plume.points.visible = v;
    });

  // ── Acuífero ─────────────────────────────────────────────────────────────
  // K and i are read by darcyVelocity() inside plume.update() every frame —
  // no onChange handler required; the shared reference handles reactivity.
  const acuiferoFolder = gui.addFolder("Acuífero");

  acuiferoFolder.add(state, "K", 0.5, 80).name("K_mPorDia").decimals(1);

  acuiferoFolder
    .add(state, "i", 0.001, 0.05, 0.001)
    .name("gradiente_i")
    .decimals(3);

  acuiferoFolder
    .add(state, "mostrarFlechas")
    .name("mostrarFlechas")
    .onChange((v) => {
      flowArrows.visible = v;
    });

  // ── Barrera ──────────────────────────────────────────────────────────────
  const barreraFolder = gui.addFolder("Barrera");

  barreraFolder.add(state, "eficiencia", 50, 99, 1).name("eficiencia");

  barreraFolder
    .add(state, "mostrarComposicion")
    .name("mostrarComposicion")
    .onChange((v) => {
      barrier.grains.visible = v;
      barrier.outline.visible = v;
    });

  // ── Vista ────────────────────────────────────────────────────────────────
  const vistaFolder = gui.addFolder("Vista");

  // Preset §5.2: side-cut view along +Z axis
  vistaFolder
    .add(
      {
        presetCorteLateral: () => {
          camera.position.set(0, 2, 22);
          controls.target.set(0, 0, 0);
          controls.update();
        },
      },
      "presetCorteLateral",
    )
    .name("presetCorteLateral");

  vistaFolder.add(state, "mostrarEtiquetas").name("mostrarEtiquetas");

  // CSS2D floating labels (Acuífero, Acuitardo, Barrera ZVI, Fuente).
  // Defaults to false on mobile (< 768 px) — set in simParams at startup.
  vistaFolder.add(state, "mostrarEtiquetas3D").name("mostrarEtiquetas3D");

  return gui;
}
