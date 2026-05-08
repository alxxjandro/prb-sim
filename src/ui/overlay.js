/**
 * overlay.js — Top-left HTML info panel (title, subtitle, colour legend,
 * efficiency bar) and optional CSS2D floating labels anchored to scene
 * positions.
 * Exports createOverlay(scene) → { css2dRenderer, setVisible(bool),
 *                                   updateEfficiency(pct) }.
 *
 * The entire panel and all labels have pointer-events: none so mouse input
 * reaches the Three.js canvas unobstructed.
 */

import { Group } from 'three'
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js'
import { COLORS, DIM } from '../config.js'

// ── Legend entries (§5.1 palette) ────────────────────────────────────────────
const LEGEND_ITEMS = [
  { label: 'Acuífero',                    color: COLORS.AQUIFER  },
  { label: 'Acuitardo',                   color: COLORS.AQUITARD },
  { label: 'Barrera ZVI',                 color: COLORS.ZVI      },
  { label: 'Pluma contaminada (TCE/PCE)', color: COLORS.PLUME    },
  { label: 'Agua tratada',                color: COLORS.TREATED  },
]

// ── CSS2D label anchors [x, y, z, text] ──────────────────────────────────────
// Positioned at scene locations clearly associated with each feature.
const LABEL_ANCHORS = [
  [  9.2,  0.50, 0, 'Acuífero'   ],
  [  9.2, -2.00, 0, 'Acuitardo'  ],
  [  0.5,  3.40, 0, 'Barrera ZVI'],
  [ -7.0,  1.90, 0, 'Fuente'     ],
]

export function createOverlay(scene) {
  const panel = _buildPanel()
  document.body.appendChild(panel)

  const { css2dRenderer, labelGroup } = _buildLabels(scene)

  window.addEventListener('resize', () => {
    css2dRenderer.setSize(window.innerWidth, window.innerHeight)
  })

  function setVisible(v) {
    panel.style.display = v ? '' : 'none'
    labelGroup.visible  = v
  }

  // Updates the efficiency indicator bar and percentage text.
  // pct is the raw slider value (50–99); mapped directly to bar width.
  function updateEfficiency(pct) {
    document.getElementById('efficiency-pct').textContent  = pct + '%'
    document.getElementById('efficiency-bar-fill').style.width = pct + '%'
  }

  return { css2dRenderer, setVisible, updateEfficiency }
}

// ── Internal helpers ──────────────────────────────────────────────────────────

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
    // ZVI (#2a2a2a) is near-black — border makes it visible on the dark panel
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
  pctSpan.textContent = '95%'  // matches simParams default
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

  const labelGroup = new Group()

  for (const [x, y, z, text] of LABEL_ANCHORS) {
    const div = document.createElement('div')
    div.className   = 'scene-label'
    div.textContent = text

    const obj = new CSS2DObject(div)
    obj.position.set(x, y, z)
    labelGroup.add(obj)
  }

  scene.add(labelGroup)
  return { css2dRenderer, labelGroup }
}
