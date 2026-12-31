# 0009. Llaveros desde una imagen

- **Fecha:** 2026-12-31

## Estado

Implementado, sin publicar. Los números 0004 a 0008 pueden estar usados en ramas abiertas.

## Contexto

El usuario quiere hacer llaveros con modelos ya preparados y sus imágenes, sin pasar por otro programa. Las imágenes son
**logos y dibujos** (no fotos). La impresora tiene un solo extrusor: los colores salen por cambios de filamento a cierta
altura, como en la placa QR, de donde se reutilizan contornos, extrusión, lugares en la cama y pausas.

## Enfoques

1. **Diseñar en píxeles y pasar a contornos** (elegido): base y relieve son máscaras de 0,08 mm por píxel. Recortar el
   dibujo, engrosar trazos y seguir la silueta son operaciones simples, y la vista previa usa el mismo código.
2. Plantillas STL y sumarles el dibujo: necesita unir mallas (frágil y pesado) y no sirve para el contorno.
3. Vectorizar y operar con polígonos: bordes más exactos, pero más código para una diferencia muy chica.

## Decisión

- **Hoja "Llavero"** (`ui/llavero.js`) con cuatro formas (redondo, chapita, corazón, contorno), 4, 5 o 6 cm, uno o
  varios colores y cantidad. El dibujo se arrastra y se agranda, salvo en "contorno", que sigue su silueta.
- **Dibujo y fondo** (`ui/llavero-imagen.js`): manda la transparencia; si no hay, el color del borde de la imagen. Si el
  dibujo tiene partes claras y oscuras se ofrece poner en relieve "sólo lo oscuro".
- **Colores** (`ui/llavero-colores.js`): se agrupan los parecidos (OKLab) en hasta 5, sin contar los píxeles difuminados
  de los bordes. Con un extrusor, varios colores en una misma capa piden cambiar el filamento muchas veces por capa; por
  eso cada color va en **su propio nivel**, del más claro al más oscuro, y hay una sola pausa por color. El nivel k abarca
  los colores k en adelante, así cada uno está apoyado y tapa bien al de abajo. Se pueden pedir menos colores.
- **Base** (`motor/llavero-formas.js`): 2,4 mm con agujero de 4 mm y 2,5 mm de pared. El contorno deja 3 mm alrededor y
  une las partes sueltas con uniones de unos 4 mm o más.
- **Relieve** (`motor/llavero.js`): 0,8 mm con un color y 0,6 mm por nivel con más (dos capas o más, para que no se transparente); a 1 mm del borde; los trazos de menos de 0,6 mm se engrosan 0,2 mm por
  lado. Las pausas van entre niveles, vía `estado.placa`.

## Consecuencias

- El dibujo queda escalonado (hasta 5,4 mm de alto con 5 colores), y cada color suma un cambio de filamento a mano.
- Las copias van en una sola malla, con 3 mm entre llaveros.
- Un fondo con degradé o una foto no se separan bien: se ve en la vista previa y la hoja sugiere la litofanía.
- Falta imprimir uno de verdad para confirmar la resistencia de la oreja y la nitidez del relieve.
