// Kiri reparte algunos cálculos en un pool de sub-workers ("minions"). Como
// nosotros corremos todo en un solo worker (para ahorrar RAM), lo que se le pide
// al pool se quedaría esperando para siempre. Acá reemplazamos esas funciones
// por versiones que calculan en el mismo worker (lo mismo que hace minion.js):
//   - sombras de los soportes automáticos (cam_shadow_stack/_z);
//   - resta entre capas vecinas (subtract) y unión (union). Ojo: Kiri sólo usa
//     el pool si la capa tiene muchas islas (ej. una litofanía); con piezas
//     simples ya calcula acá, así que el cuelgue aparecía sólo en algunos modelos.
// Cualquier otro pedido al pool da error, en vez de colgarse en silencio.

import { newWidget } from '../../vendor/kiri/src/kiri/core/widget.js';
import { codec } from '../../vendor/kiri/src/kiri/core/codec.js';
import { polygons as POLY } from '../../vendor/kiri/src/geo/polygons.js';

export function usarMinionsLocales(minions) {
    let sombras; // equivalente a cache.shadow_stack del minion

    minions.broadcast = (cmd, datos) => {
        if (cmd === 'cam_shadow_stack') {
            sombras = datos && datos.clear ? undefined : datos;
        }
        // El resto de los broadcasts sólo sirven con el pool activo: se ignoran.
    };

    minions.queueAsync = async trabajo => {
        if (trabajo.cmd === 'cam_shadow_z') {
            const polys = newWidget().computeShadowAtZ(trabajo.z, trabajo.t, sombras);
            return { data: codec.encode(polys) };
        }
        return minions.queue(trabajo);
    };

    minions.subtract = async ({ a, b, outA, outB, z, area, wasm }) => {
        POLY.subtract(a, b, outA, outB, z, area, { wasm });
    };

    minions.union = async (polys, minarea) => POLY.union(polys, minarea, true);

    minions.queue = trabajo => {
        throw new Error(`Operación en paralelo no soportada: ${trabajo.cmd}`);
    };
}
