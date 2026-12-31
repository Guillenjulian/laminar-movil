// Forma de la base de cada llavero, como máscara de píxeles (sin DOM).
//
// Responsabilidad: `formaBase` dibuja la base (con la oreja, sin el agujero), dice dónde va el agujero y
// en qué lugar y con qué escala entra el dibujo. Coordenadas en mm con el 0 en el centro de la forma e y
// hacia abajo; una grilla es { ancho, alto, mm, x0, y0 } (mm por píxel y posición de su esquina).

import { LLAVERO } from './llavero-medidas.js';
import { agrandar, achicar, rellenarHuecos, contarPartes } from './distancias.js';

const RADIO_OREJA = LLAVERO.agujero / 2 + LLAVERO.pared;
const BORDE = 2; // mm libres entre el dibujo (sin agrandar) y el borde de la base
const MARGEN_CONTORNO = 3; // mm de base alrededor de la silueta
const UNION_MINIMA = 4; // mm de ancho de las uniones entre partes sueltas
const AIRE = 1; // mm vacíos alrededor de la grilla

function grilla(x0, y0, x1, y1, mm) {
    return { ancho: Math.ceil((x1 - x0) / mm), alto: Math.ceil((y1 - y0) / mm), mm, x0, y0 };
}

/**
 * Llena una máscara preguntando en el centro de cada píxel.
 * @param {{ancho:number, alto:number, mm:number, x0:number, y0:number}} g
 * @param {(x: number, y: number) => boolean} adentro
 * @returns {Uint8Array}
 */
export function pintar(g, adentro) {
    const m = new Uint8Array(g.ancho * g.alto);
    for (let f = 0; f < g.alto; f++)
        for (let c = 0; c < g.ancho; c++)
            if (adentro(g.x0 + (c + 0.5) * g.mm, g.y0 + (f + 0.5) * g.mm)) m[f * g.ancho + c] = 1;
    return m;
}

/**
 * Lee un campo del dibujo (0 a 255) en un punto en píxeles, con interpolación bilineal; afuera, 0.
 * @returns {number}
 */
export function leerCampo(campo, ancho, alto, x, y) {
    x -= 0.5;
    y -= 0.5;
    const [c, f] = [Math.floor(x), Math.floor(y)];
    const [u, w] = [x - c, y - f];
    const v = (i, j) => (i < 0 || j < 0 || i >= ancho || j >= alto ? 0 : campo[j * ancho + i]);
    return (v(c, f) * (1 - u) + v(c + 1, f) * u) * (1 - w) + (v(c, f + 1) * (1 - u) + v(c + 1, f + 1) * u) * w;
}

/** Función que dice si un punto (mm) cae en el campo del dibujo puesto en `lugar` { cx, cy, escala }. */
export function dibujoEn(dibujo, campo, { cx, cy, escala }) {
    const { ancho, alto } = dibujo;
    return (x, y) => leerCampo(campo, ancho, alto, (x - cx) / escala + ancho / 2, (y - cy) / escala + alto / 2) >= 128;
}

// Distancia del centro del dibujo a su punto más lejano (px): para que entre justo en un círculo.
function radioDelDibujo({ silueta, ancho, alto }) {
    let max = 1;
    for (let y = 0; y < alto; y++)
        for (let x = 0; x < ancho; x++)
            if (silueta[y * ancho + x] >= 128) max = Math.max(max, Math.hypot(x + 0.5 - ancho / 2, y + 0.5 - alto / 2));
    return max;
}

const enCaja = (dibujo, w, h) => Math.min(w / dibujo.ancho, h / dibujo.alto);
const enOreja = (x, y, o) => Math.hypot(x - o.x, y - o.y) <= RADIO_OREJA;

function redondo(dibujo, T, mm) {
    const R = T / 2;
    const agujero = { x: 0, y: -R - 1.5 };
    const g = grilla(-R - AIRE, agujero.y - RADIO_OREJA - AIRE, R + AIRE, R + AIRE, mm);
    const base = pintar(g, (x, y) => Math.hypot(x, y) <= R || enOreja(x, y, agujero));
    return { g, base, agujero, lugar: { cx: 0, cy: 0, escala: (R - BORDE) / radioDelDibujo(dibujo) } };
}

// Rectángulo redondeado, con el agujero adentro, a la izquierda.
function chapita(dibujo, T, mm) {
    const [w, h, r] = [T / 2, T * 0.275, 5];
    const agujero = { x: -w + RADIO_OREJA + 0.5, y: 0 };
    const g = grilla(-w - AIRE, -h - AIRE, w + AIRE, h + AIRE, mm);
    const base = pintar(
        g,
        (x, y) => Math.hypot(Math.max(0, Math.abs(x) - w + r), Math.max(0, Math.abs(y) - h + r)) <= r,
    );
    const [desde, hasta] = [agujero.x + LLAVERO.agujero / 2 + 1.5, w - BORDE];
    const lugar = { cx: (desde + hasta) / 2, cy: 0, escala: enCaja(dibujo, hasta - desde, 2 * (h - BORDE)) };
    return { g, base, agujero, lugar };
}

// Curva (x² + y² − 1)³ = x²y³: mide 2,28 de ancho, va de −1 a 1,24 y el hueco de arriba está en y = 1.
function corazon(dibujo, T, mm) {
    const s = T / 2.28;
    const agujero = { x: 0, y: -s - 1 };
    const g = grilla(-T / 2 - AIRE, Math.min(-1.24 * s, agujero.y - RADIO_OREJA) - AIRE, T / 2 + AIRE, s + AIRE, mm);
    const base = pintar(g, (x, y) => {
        const [a, b] = [x / s, -y / s];
        return (a * a + b * b - 1) ** 3 <= a * a * b ** 3 || enOreja(x, y, agujero);
    });
    return { g, base, agujero, lugar: { cx: 0, cy: -0.17 * s, escala: enCaja(dibujo, 1.4 * s, 1.25 * s) } };
}

// La silueta del dibujo sin huecos, con 3 mm de margen. Si tiene partes sueltas las une: agranda de más
// hasta que se tocan y después achica lo mismo (así los costados que ya estaban bien no cambian).
function contorno(dibujo, T, mm) {
    const lugar = { cx: 0, cy: 0, escala: enCaja(dibujo, T - 2 * MARGEN_CONTORNO, T - 2 * MARGEN_CONTORNO) };
    const [w, h] = [(dibujo.ancho * lugar.escala) / 2, (dibujo.alto * lugar.escala) / 2];
    for (let union = 0; union <= T; union = union ? union * 2 : 1) {
        const m = union + MARGEN_CONTORNO + 2 * RADIO_OREJA + AIRE;
        const g = grilla(-w - m, -h - m, w + m, h + m, mm);
        const silueta = pintar(g, dibujoEn(dibujo, dibujo.silueta, lugar));
        const grande = agrandar(silueta, g.ancho, g.alto, (union + MARGEN_CONTORNO) / mm);
        if (contarPartes(grande, g.ancho, g.alto) !== 1) continue;
        const llena = rellenarHuecos(grande, g.ancho, g.alto);
        const base = achicar(llena, g.ancho, g.alto, union / mm);
        // Las uniones tienen que aguantar: si al sacarles 2 mm por lado se cortan, se unen con más margen.
        const firme = achicar(base, g.ancho, g.alto, UNION_MINIMA / 2 / mm);
        if (contarPartes(firme, g.ancho, g.alto) !== 1) continue;
        const agujero = ponerOreja(g, base);
        // La oreja puede encerrar un huequito contra el borde: se tapa.
        return { g, base: rellenarHuecos(base, g.ancho, g.alto), agujero, lugar };
    }
    throw new Error('No encontramos un dibujo en la imagen.');
}

// Oreja arriba del centro de masa (así el llavero cuelga derecho), apoyada en el borde de la base.
function ponerOreja(g, base) {
    let suma = 0,
        n = 0;
    base.forEach((b, i) => b && ((suma += i % g.ancho), n++));
    const c = Math.round(suma / n);
    let f = 0;
    while (f < g.alto - 1 && !base[f * g.ancho + c]) f++;
    const agujero = { x: g.x0 + (c + 0.5) * g.mm, y: g.y0 + f * g.mm - 1.5 };
    pintar(g, (x, y) => enOreja(x, y, agujero)).forEach((o, i) => o && (base[i] = 1));
    return agujero;
}

/**
 * Base de un llavero.
 * @param {{ancho:number, alto:number, silueta:Uint8Array}} dibujo ver llavero-imagen.js.
 * @param {'redondo'|'chapita'|'corazon'|'contorno'} forma
 * @param {number} tamano lado más largo de la base sin la oreja, en mm.
 * @param {number} mm milímetros por píxel de la máscara.
 * @returns {{g: object, base: Uint8Array, agujero: {x:number, y:number}, lugar: {cx:number, cy:number, escala:number}}}
 */
export function formaBase(dibujo, forma, tamano, mm) {
    const armar = { redondo, chapita, corazon, contorno }[forma];
    if (!armar) throw new Error('Forma de llavero desconocida: ' + forma);
    return armar(dibujo, tamano, mm);
}
