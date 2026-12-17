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

- `index.html` contiene la interfaz de la portada, los paneles, el importmap de Three 0.170.0 y el módulo 3D. Busca las funciones por nombre.
  - `fusiona()` combina mallas estáticas. Excluye las piezas móviles, incluidas las marcas de los mandos y la rueda de tono.
  - `montaHabitacion()` reconstruye la sala. `aplicaLayout()` coloca los objetos y sus sombras.
  - `portatil()`, `movil()`, `teclado()`, `tocadiscos()`, `lampara()` y `arcade()` crean los modelos. `agrupaControles()` instancia las teclas y pads. `prueba()` recupera el control por `instanceId`.
  - `pintaOled()` muestra la sección del sinte o el disco. `etiquetaVinilo()` pinta la etiqueta.
  - `calculaRegion()` encuadra el teclado en la zona libre del diálogo. `ajustaResolucion()` mantiene la densidad del lienzo entre 1 y 2 píxeles por eje por cada píxel CSS. Con densidad inferior a 1,5 emplea MSAA si está disponible.
- `voces.js` ofrece once timbres y ocho pads. El piano de cola y los coros del disco cargan muestras al usarse, con síntesis de respaldo. `audio.js` contiene AUDIO, el planificador, los buses de mezcla, la afinación, los ritmos y los efectos.
- `sinte.js` y `sinte.css` gestionan el diálogo completo, controles, puntero, atajos y accesibilidad. `SINTE.coloca()` proyecta las zonas interactivas sobre los objetos del teclado.
- `capturas/index.html` permite comparar las vistas con el deslizador o las flechas. Funciona incluso sin servidor.
- `capturas/antes/` y `capturas/despues/` guardan las comparaciones de Playwright en escritorio (1440 × 900), móvil (390 × 844) y primeros planos. `movil.png` muestra el encuadre vertical. `telefono.png` es el primer plano del dispositivo.
- `discos/borrowed-colors.json`: «Borrowed Colors», la canción de Daniel pasada a notas (formato en `SINTETIZADOR.md`).
- `discos/borrowed-colors.jpg`: la portada que sale en la etiqueta del vinilo.
- `borrowed-colors.mid`: la misma canción en MIDI multipista, para un DAW.
- `SINTETIZADOR.md`: catálogo de sonidos, ritmos y discos. **Cada sonido, ritmo o disco nuevo se apunta ahí.**
- `partitura_borrowed.py` regenera el disco y el MIDI desde `fraseo_borrowed.json` y la mezcla original. Consulta `SINTETIZADOR.md`.
- `transcribe.py`, `compara.py`: scripts de Python que sacaron el disco a partir de los stems de Suno.

## Cómo se comunican el audio y la escena

`AUDIO` lanza eventos en `window` y la escena 3D los escucha:

- `golpe` con `{notas:[midi...], dur, pista}` enciende teclas; con `{pad:n}` enciende un pad; con `{acorde:'Sol#m'}` el OLED enseña el acorde.
- `musica` con `detail` true o false, al poner o quitar la música.
- `disco` al cambiar de disco: repinta la etiqueta del vinilo y el panel de Música.

API pública: `AUDIO.play()`, `pausar()`, `stop()`, `alternar()`, `tocar(m)`, `pad(n)`, `ponDisco('original'|'borrowed'|'lofi'|'ritmo')`, `buscar(segundo)`, `cargaCancion(json)`, y `on`, `disco`, `nombreDisco`, `hayCancion`.

El tocadiscos arranca en `borrowed` con piano de cola. A los 56,78 s entra el coro alternado. Al reanudar hacia 250 s se debe conservar la cola del coro. La versión `original` usa el MP3 ya publicado en la web y el reloj del reproductor para las luces. Al comparar ambas, comprueba que la primera pausa al entrar en la segunda y que la posición se conserva.

## Comprobaciones de la escena

Para medir un fotograma completo en Playwright, desactiva temporalmente `renderer.info.autoReset`, ejecuta `renderer.info.reset()` justo antes de `composer.render()` y lee `renderer.info.render` justo después. El reinicio automático solo deja visible la última pasada. Mide los fps con los tiempos entre fotogramas, una vez terminada la entrada. Anota también `renderer.getPixelRatio()` y distingue los fotogramas que recalculan las sombras.

En las vistas generales de Playwright, carga la página tal cual y espera al menos seis segundos tras la entrada. Comprueba con y sin música que la relación entre `canvas.width` y `canvas.clientWidth` se mantiene. El velo oculta una franja del lienzo una vez terminada la introducción.

En 390 × 844 activa la emulación táctil además de cambiar el tamaño. Prueba las teclas blancas del extremo derecho y las dos filas de pads. Las etiquetas de la funda y la libreta van por debajo de sus objetos en vertical para dejar libre el teclado.

## Pruebas del instrumento

Abre la etiqueta Sintetizador y prueba las cuatro pestañas, los modos de 25 y 61 teclas, los dos cambios de octava, la pausa con Espacio, la parada con 0, las teclas sostenidas, los pads, las cuatro ruedas, el retorno a cero del pitch bend y la barra de posición del disco. Verifica en horizontal y vertical que el puntero coincide con el modelo. Esc debe cerrar el diálogo, restaurar la cámara y conservar la reproducción.

La copia para publicar en `public/escritorio/` incluye el HTML con noindex, los tres JS, sinte.css, fosky.png, el JSON y el JPG del disco. Conserva la ruta fuera de navegación y sitemap.

## Cuidado

- Mantén la estética de la web: neón, cristal y reactiva a la música.
- No quites funciones que ya existen.
- Los instrumentos usan Web Audio. El piano de cola carga Salamander desde Tone.js y los coros usan FluidR3 GM desde MIDI.js Soundfonts. Ambos tienen créditos CC BY 3.0 en Atajos. La versión original de Borrowed Colors se conecta al mismo analizador mediante un elemento de audio. No añadas archivos de audio sin preguntar.
- Comprueba en el navegador que no hay errores en consola, que el disco carga (`AUDIO.hayCancion === true`) y que las teclas se iluminan al poner música.
- La versión original vive como artifact privado en claude.ai. Esta copia local es la que se edita a partir de ahora.
