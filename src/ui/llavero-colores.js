// Colores del dibujo de un llavero (ADR 0009): cuáles son y qué píxel va con cada uno.
//
// Responsabilidad: `separarColores` junta los colores parecidos en unos pocos (hasta MAXIMO_COLORES) y le da
// uno a cada píxel, del más claro al más oscuro; `nivelesDeColor` los pasa a niveles de relieve: el nivel k
// tiene los colores k en adelante, así cada color se apoya sobre los más claros y queda a la vista.
// Los bordes entre dos colores vienen difuminados: esos píxeles no cuentan como un color más y van con la
// zona que tienen al lado. No toca el DOM: corre también en Node.

/** Más colores piden demasiados cambios de filamento (y altura). La base es aparte. */
export const MAXIMO_COLORES = 5;

const PARECIDOS = 0.12; // distancia en OKLab por debajo de la cual dos colores son el mismo
const PARTE_MINIMA = 0.008; // parte del dibujo que tiene que ocupar un color para contar
const MOTA = 0.0003; // parte del dibujo por debajo de la cual una mancha suelta va con lo que la rodea
const SIN_COLOR = 255;

// Color sRGB (0 a 255) en OKLab, donde la distancia se parece a la diferencia que ve una persona.
function oklab([r, g, b]) {
    const [R, G, B] = [r, g, b].map(v => {
        const c = v / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
    const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
    const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
    return [
        0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
        1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
        0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    ];
}

const lejos = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const grupo = (rgb, peso) => ({ rgb, peso, lab: oklab(rgb) });
const mezclar = (a, b) => {
    const peso = a.peso + b.peso;
    return grupo(
        a.rgb.map((v, k) => (v * a.peso + b.rgb[k] * b.peso) / peso),
        peso,
    );
};

// Junta de a pares los grupos más parecidos, hasta que sean `maximo` y ninguno se parezca a otro.
function juntar(grupos, maximo, parecidos = PARECIDOS) {
    const g = [...grupos];
    while (g.length > 1) {
        let mejor = { costo: Infinity };
        for (let i = 0; i < g.length; i++)
            for (let j = i + 1; j < g.length; j++) {
                const d = lejos(g[i].lab, g[j].lab);
                // Con colores de más, se sacrifica primero el que menos se nota (chico y parecido a otro).
                const costo = d < parecidos ? d - 10 : d * Math.sqrt(Math.min(g[i].peso, g[j].peso));
                if (costo < mejor.costo) mejor = { costo, i, j };
            }
        if (mejor.costo >= 0 && g.length <= maximo) break;
        g[mejor.i] = mezclar(g[mejor.i], g[mejor.j]);
        g.splice(mejor.j, 1);
    }
    return g;
}

const masParecido = (lab, grupos) =>
    grupos.reduce((m, g, i) => (lejos(lab, g.lab) < lejos(lab, grupos[m].lab) ? i : m), 0);

// Marca los píxeles de paso: los que son la mezcla de los dos colores que tienen a los costados.
function bordesDifusos({ data, width: W, height: H }) {
    const dif = (i, j) =>
        Math.abs(data[i * 4] - data[j * 4]) +
        Math.abs(data[i * 4 + 1] - data[j * 4 + 1]) +
        Math.abs(data[i * 4 + 2] - data[j * 4 + 2]);
    const paso = new Uint8Array(W * H);
    for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
            const i = y * W + x;
            for (const [dx, dy] of [
                [2, 0],
                [0, 2],
                [2, 2],
                [2, -2],
            ]) {
                if (x < dx || x + dx >= W || y < Math.abs(dy) || y + Math.abs(dy) >= H) continue;
                const [a, b] = [i - dx - dy * W, i + dx + dy * W];
                const [da, db] = [dif(i, a), dif(i, b)];
                if (Math.min(da, db) > 24 && da + db < dif(a, b) * 1.12) paso[i] = 1;
            }
        }
    return paso;
}

// Colores del dibujo, según los píxeles que no son de paso, del más claro al más oscuro.
function paleta({ data }, esDibujo, paso) {
    const cubos = new Map(); // colores redondeados a 16 niveles por canal
    let total = 0;
    for (let i = 0; i < esDibujo.length; i++) {
        if (!esDibujo[i] || paso[i]) continue;
        const [r, g, b] = data.subarray(i * 4, i * 4 + 3);
        const clave = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
        const c = cubos.get(clave) ?? [0, 0, 0, 0];
        [r, g, b, 1].forEach((v, k) => (c[k] += v));
        cubos.set(clave, c);
        total++;
    }
    const grupos = [...cubos.values()]
        .sort((a, b) => b[3] - a[3])
        .slice(0, 160)
        .map(([r, g, b, n]) => grupo([r / n, g / n, b / n], n));
    const claros = juntar(grupos, Infinity).filter(g => g.peso >= total * PARTE_MINIMA);
    return juntar(claros, MAXIMO_COLORES).sort((a, b) => b.lab[0] - a.lab[0]);
}

// Completa los píxeles sin color con el del vecino con color más cercano.
function extender(etiquetas, W) {
    const cola = [];
    etiquetas.forEach((e, i) => e !== SIN_COLOR && cola.push(i));
    for (let k = 0; k < cola.length; k++) {
        const i = cola[k];
        const x = i % W;
        for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) {
            if (j < 0 || j >= etiquetas.length || etiquetas[j] !== SIN_COLOR) continue;
            etiquetas[j] = etiquetas[i];
            cola.push(j);
        }
    }
}

// Quita el color a las manchas de menos de `minimo` píxeles.
function borrarMotas(etiquetas, W, minimo) {
    const visto = new Uint8Array(etiquetas.length);
    for (let i = 0; i < etiquetas.length; i++) {
        if (visto[i] || etiquetas[i] === SIN_COLOR) continue;
        const mancha = [i];
        visto[i] = 1;
        for (let k = 0; k < mancha.length; k++) {
            const [p, x] = [mancha[k], mancha[k] % W];
            for (const j of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p - W, p + W]) {
                if (j < 0 || j >= etiquetas.length || visto[j] || etiquetas[j] !== etiquetas[i]) continue;
                visto[j] = 1;
                mancha.push(j);
            }
        }
        if (mancha.length < minimo) for (const p of mancha) etiquetas[p] = SIN_COLOR;
    }
}

/**
 * Colores del dibujo y el de cada píxel.
 * @param {{data: Uint8ClampedArray, width: number, height: number}} img
 * @param {Uint8Array} silueta campo del dibujo (128 o más = dibujo), del tamaño de la imagen.
 * @returns {{colores: {rgb: number[], peso: number}[], etiquetas: Uint8Array}} colores del más claro al más
 *   oscuro; `etiquetas`: posición en `colores` (los píxeles del fondo llevan la del dibujo más cercano).
 */
export function separarColores(img, silueta) {
    const { data, width: W } = img;
    const esDibujo = silueta.map(s => (s >= 128 ? 1 : 0));
    let paso = bordesDifusos(img);
    const total = esDibujo.reduce((a, b) => a + b, 0);
    // Un dibujo de líneas muy finas puede ser casi todo borde: ahí se usan todos los píxeles.
    if (esDibujo.reduce((s, d, i) => s + (d && !paso[i] ? 1 : 0), 0) < total * 0.1) paso = new Uint8Array(paso.length);
    const colores = paleta(img, esDibujo, paso);
    const memoria = new Map();
    const etiquetas = esDibujo.map((d, i) => {
        if (!d || paso[i]) return SIN_COLOR;
        const p = i * 4;
        const clave = (data[p] << 16) | (data[p + 1] << 8) | data[p + 2];
        if (!memoria.has(clave)) memoria.set(clave, masParecido(oklab(data.subarray(p, p + 3)), colores));
        return memoria.get(clave);
    });
    // Primero se completan los bordes: así una línea fina queda entera y no se toma por motas sueltas.
    extender(etiquetas, W);
    borrarMotas(etiquetas, W, Math.max(4, total * MOTA));
    extender(etiquetas, W);
    return { colores: colores.map(({ rgb, peso }) => ({ rgb, peso })), etiquetas };
}

/** Color [r, g, b] como "#rrggbb". @returns {string} */
export function aHex(rgb) {
    return '#' + [...rgb].map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
}

/**
 * Niveles de relieve del dibujo con hasta `cuantos` colores (los más parecidos se juntan).
 * @param {{silueta: Uint8Array, colores: {rgb: number[], peso: number}[], etiquetas: Uint8Array}} dibujo
 * @param {number} cuantos
 * @returns {{colores: string[], niveles: Uint8Array[]}} un color y un campo (ver llavero-imagen.js) por
 *   nivel, de abajo hacia arriba.
 */
export function nivelesDeColor({ silueta, colores, etiquetas }, cuantos) {
    const originales = colores.map(c => grupo(c.rgb, c.peso));
    const juntos = juntar(originales, cuantos, 0).sort((a, b) => b.lab[0] - a.lab[0]);
    const nivelDe = originales.map(o => masParecido(o.lab, juntos));
    // Un nivel con varios colores juntos lleva el que más ocupa: la mezcla no estaría en el dibujo.
    const principal = k => originales.filter((_, i) => nivelDe[i] === k).reduce((m, o) => (o.peso > m.peso ? o : m));
    return {
        colores: juntos.map((_, k) => aHex(principal(k).rgb)),
        niveles: juntos.map((_, k) => (k ? silueta.map((s, i) => (nivelDe[etiquetas[i]] >= k ? s : 0)) : silueta)),
    };
}
