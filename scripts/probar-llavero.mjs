// Pruebas de los llaveros (Node, sin navegador): distancias, separación del dibujo y el fondo, y la malla de
// cada forma (cerrada, medidas, alturas, agujero, una sola pieza, trazos finos y copias).
//
// Uso: npm run test:llavero

import { distancia2, agrandar, achicar, rellenarHuecos, contarPartes } from '../src/motor/distancias.js';
import { disenarLlavero, generarLlaveros } from '../src/motor/llavero.js';
import { FORMAS_LLAVERO, alturasLlavero } from '../src/motor/llavero-medidas.js';
import { lugaresEnCama } from '../src/motor/placa-medidas.js';
import { analizarDibujo } from '../src/ui/llavero-imagen.js';
import { cerrada, rango } from './placa/malla.mjs';
import { nivelesDeColor } from '../src/ui/llavero-colores.js';
import { imagen, carita, letras, trazoFino, escudo, hocico } from './llavero/dibujos.mjs';

let fallas = 0;
function revisar(nombre, condicion, detalle = '') {
    console.log(`${condicion ? '  ✔' : '  ✘'} ${nombre} ${detalle}`);
    if (!condicion) fallas++;
}
const suma = m => m.reduce((a, b) => a + b, 0);
const UNO = [{ x: 0, y: 0, girar: false }];
const conTinta = (d, campo) => ({ ...d, niveles: [d[campo]] });

function probarDistancias() {
    console.log('\n▶ Distancias');
    const m = new Uint8Array(41 * 41);
    m[20 * 41 + 20] = 1;
    const d = distancia2(m, 41, 41);
    revisar('distancia exacta en diagonal (3, 4) = 5', d[24 * 41 + 23] === 25, `(${d[24 * 41 + 23]})`);
    const disco = agrandar(m, 41, 41, 10);
    revisar('agrandar un punto da un disco', Math.abs(suma(disco) - Math.PI * 100) < 12, `(${suma(disco)} px)`);
    revisar('achicar de más lo borra', suma(achicar(disco, 41, 41, 12)) === 0);
    const anillo = disco.slice();
    anillo[20 * 41 + 20] = 0;
    revisar('rellenar huecos', suma(rellenarHuecos(anillo, 41, 41)) === suma(disco));
    anillo[0] = 1;
    revisar('cuenta las partes', contarPartes(anillo, 41, 41) === 2 && contarPartes(new Uint8Array(9), 3, 3) === 0);
}

function probarAnalisis() {
    console.log('\n▶ Dibujo y fondo');
    const c = analizarDibujo(carita());
    revisar('carita: recortada al dibujo', Math.abs(c.ancho - 241) <= 2, `(${c.ancho} × ${c.alto})`);
    const parte = f => f.filter(v => v >= 128).length / f.length;
    revisar('carita: "todo" es el disco entero', Math.abs(parte(c.silueta) - Math.PI / 4) < 0.02);
    revisar('carita: "sólo lo oscuro" son los trazos', parte(c.oscuro) > 0.1 && parte(c.oscuro) < 0.3);
    revisar('letras de un color: no hay "sólo lo oscuro"', analizarDibujo(letras()).oscuro === null);
    const blancas = analizarDibujo(letras([255, 255, 255], [10, 30, 80]));
    const normales = analizarDibujo(letras());
    revisar(
        'letras blancas sobre fondo oscuro: igual que al revés',
        suma(blancas.silueta.map(v => +(v >= 128))) === suma(normales.silueta.map(v => +(v >= 128))),
    );
    const png = analizarDibujo(
        imagen(100, 100, (x, y) => (x > 20 && x < 80 && y > 30 && y < 60 ? [255, 255, 255] : [0, 0, 0, 0])),
    );
    revisar('fondo transparente: blanco también es dibujo', png?.ancho === 59 && png.alto === 29);
    revisar('imagen lisa: null', analizarDibujo(imagen(50, 50, () => [200, 200, 200])) === null);
}

function probarColores() {
    console.log('\n▶ Varios colores');
    const hex = d => nivelesDeColor(d, 9).colores.join(' ');
    revisar('carita: amarillo y negro', analizarDibujo(carita()).colores.length === 2, hex(analizarDibujo(carita())));
    revisar('letras de un color: uno', analizarDibujo(letras()).colores.length === 1);
    for (const [nombre, ruido] of [
        ['limpio', 0],
        ['con ruido de JPG', 14],
    ]) {
        const d = analizarDibujo(escudo(ruido));
        revisar(`escudo ${nombre}: 4 colores, sin inventar en los bordes difusos`, d.colores.length === 4, hex(d));
        const { niveles } = nivelesDeColor(d, 4);
        const parte = niveles.map(n => n.filter(v => v >= 128).length / niveles[0].filter(v => v >= 128).length);
        // Áreas dibujadas: amarillo 12,5 %, rojo 37,5 %, azul 25 % y negro 25 %.
        const bien = [1, 0.875, 0.5, 0.25].every((p, k) => Math.abs(parte[k] - p) < 0.02);
        revisar(`escudo ${nombre}: cada color ocupa lo suyo`, bien, parte.map(p => p.toFixed(3)).join(' '));
    }
    const d = analizarDibujo(escudo());
    revisar(
        'se puede pedir menos colores',
        nivelesDeColor(d, 2).colores.every(c => nivelesDeColor(d, 4).colores.includes(c)),
        nivelesDeColor(d, 2).colores.join(' '),
    );
    const h = analizarDibujo(hocico());
    const negro = nivelesDeColor(h, 3)
        .niveles.at(-1)
        .map(v => (v >= 128 ? 1 : 0));
    const huecos = contarPartes(
        negro.map(v => 1 - v),
        h.ancho,
        h.alto,
    );
    revisar('contorno fino entre dos colores: sin cortes', contarPartes(negro, h.ancho, h.alto) === 1 && huecos === 2);
}

function probarNiveles() {
    console.log('\n▶ Niveles de color');
    const d = analizarDibujo(escudo());
    for (const cuantos of [2, 3, 4]) {
        const dibujo = { ...d, niveles: nivelesDeColor(d, cuantos).niveles };
        const alturas = alturasLlavero(cuantos);
        const m = disenarLlavero(dibujo, { forma: 'redondo', tamano: 50 });
        const adentro = m.niveles.every((n, k) => !k || n.every((v, i) => !v || m.niveles[k - 1][i]));
        revisar(`${cuantos} niveles: cada uno apoyado en el de abajo`, m.niveles.length === cuantos && adentro);
        const v = generarLlaveros(dibujo, { forma: 'redondo', tamano: 50 }, UNO);
        const zs = [...new Set([...v].filter((_, i) => i % 3 === 2).map(z => z.toFixed(1)))].sort().join(' ');
        const espera = [0, ...alturas].map(z => z.toFixed(1)).join(' ');
        revisar(`${cuantos} niveles: malla cerrada con sus alturas`, cerrada(v) === 0 && zs === espera, zs);
    }
}

// Triángulos de la tapa de abajo que tapan el punto (x, y): 0 en el agujero.
function apoyado(v, x, y) {
    for (let i = 0; i < v.length; i += 9) {
        if (v[i + 2] || v[i + 5] || v[i + 8]) continue;
        const s = [0, 3, 6].map(k => {
            const [a, b] = [i + k, i + ((k + 3) % 9)];
            return Math.sign((v[b] - v[a]) * (y - v[a + 1]) - (v[b + 1] - v[a + 1]) * (x - v[a]));
        });
        if (Math.abs(s[0] + s[1] + s[2]) === 3) return true;
    }
    return false;
}

function probarFormas() {
    const casos = {
        carita: conTinta(analizarDibujo(carita()), 'oscuro'),
        letras: conTinta(analizarDibujo(letras()), 'silueta'),
    };
    for (const [nombre, dibujo] of Object.entries(casos)) {
        for (const forma of Object.keys(FORMAS_LLAVERO)) {
            console.log(`\n▶ ${nombre} · ${forma}`);
            const opciones = { forma, tamano: 50 };
            const d = disenarLlavero(dibujo, opciones);
            const v = generarLlaveros(dibujo, opciones, UNO);
            const [x, y, z] = [0, 1, 2].map(k => rango(v, k));
            revisar('ancho de 50 mm', Math.abs(x[1] - x[0] - 50) < 0.3, `(${x[1].toFixed(1)} × ${y[1].toFixed(1)} mm)`);
            revisar('apoya en 0 y llega a 3,2 mm', z[0] === 0 && Math.abs(z[1] - 3.2) < 1e-6);
            revisar('malla cerrada', cerrada(v) === 0, `(${cerrada(v)} sueltas, ${v.length / 9} triángulos)`);
            revisar('la base es una sola pieza', contarPartes(d.base, d.ancho, d.alto) === 1);
            const agujero = suma(rellenarHuecos(d.base, d.ancho, d.alto)) - suma(d.base);
            const mm2 = agujero * d.mm ** 2;
            revisar('un agujero de 4 mm', Math.abs(mm2 - Math.PI * 4) < 0.4, `(${mm2.toFixed(1)} mm²)`);
            revisar('sin recortes en la posición inicial', d.recortado < 0.03, `(${(d.recortado * 100).toFixed(1)} %)`);
            revisar('apoya alrededor del centro', apoyado(v, 25.013, 12.017));
        }
    }
}

function probarFinos() {
    console.log('\n▶ Trazos finos, mover, agrandar y copias');
    const fino = conTinta(analizarDibujo(trazoFino()), 'silueta');
    const d = disenarLlavero(fino, { forma: 'redondo', tamano: 40 });
    // El trazo mide unos 0,25 mm: tiene que quedar de al menos 0,55 mm en una fila que cruza el lado izquierdo.
    const medio = Math.round(d.alto - (1 + 20) / d.mm) * d.ancho;
    const corridas =
        d.niveles[0]
            .subarray(medio, medio + d.ancho)
            .join('')
            .match(/1+/g) ?? [];
    const grosor = corridas.length ? corridas[0].length * d.mm : 0;
    revisar('trazo de 0,25 mm: se engrosa a más de 0,55', grosor >= 0.55 && grosor < 0.9, `(${grosor.toFixed(2)} mm)`);
    revisar('avisa que engrosó', d.finos > 0.5, `(${d.finos.toFixed(2)})`);
}

function probarOpciones() {
    const gordo = conTinta(analizarDibujo(letras()), 'silueta');
    const l = disenarLlavero(gordo, { forma: 'chapita', tamano: 60 });
    revisar('letras gruesas: no engrosa', l.finos < 0.01, `(${l.finos.toFixed(3)})`);
    const grande = disenarLlavero(gordo, { forma: 'redondo', tamano: 50, zoom: 2 });
    revisar('agrandado al doble: avisa el recorte', grande.recortado > 0.2, `(${grande.recortado.toFixed(2)})`);
    const v = generarLlaveros(gordo, { forma: 'redondo', tamano: 50, zoom: 2 }, UNO);
    revisar('agrandado: sigue cerrado y de 50 mm', cerrada(v) === 0 && Math.abs(rango(v, 0)[1] - 50) < 0.3);
    let error = '';
    try {
        generarLlaveros(gordo, { forma: 'redondo', tamano: 50, dx: 200 }, UNO);
    } catch (e) {
        error = e.message;
    }
    revisar('dibujo afuera: error claro', error.includes('no quedó adentro'), error);
    const c = disenarLlavero(gordo, { forma: 'contorno', tamano: 60 });
    const firme = achicar(rellenarHuecos(c.base, c.ancho, c.alto), c.ancho, c.alto, 1.9 / c.mm);
    revisar('contorno de letras sueltas: uniones firmes', contarPartes(firme, c.ancho, c.alto) === 1);
}

function probarCopias() {
    const gordo = conTinta(analizarDibujo(letras()), 'silueta');
    const { medida } = disenarLlavero(gordo, { forma: 'chapita', tamano: 50 });
    const lugares = lugaresEnCama({ x: 220, y: 220 }, medida);
    const varios = generarLlaveros(gordo, { forma: 'chapita', tamano: 50 }, lugares);
    revisar(
        'copias: llenan la cama sin pasarse',
        lugares.length >= 20 && rango(varios, 0)[1] <= 210 && rango(varios, 1)[1] <= 210,
        `(${lugares.length})`,
    );
    const girado = generarLlaveros(gordo, { forma: 'chapita', tamano: 50 }, [{ x: 0, y: 0, girar: true }]);
    revisar(
        'girado: malla cerrada, 50 mm de alto',
        cerrada(girado) === 0 && Math.abs(rango(girado, 1)[1] - 50) < 0.3 && rango(girado, 0)[0] > -0.01,
    );
}

probarDistancias();
probarAnalisis();
probarColores();
probarNiveles();
probarFormas();
probarFinos();
probarOpciones();
probarCopias();
console.log(fallas ? `\n${fallas} prueba(s) fallaron` : '\nTodo OK');
process.exit(fallas ? 1 : 0);
