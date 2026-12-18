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
- `voces.js` ofrece once timbres y ocho pads. El piano de cola carga muestras al usarse, con síntesis de respaldo. `audio.js` contiene AUDIO, el planificador, los buses de mezcla, la afinación, los ritmos y los efectos.
- `sinte.js` y `sinte.css` gestionan el diálogo completo, controles, puntero, atajos y accesibilidad. `SINTE.coloca()` proyecta las zonas interactivas sobre los objetos del teclado.
- `capturas/index.html` permite comparar las vistas con el deslizador o las flechas. Funciona incluso sin servidor.
- `capturas/antes/` y `capturas/despues/` guardan las comparaciones de Playwright en escritorio (1440 × 900), móvil (390 × 844) y primeros planos. `movil.png` muestra el encuadre vertical. `telefono.png` es el primer plano del dispositivo.
- `discos/passion.json` y `discos/bloody-tears.json` contienen los dos arreglos para piano. La etiqueta y la funda se dibujan en `portadaPassion()` y `portadaBloodyTears()`.
- `SINTETIZADOR.md`: catálogo de sonidos, ritmos y discos. **Cada sonido, ritmo o disco nuevo se apunta ahí.**
- `partituras.py` regenera cada partitura desde el MIDI de Andy Nguyen o de Sebastien Skaf. Consulta `SINTETIZADOR.md`.
- `transcribe.py` y `compara.py` son herramientas independientes para analizar stems. Su formato de salida es anterior al reproductor de piano.

## Cómo se comunican el audio y la escena

`AUDIO` lanza eventos en `window` y la escena 3D los escucha:

- `golpe` con `{notas:[midi...], dur, pista, velocidad}` enciende teclas y con `{pad:n}` enciende un pad.
- `musica` con `detail` true o false, al poner o quitar la música.
- `catalogo` cuando termina de cargar cada partitura, incluso si se está escuchando otra.
- `disco` al cambiar de disco, repinta la etiqueta del vinilo y el panel de Música.

API pública: `AUDIO.play()`, `pausar()`, `stop()`, `alternar()`, `tocar(m)`, `pad(n)`, `ponDisco('passion'|'bloody-tears'|'lofi'|'ritmo')`, `buscar(segundo)`, `cargaCancion(json)`, y `on`, `disco`, `nombreDisco`, `hayCancion`.

El tocadiscos arranca en `passion` con piano de cola o en `bloody-tears` con `?disco=bloody-tears`. En Notas, comprueba los matices de ambos discos al 0, 70 y 100 % y el cambio de canción mientras suena. Con Passion reanuda cerca del final. Comprueba los dos colores de las manos, el silencio independiente de cada una y la reanudación hacia 235 s sobre las notas largas. Pasados 241 s vuelve a empezar.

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
- Los instrumentos usan Web Audio. El piano de cola carga Salamander desde Tone.js. Los créditos de las muestras y de la transcripción del disco para uso no comercial están en Atajos. No añadas archivos de audio sin preguntar.
- Comprueba en el navegador que no hay errores en consola, que el disco carga (`AUDIO.hayCancion === true`) y que las teclas se iluminan al poner música.
- La versión original vive como artifact privado en claude.ai. Esta copia local es la que se edita a partir de ahora.
