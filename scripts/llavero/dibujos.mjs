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
