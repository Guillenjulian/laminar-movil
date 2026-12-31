# Changelog

Todos los cambios notables de este proyecto se documentan en este archivo.

El formato sigue [Keep a Changelog 1.1.0](https://keepachangelog.com/es-ES/1.1.0/)
y el proyecto usa [Versionado Semántico](https://semver.org/lang/es/).

## [Sin publicar]

### Agregado

- Llaveros desde un logo o dibujo (ADR 0009): redondo, chapita, corazón o con el contorno del dibujo, de 4, 5 o 6 cm, con
  el agujero puesto, los colores del dibujo reconocidos solos (hasta 5 más la base, cada uno a su altura y con su pausa), vista previa y varias copias por cama.
- Placa QR (ADR 0004): al elegir una imagen con un código QR (por ejemplo, la lámina de un punto de control), la app
  arma una placa de 10 × 15 cm con el QR rehecho limpio y los textos copiados de la imagen en relieve, y al laminar
  pone sola las dos pausas para imprimirla con un extrusor: blanco, negro y bordó (los textos rojizos de la lámina).
  Desde la misma hoja se puede hacer una litofanía con la imagen. Eligiendo varias láminas juntas, van en la misma
  cama todas las que entren (dos en una cama de 220 × 220 mm).
- Formato "sólo QR" en la hoja Placa QR (ADR 0005): un cuadrado de 10 × 10 cm con el QR adelante y la filial y la
  sucursal de la lámina grabadas atrás, en espejo. Un solo cambio de filamento (blanco → negro) y 4 por cama en una de
  220 × 220 mm.

### Corregido

- El laminado se colgaba en ~41 % cuando una capa tenía 8 o más islas (por ejemplo, un texto en relieve o un
  QR): Kiri mandaba las restas entre capas a un pool de sub-workers que la app no usa. Ahora se calculan en el
  mismo worker, y cualquier otro pedido a ese pool corta con un error en vez de colgarse.
- Con soportes, la barra de laminado quedaba clavada cerca del 45 % mientras se calculaban las sombras de los
  soportes (en el celu, varios minutos sin moverse). Ahora el avance se actualiza capa por capa.

## [0.3.0] - 2026-10-18

Sprint de deuda técnica.

### Agregado

- El paso 2 avisa si con la impresora elegida no entran todas las piezas, deshabilita Laminar y ofrece "Ir al paso 1" (`irAPaso1` en `navegacion.js`, sin carreras con el cierre de hojas).
- Suite `test:recorridos` (Node) para el lector de la vista previa: cuantizado, pausas, tope, crecimiento, tipos de Kiri, unión de tramos, espiral, extrusión relativa y detección de capa.
- Pruebas nuevas: acomodo con giros que no son de 90° (huella real), cama centrada con `originCenter`, progreso y cancelación con varias piezas, precio del rollo tras recargar.

### Cambiado

- ESLint 10: migración desde ESLint 9 (`eslint` y `@eslint/js` ^10), con las mismas reglas del proyecto y 0 errores / 0 warnings (antes 12 warnings). `engines.node` pasa a `>=20.19`.
- Refactors sin cambio de comportamiento, verificados con regresiones antes/después:
  - `perfiles.js` dividido en `catalogo.js` (impresoras), `valores.js` (lecturas de un perfil) y `perfiles.js` (`armarConfiguracion`);
  - `formatos.js` con el 3MF en `formatos-3mf.js`; `decimar`, `generarLitofania`, `leerOBJ` y `leerXML3MF` partidas;
  - `espiralar` partida; el lector de recorridos en `recorridos-lector.js`, `recorridos-tramos.js` y `recorridos-lista.js`;
  - `crearAvanzado` y `prepararLitofania` partidas;
  - `probar-motor.mjs` y `probar-formatos.mjs` divididos por tema (`scripts/motor/`, `scripts/formatos/`), y `puntosDeCapa` compartida en `scripts/lib/gcode.mjs`.
- `materiales.js` ya no usa top-level await: `iniciarMateriales()` devuelve la promesa de precios y `main.js` la espera antes del primer dibujo.

### Corregido

- La vista previa ya no muestra una capa vacía al final cuando el tope de tramos corta justo al empezar una capa nueva.
- El progreso de "laminando" llega a 1 (antes quedaba entre 0,8 y 0,95 con una o varias piezas).
- El foco al volver al paso 1 no saca botones del orden de tabulación.

## [0.2.0] - 2026-10-18

Cierre de los sprints 0 a 2.

### Agregado

- Varias piezas y copias en la cama, con acomodo automático (ADR 0003): se agregan piezas (archivo o cubo de ejemplo), se les pone copias y la app las acomoda en la cama; con una sola pieza, todo sigue como antes.
- Perfiles revisados de Ender 3 V2, Ender 3 V3 KE, K1, Neptune 4, Kobra 2, Kobra 3, Prusa MK4 y Sovol SV06.
- `npm run test:piezas`: pruebas en Node del acomodo, el reparto de triángulos, los límites de cantidad y `prepararPiezas`.
- ESLint y Prettier, con `npm run lint`, `lint:fix`, `format` y `format:check`.
- CI en GitHub Actions: build, lint, formato y las suites de prueba en cada PR y en cada push a `main`.
- Prueba de contratos de los módulos de `src/ui/` (`npm run test:contratos`).
- `armarConfiguracion` acepta `cambios` por altura y los convierte en `proceso.ranges` de Kiri (ADR 0002, T2).
- ADR 0001 (`docs/decisiones/0001-dividir-main.md`): división de `main.js`.
- Cambios por altura (ADR 0002): a partir de cierta altura en mm cambian el relleno, la temperatura, la velocidad, el ventilador y la retracción. Tras laminar, el paso 4 avisa de los que quedan por encima de la pieza.
- Torres de calibración de temperatura y de retracción (ADR 0002): hoja "Torre de calibración" en el paso 1, con un valor por bloque; ocultan escala y rotación, no entran en recientes y se laminan con los cambios por altura.
- Los modelos recientes recuerdan su escala y rotación: al abrirlos vuelven con la misma transformación (se guarda 500 ms después del último cambio; los recientes viejos abren sin transformar).

### Cambiado

- `main.js` dividido en 10 módulos de `src/ui/` (de 1007 a 48 líneas).
- `probar-app.mjs` dividido por área en `scripts/app/`, con helpers en `scripts/lib/`.
- Código formateado con Prettier.
- Módulos de la interfaz divididos para que queden chicos: `pausas-ui` (sale de `vista-capas`), `formulario-impresora` (sale de `impresoras`), `visor-cara`, `visor-recorridos` y `visor-cama` (salen de `visor`), y `ajuste-modelo` (sale de `paso1-modelo`).
- Los importados de la K1 y la Kobra 2 quedan tapados por sus perfiles revisados, con `reemplaza`, para que el modelo no salga dos veces en la lista.

### Corregido

- `materiales.js` ya no registra listeners al importarse.
- Una impresora guardada que quedó tapada por un perfil revisado pasa a ese perfil (`idVigente`).

## [0.1.0] - 2026-10-18

### Agregado

- Cuatro pasos: subir, configurar, laminar y listo.
- Formatos STL, OBJ y 3MF, y litofanía o relieve generado desde una foto.
- Visor 3D con gestos táctiles y acomodo del modelo: escala, rotación de a 90°, apoyar cara y achicar para que entre.
- Impresoras: Creality Ender 3 V3 SE, 50 perfiles importados de Kiri:Moto (marcados "sin revisar") y "Mi impresora".
- Calidades Rápido, Normal y Detalle, con PLA por defecto y opción de soportes.
- Personalizar: patrón de relleno, densidad, paredes, capas sólidas y adhesión.
- Avanzado: modo jarrón, altura de capa variable, costura, retracción, temperaturas y ventilador, entre otros.
- Materiales PLA, PLA+, PETG, TPU, ABS y ASA, con costo estimado por pieza.
- Laminado en un Web Worker con barra de progreso y cancelación.
- Vista previa capa por capa, con colores por tipo de línea y colores por filamento.
- Pausas para cambiar de filamento en las capas elegidas (M600).
- Descarga y compartir del G-code, con Web Share API donde está disponible.
- App PWA que funciona offline.
- Recientes: últimos 6 modelos y última configuración, guardados en IndexedDB.
