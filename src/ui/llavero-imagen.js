// Análisis de la imagen de un llavero (ADR 0009): qué parte es dibujo y qué parte es fondo.
//
// Responsabilidad: a partir de los píxeles RGBA, separar el fondo (transparente o del color del borde),
// recortar el dibujo y dar dos campos de 0 a 255 (128 = el borde, así al agrandar queda suave): `silueta`,
// todo el dibujo, y `oscuro`, sólo sus partes oscuras (los trazos de un dibujo pintado).
// Los colores del dibujo los separa llavero-colores.js.
// No toca el DOM: recibe `{ data, width, height }` (como un ImageData), así corre también en Node.

import { separarColores } from './llavero-colores.js';

const DISTINTO = 50; // diferencia con el fondo (en el canal que más cambia) desde la que un píxel es dibujo
const CONTRASTE = 60; // diferencia de luminancia entre lo oscuro y lo claro para ofrecer "sólo lo oscuro"

const luminancia = (d, p) => 0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2];
const campo = v => Math.max(0, Math.min(255, Math.round(v)));

// Color del fondo: la mediana de cada canal en el borde de la imagen.
function colorDelBorde({ data, width: W, height: H }) {
    const orilla = [];
    for (let x = 0; x < W; x++) orilla.push(x, (H - 1) * W + x);
    for (let y = 0; y < H; y++) orilla.push(y * W, y * W + W - 1);
    return [0, 1, 2].map(k => orilla.map(i => data[i * 4 + k]).sort((a, b) => a - b)[orilla.length >> 1]);
}

// Color del fondo, o null si es transparente.
function colorDelFondo(img) {
    const n = img.width * img.height;
    let transparentes = 0;
    for (let i = 0; i < n; i++) if (img.data[i * 4 + 3] < 128) transparentes++;
    return transparentes > n * 0.02 ? null : colorDelBorde(img);
}

// Campo de todo el dibujo. Con fondo transparente manda la transparencia; si no, la diferencia con el fondo.
function campoSilueta({ data, width: W, height: H }, f) {
    const n = W * H;
    if (!f) return Uint8Array.from({ length: n }, (_, i) => data[i * 4 + 3]);
    return Uint8Array.from({ length: n }, (_, i) => {
        const p = i * 4;
        const dif = Math.max(...f.map((c, k) => Math.abs(data[p + k] - c)));
        return campo((dif / DISTINTO) * 128);
    });
}

// Umbral de Otsu entre lo oscuro y lo claro del dibujo; null si es todo parejo.
function umbralOscuro(data, silueta) {
    const h = new Float64Array(256);
    silueta.forEach((s, i) => s >= 128 && h[Math.round(luminancia(data, i * 4))]++);
    const total = h.reduce((a, b) => a + b, 0);
    const suma = h.reduce((a, b, i) => a + b * i, 0);
    let mejor = { v: -1 };
    for (let t = 0, w = 0, s = 0; t < 255; t++) {
        w += h[t];
        s += h[t] * t;
        if (!w || w === total) continue;
        const [m0, m1] = [s / w, (suma - s) / (total - w)];
        const v = w * (total - w) * (m1 - m0) ** 2;
        if (v > mejor.v) mejor = { v, m0, m1, oscuro: w / total };
    }
    const parejo = mejor.v < 0 || mejor.m1 - mejor.m0 < CONTRASTE || mejor.oscuro < 0.02 || mejor.oscuro > 0.95;
    return parejo ? null : (mejor.m0 + mejor.m1) / 2;
}

function cajaDelDibujo(silueta, W) {
    let [x0, y0, x1, y1] = [Infinity, Infinity, -1, -1];
    silueta.forEach((s, i) => {
        if (s < 128) return;
        const [x, y] = [i % W, Math.floor(i / W)];
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
    });
    return x1 < 0 ? null : { x0, y0, ancho: x1 - x0 + 1, alto: y1 - y0 + 1 };
}

/**
 * Separa el dibujo del fondo.
 * @param {{data: Uint8ClampedArray, width: number, height: number}} img
 * @returns {{ancho: number, alto: number, fondo: number[]|null, colores: object[], etiquetas: Uint8Array,
 *   silueta: Uint8Array, oscuro: Uint8Array|null}|null} recortado al dibujo; `fondo`: su color, o null si es
 *   transparente; `colores` y `etiquetas`: ver separarColores; `oscuro` es null si no hay partes claras y oscuras. null si no hay dibujo (imagen lisa).
 */
export function analizarDibujo(img) {
    const { data, width: W } = img;
    const fondo = colorDelFondo(img);
    const silueta = campoSilueta(img, fondo);
    const caja = cajaDelDibujo(silueta, W);
    if (!caja || caja.ancho < 8 || caja.alto < 8) return null;
    const umbral = umbralOscuro(data, silueta);
    const { colores, etiquetas } = separarColores(img, silueta);
    const recortar = valor => {
        const r = new Uint8Array(caja.ancho * caja.alto);
        for (let y = 0; y < caja.alto; y++)
            for (let x = 0; x < caja.ancho; x++) r[y * caja.ancho + x] = valor((caja.y0 + y) * W + caja.x0 + x);
        return r;
    };
    return {
        ancho: caja.ancho,
        alto: caja.alto,
        fondo,
        colores,
        etiquetas: recortar(i => etiquetas[i]),
        silueta: recortar(i => silueta[i]),
        oscuro:
            umbral === null ? null : recortar(i => Math.min(silueta[i], campo(128 + umbral - luminancia(data, i * 4)))),
    };
}
