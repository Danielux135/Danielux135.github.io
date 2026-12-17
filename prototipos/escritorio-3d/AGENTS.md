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

- `index.html`: toda la demo en un archivo (~1.560 líneas):
  - Líneas 12–154: CSS.
  - Líneas 155–388: primer `<script>`.
    - `AUDIO` (línea 158): sintetizador Web Audio sin samples.
      - Sonidos: `nota` (piano lo-fi), `ruido`, `bajo`, `lead`, `pluck`, `pad` y los 8 `PADS`.
      - Secuenciadores: `programa` toca el lo-fi de 84 bpm; `preparaCancion` y `programaCancion` tocan un disco JSON.
      - `bucle` es el planificador, con 0,12 s de anticipación.
    - Paneles de texto `P`, `abrir`, `cerrar`, `pintaMusica`.
  - Línea 390: importmap de Three 0.170.
  - Líneas 391–1558: `<script type="module">` con la escena.
    - `teclado()` (814): 25 teclas, MIDI 48–72, y 8 pads.
    - `pintaOled` (851).
    - `tocadiscos()` (875), con la etiqueta del vinilo en `etiquetaVinilo`.
    - `arcade()` (939).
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
