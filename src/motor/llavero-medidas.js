// Medidas y opciones de los llaveros (ver llavero.js). Módulo aparte y sin dependencias para que la UI
// las use sin cargar el generador.

/** Alturas y agujero, en mm. La base va de un color y el relieve de otro (una pausa en `base`). */
export const LLAVERO = { base: 2.4, relieve: 3.2, agujero: 4, pared: 2.5 };

/** Formas disponibles: nombre que ve la persona y si la imagen se puede mover y agrandar adentro. */
export const FORMAS_LLAVERO = {
    redondo: { nombre: 'Redondo', movible: true },
    chapita: { nombre: 'Chapita', movible: true },
    corazon: { nombre: 'Corazón', movible: true },
    contorno: { nombre: 'Contorno', movible: false }, // sigue la silueta del dibujo
};
