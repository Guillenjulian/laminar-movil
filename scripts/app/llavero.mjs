// Llavero desde un dibujo: hoja con vista previa, formas, relieve, tamaño, colores y copias; se genera,
// lamina y trae sola la pausa de color.
//
// Precondición: cualquier paso, con o sin modelo. Deja: paso 1 con el cubo de 20 mm cargado.

import fs from 'node:fs';
import path from 'node:path';
import { pngRgba } from '../lib/png.mjs';
import { carita, letras, escudo } from '../llavero/dibujos.mjs';

/** @param {import('../lib/app.mjs').Ctx} ctx */
export async function probarLlavero(ctx) {
    const { page: pagina, tmp, visible, elegirArchivo } = ctx;
    const png = path.join(tmp, 'carita.png'),
        logo = path.join(tmp, 'logo.png'),
        cuatro = path.join(tmp, 'escudo.png');
    fs.writeFileSync(cuatro, pngRgba(escudo(14)));
    fs.writeFileSync(png, pngRgba(carita()));
    fs.writeFileSync(logo, pngRgba(letras()));
    if (!(await visible('section[data-paso="1"]'))) await pagina.goBack();
    await pagina.waitForSelector('section[data-paso="1"]:not([hidden])');
    if (!(await visible('#sinModelo'))) await pagina.tap('#otroModelo');
    await revisarHoja(ctx, png);
    await revisarLaminado(ctx);
    await revisarCuatroColores(ctx, cuatro);
    await revisarUnColor(ctx, logo);
    await elegirArchivo('public/ejemplos/cubo-20mm.stl');
}

const medida = pagina => pagina.textContent('#medidaLlavero');
const foto = pagina => pagina.evaluate(() => document.getElementById('vistaLlavero').toDataURL());
const cuadro = pagina => pagina.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));

async function revisarHoja({ page: pagina, ok: revisar, visible, captura }, png) {
    await pagina.setInputFiles('#fotoLlavero', png);
    await pagina.waitForSelector('#hojaLlavero:not([hidden])', { timeout: 20000 });
    await cuadro(pagina);
    revisar(
        'llavero: abre con vista previa y medida',
        /^50,0 × 5\d,\d × 3,6/.test(await medida(pagina)),
        await medida(pagina),
    );
    revisar(
        'llavero: con un dibujo pintado ofrece todos los colores y "sólo lo oscuro"',
        (await visible('[name=partesLlavero][value=colores]')) && (await visible('[name=partesLlavero][value=oscuro]')),
    );
    await captura?.('1-llavero');
    const antes = await foto(pagina);
    const c = await (await pagina.$('#vistaLlavero')).boundingBox();
    await pagina.mouse.move(c.x + c.width / 2, c.y + c.height / 2);
    await pagina.mouse.down();
    await pagina.mouse.move(c.x + c.width / 2 + 60, c.y + c.height / 2, { steps: 4 });
    await pagina.mouse.up();
    await cuadro(pagina);
    revisar(
        'llavero: arrastrar mueve el dibujo y avisa el recorte',
        (await foto(pagina)) !== antes && (await visible('#avisoLlavero')),
    );
    await pagina.tap('#centrarLlavero');
    await cuadro(pagina);
    revisar('llavero: "Centrar" lo deja como al principio', (await foto(pagina)) === antes);
    for (const forma of ['chapita', 'corazon', 'contorno']) {
        await pagina.check(`[name=formaLlavero][value=${forma}]`);
        await cuadro(pagina);
        await captura?.(`1-llavero-${forma}`);
    }
    revisar('llavero: con "contorno" no se mueve el dibujo', !(await visible('#ajusteLlavero')));
    await pagina.fill('#cantidadLlavero', '99');
    await cuadro(pagina);
    const aviso = await pagina.textContent('#avisoLlavero');
    revisar('llavero: avisa cuántos entran', /En tu cama entran \d+/.test(aviso), aviso);
    await pagina.fill('#cantidadLlavero', '2');
}

async function revisarLaminado(ctx) {
    const { page: pagina, ok: revisar, visible } = ctx;
    await pagina.tap('#generarLlavero');
    await esperarModelo(pagina, 'carita-llavero-x2.stl');
    revisar(
        'llavero: con dos colores no se escala',
        !(await visible('#ajustesModelo')),
        await pagina.textContent('#datosModelo'),
    );
    await laminarYVerPausas(ctx, [2.4, 3]);
}

// Lamina el modelo cargado, revisa que haya una pausa apenas arriba de cada altura y vuelve al inicio.
async function laminarYVerPausas({ page: pagina, ok: revisar, esperarResultado }, alturas) {
    await pagina.tap('#siguiente');
    await pagina.tap('#laminar');
    await esperarResultado();
    await pagina.waitForSelector('#controlCapas:not([hidden])', { timeout: 60000 });
    const zs = await pagina.$$eval('#listaPausas small', els => els.map(e => e.textContent));
    const z = zs.map(t => Number(t.replace(/.*Z ([\d,]+).*/, '$1').replace(',', '.')));
    const bien = z.length === alturas.length && alturas.every((h, i) => z[i] > h && z[i] <= h + 0.3);
    revisar(`llavero: pausas solas arriba de ${alturas.join(', ')} mm`, bien, zs.join(' | '));
    await pagina.goBack();
    await pagina.goBack();
    await pagina.waitForSelector('section[data-paso="1"]:not([hidden])');
    await pagina.tap('#otroModelo');
}

async function revisarCuatroColores(ctx, cuatro) {
    const { page: pagina, ok: revisar, captura } = ctx;
    await pagina.setInputFiles('#fotoLlavero', cuatro);
    await pagina.waitForSelector('#hojaLlavero:not([hidden])', { timeout: 20000 });
    await cuadro(pagina);
    const colores = () => pagina.$$eval('#coloresLlavero input', els => els.map(e => e.value));
    const cambios = await pagina.textContent('#cambiosLlavero');
    revisar('llavero de 4 colores: los encuentra todos', (await colores()).length === 5, (await colores()).join(' '));
    revisar('llavero de 4 colores: dice cuántos cambios lleva', cambios.startsWith('4 cambios'), cambios);
    await captura?.('1-llavero-4-colores');
    await pagina.selectOption('#cuantosColores', '2');
    await cuadro(pagina);
    revisar('llavero: se pueden pedir menos colores', (await colores()).length === 3, (await colores()).join(' '));
    await pagina.selectOption('#cuantosColores', '4');
    await cuadro(pagina);
    await pagina.fill('#cantidadLlavero', '1');
    await pagina.tap('#generarLlavero');
    await esperarModelo(pagina, 'escudo-llavero.stl');
    await laminarYVerPausas(ctx, [2.4, 3, 3.6, 4.2]);
}

async function revisarUnColor({ page: pagina, ok: revisar, visible }, logo) {
    await pagina.setInputFiles('#fotoLlavero', logo);
    await pagina.waitForSelector('#hojaLlavero:not([hidden])', { timeout: 20000 });
    revisar('llavero: con un logo liso no pregunta qué va en relieve', !(await visible('#partesLlavero')));
    await pagina.check('[name=formaLlavero][value=chapita]');
    await pagina.uncheck('#variosColores');
    await pagina.fill('#cantidadLlavero', '1');
    await pagina.tap('#generarLlavero');
    await esperarModelo(pagina, 'logo-llavero.stl');
    const datos = await pagina.textContent('#datosModelo');
    revisar(
        'llavero de un color: 50 × 27,5 × 3,2 mm y se puede escalar',
        /^50,\d × 27,\d × 3,2/.test(datos) && (await visible('#ajustesModelo')),
        datos,
    );
}

function esperarModelo(pagina, nombre) {
    return pagina.waitForFunction(
        n => document.getElementById('nombreModelo').textContent === n && document.getElementById('cargando').hidden,
        nombre,
        { timeout: 60000 },
    );
}
