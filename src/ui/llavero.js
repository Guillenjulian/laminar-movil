// Paso 1: hoja "Llavero" (ADR 0009). La persona elige una imagen (logo o dibujo), una forma, el tamaño y
// cuántos quiere, y sale un modelo listo para laminar, con el agujero y la pausa de color puestos.
//
// Responsabilidad: leer la imagen (canvas), analizarla (llavero-imagen.js), dibujar la vista previa con el
// mismo diseño que usa la malla (motor/llavero.js) y, al tocar "Generar", pedir la malla al worker.
// Flujo: paso1-modelo llama abrirImagen(nombre, buffer). Importarlo no toca el DOM: todo se cablea en
// prepararLlavero.

import { llaverosAStl } from '../motor/motor.js';
import { FORMAS_LLAVERO, LLAVERO } from '../motor/llavero-medidas.js';
import { lugaresEnCama } from '../motor/placa-medidas.js';
import { disenarLlavero } from '../motor/llavero.js';
import { analizarDibujo } from './llavero-imagen.js';
import { $ } from './util-dom.js';
import * as formato from './formato.js';

const LADO_MAXIMO = 1000; // px: las imágenes más grandes se achican (no se nota en 6 cm)
const MM_VISTA = 0.2; // mm por píxel de la vista previa

/** Nombre del STL: "logo.png" -> "logo-llavero.stl"; con varios, "logo-llavero-x4.stl". */
export function nombreLlavero(nombreImagen, cantidad = 1) {
    return nombreImagen.replace(/\.[a-z0-9]+$/i, '') + '-llavero' + (cantidad > 1 ? `-x${cantidad}` : '') + '.stl';
}

// Píxeles RGBA de la imagen, con su transparencia.
async function leerPixeles(buffer) {
    const imagen = await createImageBitmap(new Blob([buffer]));
    const k = Math.min(1, LADO_MAXIMO / Math.max(imagen.width, imagen.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(imagen.width * k));
    canvas.height = Math.max(1, Math.round(imagen.height * k));
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(imagen, 0, 0, canvas.width, canvas.height);
    imagen.close?.();
    return ctx.getImageData(0, 0, canvas.width, canvas.height);
}

// Dibujo de la imagen ya analizado; si no se puede usar, avisa por qué y devuelve null.
async function leerDibujo(buffer) {
    const pixeles = await leerPixeles(buffer).catch(() => null);
    const dibujo = pixeles && analizarDibujo(pixeles);
    if (!pixeles) alert('No pudimos abrir esa imagen. Probá con un PNG, JPG o WebP.');
    else if (!dibujo) alert('No encontramos un dibujo en esa imagen: es toda del mismo color.');
    return dibujo;
}

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

// Pinta la base y el relieve en el canvas (lo que no es llavero queda transparente).
function pintarVista(canvas, d, colores) {
    const [x0, y0, x1, y1] = d.caja;
    canvas.width = x1 - x0;
    canvas.height = y1 - y0;
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(canvas.width, canvas.height);
    const [base, relieve] = colores.map(rgb);
    for (let y = y0, p = 0; y < y1; y++) {
        for (let x = x0; x < x1; x++, p += 4) {
            const i = y * d.ancho + x;
            if (d.base[i]) img.data.set([...(d.relieve[i] ? relieve : base), 255], p);
        }
    }
    ctx.putImageData(img, 0, 0);
}

// Qué conviene avisar de este diseño.
function avisos(d, { cantidad, entran, cama, movible }) {
    const a = [];
    if (!d.relieve.includes(1)) a.push('El dibujo quedó afuera del llavero: achicalo o centralo.');
    else if (d.recortado > 0.03)
        a.push(
            movible ? 'Una parte del dibujo queda afuera y se recorta.' : 'Los bordes del dibujo se recortan un poco.',
        );
    if (d.finos > 0.1) a.push('Tiene trazos muy finos: los engrosamos para que se puedan imprimir.');
    if (!entran) a.push(`No entra en la cama de tu impresora (${cama.x} × ${cama.y} mm).`);
    else if (cantidad > entran) a.push(`En tu cama entran ${entran}: hacé el resto en otra tanda.`);
    return a;
}

// Lee los controles de la hoja.
function leerOpciones() {
    const valor = nombre => document.querySelector(`#hojaLlavero [name=${nombre}]:checked`).value;
    return {
        forma: valor('formaLlavero'),
        tamano: Number(valor('tamanoLlavero')),
        zoom: Number($('zoomLlavero').value) / 100,
        oscuro: valor('partesLlavero') === 'oscuro',
        dosColores: $('dosColores').checked,
        colores: [$('colorBase').value, $('colorDibujo').value],
        cantidad: Math.max(1, Math.floor(Number($('cantidadLlavero').value)) || 1),
    };
}

// Mover la imagen: arrastrando sobre la vista previa o con las flechas del teclado.
function conectarMover(canvas, mover) {
    let ultimo = null;
    canvas.onpointerdown = e => {
        ultimo = e;
        canvas.setPointerCapture(e.pointerId);
    };
    canvas.onpointermove = e => {
        if (!ultimo) return;
        const mm = (canvas.width * MM_VISTA) / canvas.getBoundingClientRect().width; // mm por px de pantalla
        mover((e.clientX - ultimo.clientX) * mm, (e.clientY - ultimo.clientY) * mm);
        ultimo = e;
    };
    canvas.onpointerup = canvas.onpointercancel = () => (ultimo = null);
    canvas.onkeydown = e => {
        const paso = { ArrowLeft: [-0.5, 0], ArrowRight: [0.5, 0], ArrowUp: [0, -0.5], ArrowDown: [0, 0.5] }[e.key];
        if (!paso) return;
        e.preventDefault();
        mover(...paso);
    };
}

const conTinta = ({ dibujo }, o) => ({ ...dibujo, tinta: (o.oscuro && dibujo.oscuro) || dibujo.silueta });
const diseno = ({ dx, dy }, o) => ({ forma: o.forma, tamano: o.tamano, zoom: o.zoom, dx, dy });

// Llena la hoja con un diseño: vista previa, medida, avisos y controles que corresponden.
function mostrar(d, o, cama) {
    const { movible } = FORMAS_LLAVERO[o.forma];
    const entran = lugaresEnCama(cama, d.medida).length;
    pintarVista($('vistaLlavero'), d, o.dosColores ? o.colores : [o.colores[0], sombra(o.colores[0])]);
    $('ajusteLlavero').hidden = !movible;
    $('coloresLlavero').hidden = !o.dosColores;
    $('zoomLlaveroValor').textContent = `${Math.round(o.zoom * 100)} %`;
    $('medidaLlavero').textContent = formato.milimetros({ x: d.medida.ancho, y: d.medida.alto, z: LLAVERO.relieve });
    const textos = avisos(d, { cantidad: o.cantidad, entran, cama, movible });
    $('avisoLlavero').textContent = textos.join(' ');
    $('avisoLlavero').hidden = !textos.length;
    $('generarLlavero').disabled = !entran || !d.relieve.includes(1);
}

// Pide la malla al worker, con las copias que entren, y la carga como modelo.
function generar(actual, o, cama, cargar) {
    const [dibujo, opciones] = [conTinta(actual, o), diseno(actual, o)];
    const lugares = lugaresEnCama(cama, disenarLlavero(dibujo, opciones, MM_VISTA).medida).slice(0, o.cantidad);
    cargar(
        nombreLlavero(actual.nombre, lugares.length),
        async () => (await llaverosAStl(dibujo, opciones, lugares)).stl,
        o.dosColores ? { pausas: [LLAVERO.base], colores: o.colores } : null,
    );
}

/**
 * Arma la hoja. `abrir()`/`cerrar()` son abrirHoja/cerrarHojas; `cargar(nombre, generar, datos)` carga el
 * modelo (generar() devuelve una promesa con el STL; `datos`: pausas y colores para `estado.placa`, o null
 * si es de un solo color); `cama()` da la medida de la cama de la impresora elegida ({ x, y } en mm).
 * @returns {{abrirImagen: (nombre: string, buffer: ArrayBuffer) => Promise<void>}}
 */
export function prepararLlavero({ abrir, cerrar, cargar, cama }) {
    let actual = null; // { nombre, dibujo, dx, dy }
    let pendiente = 0; // cuadro de animación pedido para redibujar

    function dibujar() {
        pendiente = 0;
        if (!actual) return;
        const o = leerOpciones();
        mostrar(disenarLlavero(conTinta(actual, o), diseno(actual, o), MM_VISTA), o, cama());
    }
    const redibujar = () => (pendiente ||= requestAnimationFrame(dibujar));
    const centrar = () => {
        Object.assign(actual, { dx: 0, dy: 0 });
        $('zoomLlavero').value = 100;
        redibujar();
    };

    $('hojaLlavero').oninput = redibujar;
    $('centrarLlavero').onclick = centrar;
    conectarMover($('vistaLlavero'), (x, y) => {
        if (!FORMAS_LLAVERO[leerOpciones().forma].movible) return;
        actual.dx += x;
        actual.dy += y;
        redibujar();
    });
    $('generarLlavero').onclick = () => {
        const o = leerOpciones();
        cerrar();
        generar(actual, o, cama(), cargar);
    };

    async function abrirImagen(nombre, buffer) {
        const dibujo = await leerDibujo(buffer);
        if (!dibujo) return;
        actual = { nombre, dibujo, dx: 0, dy: 0 };
        $('partesLlavero').hidden = !dibujo.oscuro;
        document.querySelector(`[name=partesLlavero][value=${dibujo.oscuro ? 'oscuro' : 'todo'}]`).checked = true;
        $('nombreImagenLlavero').textContent = nombre;
        centrar();
        abrir();
    }

    return { abrirImagen };
}

// El mismo color, más oscuro: así se distingue el relieve en un llavero de un solo color.
function sombra(hex) {
    return (
        '#' +
        rgb(hex)
            .map(v =>
                Math.round(v * 0.72)
                    .toString(16)
                    .padStart(2, '0'),
            )
            .join('')
    );
}
