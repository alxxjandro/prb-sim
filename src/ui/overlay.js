/**
 * overlay.js — Top-left HTML info panel (title, subtitle, colour legend,
 * efficiency bar), CSS2D floating layer labels, and help modal.
 * Exports createOverlay(scene) → {
 *   css2dRenderer,
 *   setVisible(bool),          — HTML panel only
 *   setLabels3DVisible(bool),  — CSS2D labelGroup visibility
 *   setLabels3DOpacity(alpha), — per-element opacity for distance fade
 *   updateEfficiency(pct),
 * }.
 *
 * All overlay elements use pointer-events: none; interactive elements
 * (help button, modal) restore pointer-events only when active.
 */

import { Group } from 'three'
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js'
import { COLORS } from '../config.js'

// ── Legend entries (§5.1 palette) ────────────────────────────────────────────
const LEGEND_ITEMS = [
  { label: 'Acuífero',                    color: COLORS.AQUIFER  },
  { label: 'Acuitardo',                   color: COLORS.AQUITARD },
  { label: 'Barrera ZVI',                 color: COLORS.ZVI      },
  { label: 'Pluma contaminada (TCE/PCE)', color: COLORS.PLUME    },
  { label: 'Agua tratada',                color: COLORS.TREATED  },
]

// ── CSS2D label anchors [x, y, z, text] ──────────────────────────────────────
const LABEL_ANCHORS = [
  [  9.2,  0.50, 0, 'Acuífero'   ],
  [  9.2, -2.00, 0, 'Acuitardo'  ],
  [  0.5,  3.40, 0, 'Barrera ZVI'],
  [ -7.0,  1.90, 0, 'Fuente'     ],
]

export function createOverlay(scene) {
  const panel = _buildPanel()
  document.body.appendChild(panel)

  const { css2dRenderer, labelGroup, labelElements } = _buildLabels(scene)

  _buildHelp()

  window.addEventListener('resize', () => {
    css2dRenderer.setSize(window.innerWidth, window.innerHeight)
  })

  // Controls the HTML info panel only (title, legend, efficiency bar)
  function setVisible(v) {
    panel.style.display = v ? '' : 'none'
  }

  // Controls the CSS2D 3D floating labels (visibility in Three.js scene)
  function setLabels3DVisible(v) {
    labelGroup.visible = v
  }

  // Updates DOM opacity on each label element — used for camera-distance fade.
  // alpha: 0 (transparent) → 1 (fully visible). Safe to call every frame.
  function setLabels3DOpacity(alpha) {
    const v = String(Math.max(0, Math.min(1, alpha)))
    for (const el of labelElements) el.style.opacity = v
  }

  function updateEfficiency(pct) {
    document.getElementById('efficiency-pct').textContent      = pct + '%'
    document.getElementById('efficiency-bar-fill').style.width = pct + '%'
  }

  return { css2dRenderer, setVisible, setLabels3DVisible, setLabels3DOpacity, updateEfficiency }
}

// ── Internal builders ─────────────────────────────────────────────────────────

function _buildPanel() {
  const panel = document.createElement('div')
  panel.id = 'overlay-panel'

  const h1 = document.createElement('h1')
  h1.textContent = 'Sistema MUN — Barrera Reactiva Permeable'
  panel.appendChild(h1)

  const sub = document.createElement('p')
  sub.id = 'overlay-subtitle'
  sub.textContent = 'Demo: Reto Marte | Escenario terrestre'
  panel.appendChild(sub)

  panel.appendChild(_buildLegend())
  panel.appendChild(_buildEfficiencyBar())
  return panel
}

function _buildLegend() {
  const ul = document.createElement('ul')
  ul.id = 'overlay-legend'

  for (const { label, color } of LEGEND_ITEMS) {
    const li     = document.createElement('li')
    const swatch = document.createElement('span')
    swatch.className        = 'legend-swatch'
    swatch.style.background = color
    if (color === COLORS.ZVI) {
      swatch.style.border = '1px solid rgba(255,255,255,0.35)'
    }
    const text = document.createElement('span')
    text.textContent = label

    li.appendChild(swatch)
    li.appendChild(text)
    ul.appendChild(li)
  }
  return ul
}

function _buildEfficiencyBar() {
  const wrap = document.createElement('div')
  wrap.id = 'efficiency-wrap'

  const labelRow = document.createElement('div')
  labelRow.id = 'efficiency-label'
  const labelText = document.createElement('span')
  labelText.textContent = 'Eficiencia barrera'
  const pctSpan = document.createElement('span')
  pctSpan.id = 'efficiency-pct'
  pctSpan.textContent = '95%'
  labelRow.appendChild(labelText)
  labelRow.appendChild(pctSpan)

  const barBg = document.createElement('div')
  barBg.id = 'efficiency-bar-bg'
  const barFill = document.createElement('div')
  barFill.id = 'efficiency-bar-fill'
  barFill.style.width = '95%'
  barBg.appendChild(barFill)

  wrap.appendChild(labelRow)
  wrap.appendChild(barBg)
  return wrap
}

function _buildLabels(scene) {
  const css2dRenderer = new CSS2DRenderer()
  css2dRenderer.setSize(window.innerWidth, window.innerHeight)

  const el = css2dRenderer.domElement
  el.style.position      = 'fixed'
  el.style.top           = '0'
  el.style.left          = '0'
  el.style.pointerEvents = 'none'
  el.style.zIndex        = '4'
  document.body.appendChild(el)

  const labelGroup    = new Group()
  const labelElements = []

  for (const [x, y, z, text] of LABEL_ANCHORS) {
    const div = document.createElement('div')
    div.className   = 'scene-label'
    div.textContent = text
    labelElements.push(div)  // kept for setLabels3DOpacity

    const obj = new CSS2DObject(div)
    obj.position.set(x, y, z)
    labelGroup.add(obj)
  }

  scene.add(labelGroup)
  return { css2dRenderer, labelGroup, labelElements }
}

function _buildHelp() {
  // ── Help button ──
  const btn = document.createElement('button')
  btn.id        = 'help-btn'
  btn.textContent = '?'
  btn.setAttribute('aria-label', 'Ayuda — qué es una PRB')
  document.body.appendChild(btn)

  // ── Modal ──
  const modal = document.createElement('div')
  modal.id = 'help-modal'
  modal.setAttribute('role', 'dialog')
  modal.setAttribute('aria-modal', 'true')

  const box = document.createElement('div')
  box.id = 'help-modal-box'

  const p1 = document.createElement('p')
  p1.textContent =
    'Una Barrera Reactiva Permeable (PRB) es una pared porosa de hierro ' +
    'cero-valente (ZVI) instalada perpendicularmente al flujo de aguas ' +
    'subterráneas contaminadas. Al pasar por el hierro, los solventes ' +
    'clorados como TCE y PCE se degradan en etileno y cloruro, productos ' +
    'no tóxicos, sin necesidad de bombeo ni consumo de energía.'

  const p2 = document.createElement('p')
  p2.textContent =
    'Esta visualización es una herramienta pedagógica, no un simulador ' +
    'físico. Las partículas representan el transporte de contaminantes de ' +
    'forma estilizada; los valores del panel provienen de fuentes ' +
    'científicas publicadas.'

  const closeBtn = document.createElement('button')
  closeBtn.id          = 'help-close'
  closeBtn.textContent = 'Cerrar'

  box.appendChild(p1)
  box.appendChild(p2)
  box.appendChild(closeBtn)
  modal.appendChild(box)
  document.body.appendChild(modal)

  // Event handlers
  btn.addEventListener('click', () => modal.classList.add('open'))
  closeBtn.addEventListener('click', () => modal.classList.remove('open'))
  // Close on backdrop click (click outside the box)
  modal.addEventListener('click', e => { if (e.target === modal) modal.classList.remove('open') })
}
