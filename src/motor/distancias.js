// Distancias y morfología de máscaras de píxeles (sin DOM: corre en la UI, en workers y en Node).
//
// Responsabilidad: agrandar y achicar una máscara con bordes redondos, rellenar huecos y contar partes.
// Lo usan los llaveros (llavero.js). `engordar` de contornos.js es más rápida, pero deja esquinas cuadradas.
// Fuera de la máscara se considera vacío. Todas devuelven máscaras nuevas (1 = lleno).

const LEJOS = 1e12;

/**
 * Distancia al cuadrado (en píxeles) de cada píxel al más cercano con `valor` (Felzenszwalb y
 * Huttenlocher: exacta y de tiempo lineal).
 * @param {Uint8Array} m máscara ancho × alto.
 * @param {number} ancho
 * @param {number} alto
 * @param {0|1} [valor] a qué píxeles se mide.
 * @returns {Float64Array}
 */
export function distancia2(m, ancho, alto, valor = 1) {
    const d = Float64Array.from(m, x => (x === valor ? 0 : LEJOS));
    const n = Math.max(ancho, alto);
    const aux = { f: new Float64Array(n), v: new Int32Array(n), z: new Float64Array(n + 1) };
    for (let x = 0; x < ancho; x++) linea(d, x, ancho, alto, aux);
    for (let y = 0; y < alto; y++) linea(d, y * ancho, 1, ancho, aux);
    return d;
}

// Transformada de una fila o columna: envolvente inferior de parábolas.
function linea(d, inicio, paso, n, { f, v, z }) {
    for (let i = 0; i < n; i++) f[i] = d[inicio + i * paso];
    let k = 0;
    v[0] = 0;
    z[0] = -Infinity;
    z[1] = Infinity;
    for (let q = 1; q < n; q++) {
        const corte = () => (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * (q - v[k]));
        let s = corte();
        while (s <= z[k]) {
            k--;
            s = corte();
        }
        v[++k] = q;
        z[k] = s;
        z[k + 1] = Infinity;
    }
    k = 0;
    for (let q = 0; q < n; q++) {
        while (z[k + 1] < q) k++;
        d[inicio + q * paso] = (q - v[k]) ** 2 + f[v[k]];
    }
}

/** Agranda la máscara `r` píxeles, con esquinas redondas. @returns {Uint8Array} */
export function agrandar(m, ancho, alto, r) {
    if (r <= 0) return m.slice();
    return Uint8Array.from(distancia2(m, ancho, alto, 1), d => (d <= r * r ? 1 : 0));
}

/** Achica la máscara `r` píxeles. @returns {Uint8Array} */
export function achicar(m, ancho, alto, r) {
    if (r <= 0) return m.slice();
    return Uint8Array.from(distancia2(m, ancho, alto, 0), d => (d > r * r ? 1 : 0));
}

// Marca en `vistos` lo que se alcanza desde `inicio` (4 vecinos) por píxeles con `valor`.
function inundar(m, ancho, alto, inicio, valor, vistos) {
    const pila = [inicio];
    vistos[inicio] = 1;
    const probar = i => {
        if (m[i] !== valor || vistos[i]) return;
        vistos[i] = 1;
        pila.push(i);
    };
    while (pila.length) {
        const i = pila.pop();
        const x = i % ancho;
        if (x > 0) probar(i - 1);
        if (x < ancho - 1) probar(i + 1);
        if (i >= ancho) probar(i - ancho);
        if (i < ancho * (alto - 1)) probar(i + ancho);
    }
}

/** Rellena los huecos: lo vacío que no llega al borde de la máscara. @returns {Uint8Array} */
export function rellenarHuecos(m, ancho, alto) {
    const fondo = new Uint8Array(m.length);
    const desde = i => m[i] === 0 && !fondo[i] && inundar(m, ancho, alto, i, 0, fondo);
    for (let x = 0; x < ancho; x++) {
        desde(x);
        desde((alto - 1) * ancho + x);
    }
    for (let y = 0; y < alto; y++) {
        desde(y * ancho);
        desde(y * ancho + ancho - 1);
    }
    return Uint8Array.from(fondo, f => (f ? 0 : 1));
}

/** Cantidad de partes separadas de la máscara (0 si está vacía). @returns {number} */
export function contarPartes(m, ancho, alto) {
    const vistos = new Uint8Array(m.length);
    let n = 0;
    for (let i = 0; i < m.length; i++) {
        if (m[i] !== 1 || vistos[i]) continue;
        n++;
        inundar(m, ancho, alto, i, 1, vistos);
    }
    return n;
}
