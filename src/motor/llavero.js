// Llaveros: base con agujero y el dibujo de una imagen en relieve (sin DOM: corre en la UI para la vista
// previa, en el worker de conversión y en Node). ADR 0009.
//
// Flujo: formaBase (llavero-formas) da la base -> disenarLlavero ubica el dibujo, engrosa los trazos finos
// y lo recorta a la base -> generarLlaveros pasa las máscaras a contornos, las extruye y repite la pieza en
// los lugares de la cama. La vista previa usa el mismo disenarLlavero con píxeles más grandes: lo que se
// ve es lo que sale.
//
// Alturas (alturasLlavero): base de 0 a 2,4 mm y arriba un nivel de relieve por color del dibujo. Cada nivel
// está adentro del de abajo, así nada queda en el aire, y entre uno y otro se cambia el filamento.

import { LLAVERO, alturasLlavero } from './llavero-medidas.js';
import { formaBase, dibujoEn, pintar } from './llavero-formas.js';
import { distancia2, agrandar, achicar } from './distancias.js';
import { trazarBordes, simplificar, agrupar, area } from './contornos.js';
import { extruir } from './extruir.js';

const MM_MALLA = 0.08; // mm por píxel para la malla
const TOLERANCIA = 0.75; // píxeles (0,06 mm) que se puede apartar un contorno al simplificarlo
const BORDE_LIBRE = 1; // mm entre el relieve y el borde de la base o el agujero
const MEDIO_TRAZO = 0.3; // mm: los trazos de menos del doble se engrosan (con boquilla de 0,4 mm, se pierden)
const ENGROSE = 0.2; // mm que se agregan a cada lado de un trazo fino

// Engrosa sólo los trazos finos: los que desaparecen al achicar y volver a agrandar. Las esquinas de las
// partes gruesas también desaparecen, pero quedan pegadas a lo que sobrevive: esas no se tocan.
function engrosarFinos(m, { ancho, alto, mm }) {
    const r = MEDIO_TRAZO / mm;
    const cerca2 = (ENGROSE / mm) ** 2;
    const gruesos = agrandar(achicar(m, ancho, alto, r), ancho, alto, r);
    const alGrueso = distancia2(gruesos, ancho, alto, 1);
    let finos = 0,
        total = 0;
    const fino = m.map((t, i) => {
        const es = t && alGrueso[i] > cerca2 ? 1 : 0;
        finos += es;
        total += t;
        return es;
    });
    if (!finos) return { mascara: m, parte: 0 };
    const gordos = agrandar(fino, ancho, alto, ENGROSE / mm);
    return { mascara: m.map((t, i) => t | gordos[i]), parte: finos / total };
}

// Máscaras de los niveles, de abajo hacia arriba, con los trazos finos engrosados. Se arman desde arriba: lo
// que se engrosó en un nivel también se agrega a los de abajo, que lo tienen que sostener.
function mascarasDeNiveles(niveles, dibujo, puesto, g) {
    const mascaras = [];
    let finos = 0;
    for (let k = niveles.length - 1; k >= 0; k--) {
        const { mascara, parte } = engrosarFinos(pintar(g, dibujoEn(dibujo, niveles[k], puesto)), g);
        const arriba = mascaras[0];
        mascaras.unshift(arriba ? mascara.map((t, i) => t | arriba[i]) : mascara);
        finos = Math.max(finos, parte);
    }
    return { mascaras, finos };
}

const cuenta = m => m.reduce((s, x) => s + x, 0);

// Caja de lo lleno de una máscara, en píxeles: [x0, y0, x1, y1).
function cajaDe(m, ancho) {
    let [x0, y0, x1, y1] = [Infinity, Infinity, 0, 0];
    m.forEach((v, i) => {
        if (!v) return;
        const [x, y] = [i % ancho, Math.floor(i / ancho)];
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x + 1);
        y1 = Math.max(y1, y + 1);
    });
    return [x0, y0, x1, y1];
}

/**
 * Máscaras de la base y de los niveles de relieve de un llavero.
 * @param {{ancho:number, alto:number, niveles:Uint8Array[], silueta:Uint8Array}} dibujo `niveles`: un campo por
 *   color, de abajo hacia arriba y cada uno adentro del anterior (ver ui/llavero-colores.js).
 * @param {{forma:string, tamano:number, zoom?:number, dx?:number, dy?:number}} opciones zoom 1 = que entre
 *   justo; dx y dy, corrimiento del dibujo en mm (y hacia abajo). "contorno" ignora los tres.
 * @param {number} [mm] milímetros por píxel.
 * @returns {{ancho:number, alto:number, mm:number, base:Uint8Array, niveles:Uint8Array[], caja:number[],
 *   medida:{ancho:number, alto:number}, finos:number, recortado:number}} `finos` y `recortado`: partes
 *   (0 a 1) del dibujo que se engrosó y que quedó afuera.
 */
export function disenarLlavero(dibujo, { forma, tamano, zoom = 1, dx = 0, dy = 0 }, mm = MM_MALLA) {
    const { g, base, agujero, lugar } = formaBase(dibujo, forma, tamano, mm);
    const fijo = forma === 'contorno';
    const puesto = fijo ? lugar : { cx: lugar.cx + dx, cy: lugar.cy + dy, escala: lugar.escala * zoom };
    const r = LLAVERO.agujero / 2;
    pintar(g, (x, y) => Math.hypot(x - agujero.x, y - agujero.y) <= r).forEach((h, i) => h && (base[i] = 0));

    const { mascaras, finos } = mascarasDeNiveles(dibujo.niveles, dibujo, puesto, g);
    const alBorde = distancia2(base, g.ancho, g.alto, 0);
    const libre2 = (BORDE_LIBRE / mm) ** 2;
    const recortar = m => m.map((t, i) => (t && alBorde[i] > libre2 ? 1 : 0));
    const caja = cajaDe(base, g.ancho);
    // Lo que cae afuera de la grilla también cuenta como recortado: se compara con el dibujo entero.
    const entero = dibujo.niveles[0].reduce((s, t) => s + (t >= 128 ? 1 : 0), 0) * (puesto.escala / mm) ** 2;
    const quedo = cuenta(recortar(pintar(g, dibujoEn(dibujo, dibujo.niveles[0], puesto))));
    return {
        ancho: g.ancho,
        alto: g.alto,
        mm,
        base,
        niveles: mascaras.map(recortar),
        caja,
        medida: { ancho: (caja[2] - caja[0]) * mm, alto: (caja[3] - caja[1]) * mm },
        finos,
        recortado: Math.max(0, 1 - quedo / Math.max(1, entero)),
    };
}

// Pasa el lazo por el medio de cada lado de píxel: la escalera de una diagonal queda recta, así las curvas
// salen más suaves y con menos triángulos.
function suavizar(l) {
    return l.map((v, i) => (v + l[(i + 2) % l.length]) / 2);
}

// Contornos de una máscara en mm, con el 0 en la esquina de abajo a la izquierda de la caja e y hacia arriba.
function formasEnMm(mascara, { ancho, alto, mm, caja }) {
    const minima = (0.4 / mm) ** 2; // descarta motas de menos de 0,4 × 0,4 mm
    const lazos = trazarBordes(mascara, ancho, alto)
        .filter(l => Math.abs(area(l)) >= minima)
        .map(l => simplificar(suavizar(l), TOLERANCIA));
    const pasar = l => l.map((v, i) => (i % 2 ? caja[3] - v : v - caja[0]) * mm);
    return agrupar(lazos).map(f => ({ afuera: pasar(f.afuera), agujeros: f.agujeros.map(pasar) }));
}

/**
 * Vértices (9 números por triángulo, en mm) de uno o varios llaveros iguales.
 * @param {object} dibujo ver disenarLlavero.
 * @param {object} opciones ver disenarLlavero.
 * @param {{x:number, y:number, girar:boolean}[]} lugares uno por copia (lugaresEnCama de placa-medidas.js).
 * @returns {Float32Array}
 */
export function generarLlaveros(dibujo, opciones, lugares) {
    const d = disenarLlavero(dibujo, opciones);
    const uno = [];
    for (const f of formasEnMm(d.base, d)) extruir(f, 0, LLAVERO.base, uno);
    const alturas = alturasLlavero(d.niveles.length);
    const niveles = d.niveles.map(m => formasEnMm(m, d));
    if (!niveles[0].length) throw new Error('El dibujo no quedó adentro del llavero: achicalo o centralo.');
    niveles.forEach((formas, k) => formas.forEach(f => extruir(f, alturas[k], alturas[k + 1], uno)));
    const v = new Float32Array(uno.length * lugares.length);
    lugares.forEach(({ x, y, girar }, n) => {
        for (let i = 0, o = n * uno.length; i < uno.length; i += 3) {
            v[o + i] = x + (girar ? d.medida.alto - uno[i + 1] : uno[i]);
            v[o + i + 1] = y + (girar ? uno[i] : uno[i + 1]);
            v[o + i + 2] = uno[i + 2];
        }
    });
    return v;
}
