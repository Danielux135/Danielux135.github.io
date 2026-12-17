# Escritorio 3D: prototipo del nuevo hero de danielux.es

Esta carpeta es una demo independiente, fuera de la web de Vite. Es la propuesta de
nueva portada de danielux.es: un escritorio en 3D (Three.js) donde cada objeto abre
una sección. El tocadiscos pone música y el teclado MIDI la toca.

Normas de Daniel: responder en español, mensajes de commit en español y sin firmas
de IA. Antes de cambios grandes, mira los archivos y explica el plan.

## Cómo arrancarla

Necesita un servidor, porque carga `discos/*.json` con `fetch` y desde `file://` falla:

```
python -m http.server 5179 --directory prototipos/escritorio-3d
```

Luego se abre http://127.0.0.1:5179. Three.js, las fuentes y Font Awesome vienen de
CDN, así que hace falta internet. Usa este servidor estático en vez de `npm run dev`:
Vite reescribe el HTML y la demo no está probada con él.

## Archivos

- `index.html` contiene la demo completa (2.544 líneas).
  - El CSS ocupa las líneas 13–104 y la interfaz HTML llega hasta la 155.
  - El primer `<script>` (líneas 156–389) contiene el sintetizador Web Audio y los paneles.
    - `AUDIO` (línea 159) genera los sonidos `nota` (piano lo-fi), `ruido`, `bajo`, `lead`, `pluck`, `pad` y los 8 `PADS`.
    - `programa` toca el lo-fi de 84 bpm. `preparaCancion` y `programaCancion` interpretan un disco JSON. `bucle` programa con 0,12 s de anticipación.
    - Los paneles usan `P`, `abrir`, `cerrar` y `pintaMusica`.
  - El importmap de Three 0.170.0 está en la línea 391. El módulo de escena va de la 392 a la 2542.
    - `fusiona()` (486) combina geometrías estáticas por material en el sistema local de cada objeto. Se ejecuta antes de `registra()`. Excluye de la fusión los nodos animados.
    - `montaHabitacion()` (808) reconstruye la sala al cambiar de distribución. `aplicaLayout()` (2062) coloca los objetos y actualiza sus sombras.
    - `portatil()` (1026) y `movil()` (1154) comparten aluminio y vidrio.
    - `teclado()` (1278) crea 25 teclas MIDI 48–72 y 8 pads. `agrupaControles()` (1213) usa una instancia por control. `prueba()` recupera la tecla o el pad por `instanceId`. `pintaOled()` está en la línea 1389.
    - `tocadiscos()` (1447) separa el plato y el brazo de la base. `etiquetaVinilo()` (1399) actualiza la etiqueta sin regenerar los surcos.
    - `lampara()` (1544) y `arcade()` (1611) conservan sus luces y materiales reactivos.
    - `ajustaResolucion()` (2206) mantiene la densidad del lienzo entre 1 y 2 píxeles por eje por cada píxel CSS. Con densidad inferior a 1,5 emplea MSAA si está disponible. `frame()` (2355) anima la escena.
- `capturas/index.html` permite comparar las vistas con el deslizador o las flechas. Funciona incluso sin servidor.
- `capturas/antes/` y `capturas/despues/` guardan las comparaciones de Playwright en escritorio (1440 × 900), móvil (390 × 844) y primeros planos. `movil.png` muestra el encuadre vertical. `telefono.png` es el primer plano del dispositivo.
- `discos/borrowed-colors.json`: «Borrowed Colors», la canción de Daniel pasada a notas (formato en `SINTETIZADOR.md`).
- `discos/borrowed-colors.jpg`: la portada que sale en la etiqueta del vinilo.
- `borrowed-colors.mid`: la misma canción en MIDI multipista, para un DAW.
- `SINTETIZADOR.md`: catálogo de sonidos, ritmos y discos. **Cada sonido, ritmo o disco nuevo se apunta ahí.**
- `transcribe.py`, `compara.py`: scripts de Python que sacaron el disco a partir de los stems de Suno.

## Cómo se comunican el audio y la escena

`AUDIO` lanza eventos en `window` y la escena 3D los escucha:

- `golpe` con `{notas:[midi...], dur}` enciende teclas; con `{pad:n}` enciende un pad; con `{acorde:'Sol#m'}` el OLED enseña el acorde.
- `musica` con `detail` true o false, al poner o quitar la música.
- `disco` al cambiar de disco: repinta la etiqueta del vinilo y el panel de Música.

API pública: `AUDIO.play()`, `stop()`, `alternar()`, `tocar(m)`, `pad(n)`, `ponDisco('borrowed'|'lofi')`, `cargaCancion(json)`, y `on`, `disco`, `nombreDisco`, `hayCancion`.

## Comprobaciones de la escena

Para medir un fotograma completo en Playwright, desactiva temporalmente `renderer.info.autoReset`, ejecuta `renderer.info.reset()` justo antes de `composer.render()` y lee `renderer.info.render` justo después. El reinicio automático solo deja visible la última pasada. Mide los fps con los tiempos entre fotogramas, una vez terminada la entrada. Anota también `renderer.getPixelRatio()` y distingue los fotogramas que recalculan las sombras.

En las vistas generales de Playwright, carga la página tal cual y espera al menos seis segundos tras la entrada. Comprueba con y sin música que la relación entre `canvas.width` y `canvas.clientWidth` se mantiene. El velo oculta una franja del lienzo una vez terminada la introducción.

En 390 × 844 activa la emulación táctil además de cambiar el tamaño. Prueba las teclas blancas del extremo derecho y las dos filas de pads. Las etiquetas de la funda y la libreta van por debajo de sus objetos en vertical para dejar libre el teclado.

## Hacia dónde va

Daniel quiere que el teclado acabe siendo un sintetizador pequeño pero de verdad:

- elegir el sonido de las teclas;
- transportar (cambiar de tono);
- tempo, ritmos y un secuenciador de pads;
- silenciar capas del disco.

Las ideas están al final de `SINTETIZADOR.md`.

## Cuidado

- Mantén la estética de la web: neón, cristal y reactiva a la música.
- No quites funciones que ya existen.
- Todo el sonido se genera en Web Audio. No añadas archivos de audio sin preguntar.
- Comprueba en el navegador que no hay errores en consola, que el disco carga (`AUDIO.hayCancion === true`) y que las teclas se iluminan al poner música.
- La versión original vive como artifact privado en claude.ai. Esta copia local es la que se edita a partir de ahora.
