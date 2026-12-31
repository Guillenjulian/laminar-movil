// Medidas y opciones de los llaveros (ver llavero.js). Módulo aparte y sin dependencias para que la UI
// las use sin cargar el generador.

/** Alto de la base, agujero y pared alrededor, en mm. */
export const LLAVERO = { base: 2.4, agujero: 4, pared: 2.5 };

/**
 * Alturas del relieve. Cada color va en su nivel, uno arriba del otro: con varios, niveles más bajos.
 * @param {number} niveles cantidad de colores del dibujo.
 * @returns {number[]} de abajo hacia arriba, empezando por la base: el nivel k va de [k] a [k + 1]. Todas
 *   menos la última son cambios de filamento.
 */
export function alturasLlavero(niveles) {
    const paso = niveles === 1 ? 0.8 : 0.6; // 0,6: dos capas o más en todas las calidades, para que no se transparente
    return Array.from({ length: niveles + 1 }, (_, k) => Math.round((LLAVERO.base + k * paso) * 10) / 10);
}

/** Formas disponibles: nombre que ve la persona y si la imagen se puede mover y agrandar adentro. */
export const FORMAS_LLAVERO = {
    redondo: { nombre: 'Redondo', movible: true },
    chapita: { nombre: 'Chapita', movible: true },
    corazon: { nombre: 'Corazón', movible: true },
    contorno: { nombre: 'Contorno', movible: false }, // sigue la silueta del dibujo
};
