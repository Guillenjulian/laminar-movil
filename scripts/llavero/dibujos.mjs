// Dibujos sintéticos para las pruebas de los llaveros.

/** Imagen RGBA que pregunta el color de cada píxel: [r, g, b] o [r, g, b, a]. */
export function imagen(width, height, color) {
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
            const [r, g, b, a = 255] = color(x, y);
            data.set([r, g, b, a], (y * width + x) * 4);
        }
    return { data, width, height };
}

const BLANCO = [255, 255, 255];
const NEGRO = [20, 20, 20];
const AMARILLO = [255, 205, 40];

/** Carita amarilla con contorno, ojos y boca negros sobre blanco (300 × 300). */
export const carita = () =>
    imagen(300, 300, (x, y) => {
        const d = Math.hypot(x - 150, y - 150);
        if (d > 120) return BLANCO;
        const ojo = Math.hypot(Math.abs(x - 150) - 42, y - 115) < 15;
        const boca = Math.abs(Math.hypot(x - 150, y - 150) - 72) < 6 && y > 175;
        return d > 110 || ojo || boca ? NEGRO : AMARILLO;
    });

/** Tres letras de bloques (L, I, O) de color liso, separadas entre sí (240 × 100). */
export const letras = (tinta = [30, 60, 160], fondo = BLANCO) =>
    imagen(240, 100, (x, y) => {
        if (y < 15 || y >= 85) return fondo;
        const L = x >= 20 && x < 70 && (x < 36 || y >= 69);
        const I = x >= 100 && x < 116;
        const O = x >= 150 && x < 215 && !(x >= 166 && x < 199 && y >= 31 && y < 69);
        return L || I || O ? tinta : fondo;
    });

/** Cuadrado hueco de trazo muy fino: 2 px en 300. */
export const trazoFino = () =>
    imagen(300, 300, (x, y) => {
        const m = Math.max(Math.abs(x - 150), Math.abs(y - 150));
        return m < 100 && m >= 98 ? NEGRO : BLANCO;
    });

/**
 * Escudo de cuatro colores en franjas verticales, sobre blanco y con los bordes difuminados como en una
 * imagen real (320 × 320): amarillo 1/8, rojo 3/8, azul 2/8 y negro 2/8.
 * @param {number} [ruido] variación al azar (repetible) de cada canal.
 */
export function escudo(ruido = 0) {
    const franja = (x, y) => {
        if (x < 32 || x >= 288 || y < 32 || y >= 288) return BLANCO;
        const f = (x - 32) / 256;
        return f < 1 / 8 ? [250, 210, 40] : f < 4 / 8 ? [215, 35, 40] : f < 6 / 8 ? [35, 70, 170] : [15, 15, 15];
    };
    let semilla = 7;
    const azar = () => ((semilla = (semilla * 16807) % 2147483647) / 2147483647 - 0.5) * 2 * ruido;
    return imagen(320, 320, (x, y) => {
        const c = [0, 0, 0];
        for (const dy of [-1, 0, 1])
            for (const dx of [-1, 0, 1]) franja(x + dx, y + dy).forEach((v, k) => (c[k] += v / 9));
        return c.map(v => v + azar());
    });
}

/** Disco crema con un contorno negro de 4 px sobre un cuadrado marrón, todo difuminado (320 × 320). */
export function hocico() {
    const punto = (x, y) => {
        if (x < 20 || x >= 300 || y < 20 || y >= 300) return BLANCO;
        const d = Math.hypot(x - 160, y - 160);
        return Math.abs(d - 90) < 2 ? NEGRO : d < 90 ? [246, 217, 176] : [200, 141, 75];
    };
    return imagen(320, 320, (x, y) => {
        const c = [0, 0, 0];
        for (const dy of [-1, 0, 1])
            for (const dx of [-1, 0, 1]) punto(x + dx, y + dy).forEach((v, k) => (c[k] += v / 9));
        return c;
    });
}
