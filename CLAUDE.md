# Reto Marte — Simulación de Barrera Reactiva Permeable (PRB)

> Este documento es el contexto persistente del proyecto. Claude Code debe leerlo al inicio de cada sesión y respetar todas sus restricciones. Las decisiones aquí están justificadas por fuentes científicas (ver sección final). No reemplazar valores ni proporciones sin actualizar este documento.

---

## 1. Contexto del proyecto

Visualización 3D interactiva en Three.js que demuestra el principio de funcionamiento de una **Barrera Reactiva Permeable (PRB)** para remediación pasiva de aguas subterráneas contaminadas con solventes clorados (TCE/PCE) o metales pesados.

**Caso de uso**: hackathon "Reto Marte". Escenario actual = Tierra (baseline). Escenario Marte queda fuera del scope de esta iteración.

**Audiencia dual**:

- Lego: debe entender el flujo "agua sucia → barrera → agua limpia" de un vistazo.
- Experto: las proporciones, materiales, y parámetros del panel deben ser defendibles ante alguien que haya leído los papers de Singh et al. (2023), Budania & Dangayach (2023), Scherer et al. (2000).

**No es un solver físico** — es una **visualización pedagógica fiel a las fuentes**. Las partículas representan transporte advectivo-dispersivo de forma estilizada, no resuelven la ecuación ADR.

---

## 2. Stack técnico (cerrado, no añadir libs)

- **Vite** (vanilla JS, sin TypeScript en esta beta)
- **three** (Three.js)
- **lil-gui** (panel de control)
- **NO usar**: dat.GUI (deprecated), React, frameworks UI, librerías de física, localStorage, sessionStorage, fetch, APIs externas, texturas remotas.

Todo debe correr 100% client-side, en memoria, sin conexión.

---

## 3. Estructura de archivos esperada

```
prb-sim/
├── CLAUDE.md                    ← este archivo
├── index.html
├── package.json
└── src/
    ├── main.js                  ← entry point, orquesta todo
    ├── config.js                ← constantes: colores, dimensiones, defaults
    ├── style.css                ← estilos del overlay HTML
    ├── scene/
    │   ├── setup.js             ← renderer, cámara, luces, OrbitControls
    │   ├── geology.js           ← capas (fill, acuífero, acuitardo)
    │   ├── barrier.js           ← PRB con InstancedMesh ZVI+arena
    │   └── flowArrows.js        ← ArrowHelpers de dirección de flujo
    ├── simulation/
    │   ├── plume.js             ← sistema de partículas de la pluma
    │   └── physics.js           ← cálculo Darcy (v = K·i/n)
    └── ui/
        ├── controlPanel.js      ← setup de lil-gui
        └── overlay.js           ← título, leyenda HTML
```

Eliminar: `src/counter.js`, `src/javascript.svg`, contenido de `src/style.css`, `public/vite.svg`. Limpiar `src/main.js` antes de empezar.

---

## 4. Base científica (valores defendibles, todos provienen de fuentes)

### 4.1 Geometría real de PRBs

- Caso documentado Elizabeth City, NC (1996): **46 m largo × 7.3 m profundidad × 0.6 m espesor**, instalada para tratar TCE + Cr(VI). Proporción aproximada largo:alto:espesor = 75:12:1.
- Caso de gran escala: 400 m largo × 17 m profundidad × hasta 5 m espesor.
- **Para la visualización usar proporción 20:8:1** (largo:alto:espesor). Comprimimos la proporción real para mejor encuadre en pantalla, manteniendo la sensación visual de "barrera delgada que atraviesa todo el acuífero hasta el acuitardo".

### 4.2 Composición de la barrera

- Las PRBs modernas **no son 100% hierro**. Usan mezclas tipo **15% arena + 85% ZVI**, o **20% ZVI + 80% arena** en gates, para evitar taponamiento del influente y reducir cementación.
- Visualmente esto debe verse como **medio granular poroso**, no como muro sólido. Implementar con `InstancedMesh` (~200–500 esferas pequeñas) mezclando partículas oscuras (ZVI, color `#2a2a2a`) y claras (arena, color `#d4b896`) dentro del volumen del muro.

### 4.3 Hidráulica (ley de Darcy)

Fórmula que conecta el panel de control con la velocidad real de las partículas:

```
v_seepage = (K · i) / n_e
```

Rangos realistas para los sliders:

- **K** (conductividad hidráulica): 0.5–80 m/día para acuíferos de arena/grava (datos USGS Cape Cod).
- **i** (gradiente hidráulico): 0.001–0.05 (típico de campo).
- **n_e** (porosidad efectiva): 0.25–0.35 (constante interna, no slider).

Velocidad real resultante: 0.1–2 m/día. La animación debe acelerar esto ~10⁵× para ser visible. Esa aceleración es el rol del slider "Velocidad de simulación".

### 4.4 Forma de la pluma (anisotropía clave)

La pluma **no** es esférica ni cilíndrica. Es elíptica/lágrima alargada en la dirección del flujo. Esto se debe a que la dispersividad longitudinal es mucho mayor que la transversal:

- Longitudinal (X): ~1 m
- Transversal horizontal (Z): ~0.1 m
- Transversal vertical (Y): ~0.015 m

**Implementación**: el random walk de cada partícula debe usar desviaciones estándar `σ_x : σ_z : σ_y ≈ 70 : 7 : 1`. Esto produce automáticamente la forma característica.

### 4.5 Química de la decloración

Vía completa documentada (decloración reductiva secuencial):

```
PCE → TCE → cis-1,2-DCE → VC (cloruro de vinilo) → etileno (C₂H₄)
```

Productos finales: **etileno + agua + iones cloruro (Cl⁻)** — no tóxicos.

- pH óptimo para reacción ZVI: alrededor de 4.9.
- Sobre pH 9–10: la reacción se detiene.
- Mecanismo: el Fe⁰ se oxida a Fe²⁺ donando electrones que rompen el enlace C–Cl.

**Visualmente**: la transición de color púrpura → azul debe ocurrir **a lo largo del espesor del muro** (no instantáneamente al tocar la cara frontal). Cada partícula que entra al volumen de la barrera interpola su color en función de cuánto ha penetrado.

---

## 5. Decisiones visuales

### 5.1 Paleta (fondo oscuro, contraste cuidado)

| Elemento               | Color hex | Notas                             |
| ---------------------- | --------- | --------------------------------- |
| Fondo (clearColor)     | `#1a1a1f` | Casi negro, ligeramente azulado   |
| Capa fill / superficie | `#8b6f47` | Marrón cálido                     |
| Acuífero (arena/grava) | `#d4b896` | Beige (estándar en diagramas)     |
| Acuitardo              | `#5a3a28` | Marrón oscuro                     |
| Pluma contaminada      | `#a855f7` | Púrpura, opacity 0.6              |
| Agua tratada           | `#3b82f6` | Azul                              |
| ZVI en barrera         | `#2a2a2a` | Casi negro                        |
| Arena en barrera       | `#d4b896` | Mismo beige del acuífero          |
| Flechas de flujo       | `#ef4444` | Rojo (universalmente "dirección") |
| Etiquetas/texto UI     | `#e5e5e5` | Gris claro sobre fondo oscuro     |

### 5.2 Cámara

- `PerspectiveCamera`, fov 50, near 0.1, far 200.
- Posición inicial: `(15, 5, 15)` mirando al origen.
- `OrbitControls` con `enableDamping = true`, `dampingFactor = 0.05`.
- Límites: `minDistance = 8`, `maxDistance = 40`, `maxPolarAngle = Math.PI / 2 - 0.05`.
- Preset "Corte lateral" (botón en panel): `(0, 2, 22)` mirando origen — vista similar al diagrama de referencia.

### 5.3 Iluminación

- `AmbientLight('#ffffff', 0.4)` — base uniforme para que nada quede negro absoluto.
- `DirectionalLight('#ffffff', 0.8)` desde `(10, 15, 10)`.
- Sin sombras en la primera iteración. Activar `shadowMap` solo en Fase 8 si el FPS lo aguanta (>50 FPS estable).

### 5.4 Dimensiones de la escena (unidades arbitrarias = metros visuales)

- Largo total escena (X): 20
- Alto total (Y): 6
- Profundidad/ancho (Z): 8
- Capas apiladas en Y:
  - Fill/superficie: alto 0.5, en `y ∈ [2.5, 3.0]`
  - Acuífero: alto 4.0, en `y ∈ [-1.5, 2.5]`
  - Acuitardo: alto 1.0, en `y ∈ [-2.5, -1.5]`
- Barrera: dimensiones `0.6 × 5.0 × 8.0`, centrada en `(0, 0, 0)`. Atraviesa el acuífero verticalmente y se ancla 0.5 unidades dentro del acuitardo.
- Fuente de pluma ("hot spot"): posición `(-7, 0.5, 0)` dentro del acuífero.

---

## 6. Plan de implementación por fases

Cada fase es un commit verificable. No avanzar a la siguiente sin confirmar que la actual funciona.

### Fase 0 — Limpieza del scaffold de Vite

- Borrar `src/counter.js`, `src/javascript.svg`, `public/vite.svg`.
- Vaciar `src/style.css` y dejar solo reset básico + `body { margin: 0; overflow: hidden; background: #1a1a1f; }`.
- Vaciar `src/main.js`.
- Crear estructura de carpetas `src/scene/`, `src/simulation/`, `src/ui/`.
- Crear `src/config.js` vacío.
- **Verificación**: `npm run dev` arranca sin errores en consola, página en blanco con fondo oscuro.

### Fase 1 — Escena base

- En `src/scene/setup.js`: exportar `createScene()` que devuelve `{ scene, camera, renderer, controls }`.
  - Renderer con `setClearColor('#1a1a1f')`, `setPixelRatio(window.devicePixelRatio)`.
  - PerspectiveCamera según §5.2.
  - OrbitControls con damping.
  - Resize handler que actualiza camera aspect y renderer size.
- En `main.js`: monta canvas, llama `createScene()`, agrega un `BoxHelper` o cubo de prueba en el origen, arranca loop con `requestAnimationFrame`.
- **Verificación**: cubo visible en el centro, fondo oscuro, se puede orbitar con el mouse, no hay errores al redimensionar.

### Fase 2 — Estratigrafía estática

- En `src/config.js`: definir todas las constantes de §5.1 (colores) y §5.4 (dimensiones).
- En `src/scene/geology.js`: exportar `createGeology(scene)` que crea las 3 capas con `BoxGeometry` + `MeshStandardMaterial`, las añade a la escena, y devuelve referencias a cada mesh para uso posterior.
- Decoración mínima opcional: 2–3 árboles low-poly (cono verde + cilindro marrón) sobre la superficie, esparcidos en X y Z.
- Línea sutil de "water table" justo debajo de la superficie del acuífero (`LineBasicMaterial` punteada, color `#3b82f6` con opacity 0.5).
- **Verificación**: corte estratigráfico claro, las 3 capas distinguibles a primera vista, escala razonable respecto a la cámara.

### Fase 3 — La barrera (PRB)

- En `src/scene/barrier.js`: exportar `createBarrier(scene)`.
- Volumen externo: `BoxGeometry(0.6, 5.0, 8.0)` con material casi transparente (wireframe opcional) que define el contorno.
- Relleno granular: `InstancedMesh` con `SphereGeometry(0.05)`, ~300–500 instancias distribuidas pseudoaleatoriamente dentro del volumen. Cada instancia recibe color aleatorio: 80% probabilidad ZVI (`#2a2a2a`), 20% probabilidad arena (`#d4b896`).
- Posición: centrada en `(0, 0, 0)`.
- **Verificación**: la barrera se ve como medio granular poroso, no como muro sólido. Se nota mezcla visual de partículas oscuras y claras.

### Fase 4 — Flechas de flujo (estáticas)

- En `src/scene/flowArrows.js`: exportar `createFlowArrows(scene)`.
- Crear ~6–8 `ArrowHelper` distribuidas en una cuadrícula dentro del acuífero, todas apuntando en `+X`, color `#ef4444`.
- Las flechas deben estar en zonas visibles upstream (X negativo) y downstream (X positivo) de la barrera.
- Toggleable más adelante desde el panel.
- **Verificación**: dirección del flujo evidente.

### Fase 5 — Pluma (sistema de partículas)

Esta es la fase más compleja. Implementar incrementalmente.

- En `src/simulation/physics.js`: exportar `darcyVelocity(K, i, n_e)` que devuelve `(K * i) / n_e`. Constante `N_E = 0.3`.
- En `src/simulation/plume.js`: exportar `createPlume(scene)` que devuelve `{ points, update(dt, params) }`.
  - Usar `THREE.Points` con `BufferGeometry` y `PointsMaterial({ size: 0.15, color: '#a855f7', transparent: true, opacity: 0.7, sizeAttenuation: true })`.
  - **Atributo de color por partícula** (`BufferAttribute` de 3 floats) para poder interpolar púrpura → azul individualmente. Material en modo `vertexColors: true`.
  - Pool de 3000 partículas. Cada una tiene: posición `(x, y, z)`, edad, estado (`upstream`, `inBarrier`, `downstream`).
  - Emisión: cada frame, reactivar N partículas en posición `(-7, 0.5, 0) + jitter pequeño` con estado `upstream`.
  - Update por partícula:
    - Si `upstream`: avanzar en `+X` a velocidad `v * speedMultiplier`. Aplicar random walk con `σ_x : σ_z : σ_y = 70 : 7 : 1` (escalados a paso pequeño por frame).
    - Si entra al volumen de la barrera (X entre -0.3 y +0.3): cambiar a `inBarrier`. Avanzar más lento (factor 0.3). Interpolar color de púrpura `#a855f7` → azul `#3b82f6` linealmente según penetración (0% en cara izquierda, 100% en cara derecha).
    - Si sale por X > 0.3: estado `downstream`, color azul puro. Continuar avanzando.
    - Si X > 10 (sale del dominio): reciclar al pool.
- En `main.js`: llamar `plume.update(dt, params)` cada frame.
- **Verificación**: pluma elíptica alargada upstream, transición de color visible dentro del muro, agua azul saliendo downstream.

### Fase 6 — Panel de control (lil-gui)

- En `index.html`: agregar `<div id="gui-container"></div>`.
- En `src/style.css`: `#gui-container { position: fixed; bottom: 16px; right: 16px; z-index: 10; }`.
- En `src/ui/controlPanel.js`: exportar `createControlPanel(state)` donde `state` es un objeto reactivo compartido con la simulación.
- Usar `new GUI({ container: document.getElementById('gui-container') })`.
- Carpetas y controles:

```
▼ Simulación
   • velocidad      (slider 0–100, default 10)
   • pausar         (boolean, default false)
   • reiniciarPluma (button)

▼ Pluma
   • emisionPorSeg  (slider 10–200, default 50)
   • mostrarPluma   (boolean, default true)

▼ Acuífero
   • K_mPorDia      (slider 0.5–80, default 20)    ← rango USGS Cape Cod
   • gradiente_i    (slider 0.001–0.05, default 0.01)
   • mostrarFlechas (boolean, default true)

▼ Barrera
   • eficiencia     (slider 50–99, default 95)     ← % degradación
   • mostrarComposicion (boolean, default true)

▼ Vista
   • presetCorteLateral (button)
   • mostrarEtiquetas   (boolean, default true)
```

- Los sliders K y gradiente alimentan `darcyVelocity()` que actualiza la velocidad real de las partículas en cada frame.
- **Verificación**: panel visible abajo a la derecha, todos los sliders responden, mover K o gradiente cambia visiblemente la velocidad de la pluma.

### Fase 7 — Overlay informativo (HTML)

- En `src/ui/overlay.js`: crear elementos HTML superpuestos sobre el canvas.
  - Esquina superior izquierda: título "Sistema MUN — Barrera Reactiva Permeable" + subtítulo pequeño "Demo: Reto Marte | Escenario terrestre".
  - Debajo del título: leyenda compacta (cuadrito de color + nombre) para: Acuífero, Acuitardo, Barrera ZVI, Pluma contaminada (TCE/PCE), Agua tratada.
  - Estilo: tipografía sans-serif, color `#e5e5e5`, fondo semi-transparente `rgba(26, 26, 31, 0.7)` con `backdrop-filter: blur(4px)`, padding cómodo, border-radius 8px.
- Etiquetas flotantes opcionales en 3D usando `CSS2DRenderer` (de `three/addons/renderers/CSS2DRenderer.js`) para rotular las capas.
- **Verificación**: información legible sin obstruir la simulación, leyenda corresponde a colores reales en escena.

### Fase 8 — Polish (último, no antes)

- Activar sombras suaves si FPS lo permite.
- `Stats.js` (de `three/addons/libs/stats.module.js`) en esquina, ocultable.
- Animación de cámara al cargar (zoom-in suave desde `(30, 10, 30)` hasta posición inicial en 1.5s usando easing).
- Pequeño indicador "Concentración entrada vs salida" — barra que muestra `eficiencia%` del slider, mock visual.
- Tooltip al hover sobre la barrera explicando decloración en una línea.

---

## 7. Restricciones absolutas (lo que NO debe hacerse)

1. **NO simular la ecuación de advección-dispersión real**. Las partículas son representación visual estilizada. Comentarios tipo "solving ADR equation" son falsos y deben evitarse.
2. **NO animar átomos individuales de Cl saliendo de moléculas**. La transición de color **es** la abstracción de la reacción química.
3. **NO inventar números específicos** para el panel (vida útil de la barrera, costos, tasas de reacción específicas) salvo que provengan de las fuentes citadas. Si un valor es de presentación visual sin respaldo, comentarlo en código como `// demo value, no source`.
4. **NO usar localStorage, sessionStorage, fetch, ni APIs externas**. Todo client-side, en memoria.
5. **NO hacer la barrera tan delgada que se vea como una línea**. Proporción visual 20:1, no la real 75:1.
6. **NO usar dat.GUI**. Está deprecated. Solo lil-gui.
7. **NO añadir TypeScript, React, Vue, ni libs grandes** en esta beta. Vanilla JS + Three.js + lil-gui, nada más.
8. **NO usar texturas externas** que requieran fetch. Todo procedural o `THREE.DataTexture` inline.
9. **NO modelar Marte** en esta iteración. Es fase posterior con fuentes diferentes.

---

## 8. Criterios globales de calidad

- Cada archivo en `src/` debe tener un comentario JSDoc al inicio explicando qué exporta y para qué.
- Funciones exportadas tienen nombres descriptivos en inglés (`createPlume`, no `crearPluma`).
- Constantes en `config.js` tienen comentarios indicando unidades (`// metros/día`, `// adimensional`).
- El código no debe tener `console.log` en producción (sí durante desarrollo, eliminar al cerrar fase).
- Sin warnings en consola del navegador en estado normal.
- FPS objetivo: 60 estable en laptop promedio, mínimo 30.

---

## 9. Fuentes científicas que respaldan el modelo

| Decisión                                           | Fuente                                                                     |
| -------------------------------------------------- | -------------------------------------------------------------------------- |
| Configuración continuous wall, anclaje a acuitardo | Singh et al. (2023), _Sci. Total Environ._ 858:158838                      |
| Composición ZVI + arena (no 100% Fe⁰)              | Lawrinenko, Kurwadkar & Wilkin (2023), _Geoscience Frontiers_ 14(2):101494 |
| Dimensiones realistas (Elizabeth City)             | Wikipedia / EPA reports of TCE+Cr(VI) PRB, NC, 1996                        |
| Vía de decloración PCE→TCE→DCE→VC→etileno          | Maymó-Gatell et al. (1999), _Dehalococcoides ethenogenes_ 195              |
| Productos finales (etileno + Cl⁻ + H₂O)            | Reductive Dechlorination overview (ScienceDirect Topics)                   |
| pH óptimo ZVI ~4.9                                 | Effects of pH on dechlorination of TCE by ZVI (PubMed 11348735)            |
| Anisotropía de dispersión 1m / 0.1m / 0.015m       | Groundwater Velocity textbook (gw-project.org)                             |
| Rango K para arena/grava 0.5–80 m/día              | USGS Cape Cod aquifer studies                                              |
| Revisión general PRB y configuraciones             | Budania & Dangayach (2023), _J. Environ. Manage._ 332:117343               |
| Química/microbiología base PRB                     | Scherer et al. (2000) — texto fundacional                                  |

Fases biológicas (Trametes versicolor, Pleurotus ostreatus, biochar) están documentadas en Folch et al. (2013), Kapahi & Sachdeva (2017), Bhatnagar et al. (2021), Gupta & Gupta (2022) — quedan reservadas para una iteración futura tipo "barrera biológica alternativa".

### Fase 10 — Topografía y bordes orgánicos

- Instalar `simplex-noise` para displacement de vértices.
- Tapa superior del fill: PlaneGeometry con 64×32 segments, displacement
  amplitud ~0.3, frecuencia ~0.15 → cerros suaves.
- Interface fill/acuífero: ondulación amplitud ~0.15 (seed distinto).
- Interface acuífero/acuitardo: ondulación amplitud ~0.2 (seed distinto).
- Caras laterales del bloque permanecen rectas (mantiene legibilidad de
  corte transversal).
- Exportar `getSurfaceHeightAt(x, z)` desde geology.js para uso de Fase 11.
- Vertex colors con variación de tono sutil en acuífero.

### Fase 11 — Vegetación y decoración

- 30–50 árboles vía InstancedMesh (3 tipos: pino, frondoso, alto).
- 15–20 rocas (IcosahedronGeometry con jitter).
- 10–15 arbustos (esferas achatadas verde oscuro).
- Distribución pseudoaleatoria en X ∈ [-9, 9], Z ∈ [-3.5, 3.5],
  excluyendo radio 1.5 alrededor de (0, \*, 0) para no obstruir etiqueta
  de barrera.
- Cada elemento se planta sobre superficie irregular usando
  `getSurfaceHeightAt(x, z)`.

**Invariantes que NO cambian en Fases 10–11**: dominio físico de la
simulación, posición de la fuente de pluma (-7, 0.5, 0), posición de
la barrera (x=0), lógica de partículas, panel de control, archivos en
src/simulation/ y src/ui/.
