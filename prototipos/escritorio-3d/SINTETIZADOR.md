# Sintetizador del escritorio 3D

Pulsa el teclado 3D o la etiqueta «Sintetizador» para abrir el instrumento a pantalla completa.
Esc o «Escritorio» permite volver sin interrumpir el disco. En el panel Música hay otro acceso.
La vista de dos dimensiones también permite tocar si el dispositivo carece de WebGL.

Todo suena con Web Audio. `voces.js` combina muestras de piano y coros con instrumentos sintetizados y percusión en memoria. `audio.js` organiza la interpretación, los ritmos, la mezcla y los efectos.

## Ritmos y discos

### Original con voz

La opción «Original con voz» usa la mezcla estéreo publicada en `https://danielux.es/assets/music/Borrowed%20Colors.mp3`.
Se pide al pulsar reproducir. El máster entra por un canal de grabación independiente que solo pasa por el volumen general y el analizador.
Su reloj determina la posición y la iluminación del teclado. Los eventos del JSON no disparan instrumentos en este modo.
Los efectos del sinte se aplican a lo tocado en directo. En Mezcla se ajustan por separado la grabación, las teclas y los pads.

El selector de acompañamiento permite alternar entre el original y la versión de sintetizador manteniendo el punto de escucha durante la reproducción.
La edición por pistas y los silencios individuales están disponibles en la versión instrumental.

### Lo-fi (función `lofi`)
- 84 bpm, swing del 18 % en las semicorcheas pares.
- Bucle de 4 compases sobre ii–V–I–vi en Do: Rem9 · Sol13 · Domaj9 · Lam11
  (acordes `[53,57,60,64] [53,57,59,64] [52,55,59,62] [55,59,60,64]`, bajos `38 43 36 45`).
- Bombo en 1, 3+ y (compases pares) 2+; caja en 2 y 4; charles en corcheas.
- Melodía en los compases 2 y 4.

### Borrowed Colors (`discos/borrowed-colors.json`)

El tocadiscos arranca en el modo instrumental con el piano de cola como solista.
El selector de Mezcla permite cambiarlo sin cambiar el sonido de las teclas manuales. En el modo
original las notas sirven para animar el teclado mientras suena la grabación.
El arreglo se escribió por frases a partir de la escucha y del espectro de la
mezcla estéreo `public/assets/music/Borrowed Colors.mp3`. La voz se ha contrastado con el WAV original, una separación vocal de la mezcla y los stems de Suno. Solo se guardan las notas y sus matices.

- La entrada del metal cae a los 2,146 s. Alterna Si3 y Sol#2. A los 5,34 s
  suenan juntos los parciales de 104, 311, 416 y 520 Hz del Sol#2. El Re#4
  aislado entra a los 5,80 s. El filtro se abre con la intensidad.
- En las pausas de los primeros tarareos, las estrofas y el estribillo, los
  efectos del sintetizador prolongan las vocales sin disparar sus ecos como
  sílabas nuevas. En la primera subida las respuestas picadas del coro
  alternan Sol# y La# en su propia pista. A los 248,36 s, una sola nota de
  4,62 s recoge la cola de la vocal y sus ecos en la curva de amplitud.
  El coro sostiene también las dos notas largas sobre los redobles de las
  últimas subidas. La coda emplea un piano eléctrico más suave con caída
  más larga en los graves y un acorde final abierto de cinco notas.
- La estrofa gira sobre Sol#m · Si · Fa# · Do#. En los estribillos se distingue
  la tercera menor de Sol#m y Re#m. Los redobles se detienen antes del ataque
  vocal y el primer bombo del estribillo entra a los 64,574 s.
- La rejilla de 139 compases cubre 268,92 s incluida la coda. La referencia de
  tempo del control es 123,78 bpm. Los intervalos entre golpes cambian siguiendo
  la grabación. El control de tempo escala esos intervalos proporcionalmente.
- Hay 451 notas de melodía, 277 notas de coro, 341 de metal, 111 de piano,
  343 de bajo, 72 entradas de fondo, 308 bombos, 183 palmas, 16 aros, 153
  charles cerrados, 153 abiertos, 153 cierres suaves y 68 golpes de redoble.

#### Regenerar el disco y el MIDI

Desde `prototipos/escritorio-3d/`, con el MP3 original disponible en el repo
y Python con `numpy`, `soundfile` y `mido`, ejecutar `python partitura_borrowed.py`.
El script actualiza `discos/borrowed-colors.json` y `borrowed-colors.mid`.

1. Las anclas del pulso se tomaron del metal, el aro y el bombo en la mezcla.
   Entre anclas se interpola la rejilla de semicorcheas.
2. `fraseo_borrowed.json` contiene la transcripción revisada de melodía y coros.
   Cada fila guarda inicio y fin en centésimas de segundo, nota MIDI y fuerza.
   La quinta columna de los coros contiene una curva de intensidad por nota.
   En la melodía se articulan las sílabas repetidas y los cambios de altura
   definidos, incluidas las apoyaturas. El piano mantiene la afinación de
   cada nota. Los ataques poco sonoros se han estimado de oído y con la rejilla. `voces()` convierte los tiempos a pasos del disco.
3. `mapa`, `acompanamiento` y `percusion` describen la armonía por secciones,
   los patrones, los silencios, la dinámica y los cambios de registro.
4. El MIDI lleva un mapa de tempo y siete pistas musicales, con batería en el
   canal 10, piano en el canal 1 y automatización CC11 en los canales de
   acompañamiento. Las envolventes vocales individuales corresponden al motor
   web. Los programas General MIDI son aproximaciones a los timbres web.
   Para contrastar el resultado, comparar la entrada, las subidas y las
   respuestas del estribillo con un render Web Audio al tempo original.

Los scripts anteriores `transcribe.py` y `compara.py` siguen disponibles para
estudiar pistas separadas de otras canciones. No intervienen en esta versión.

## Formato de un disco (`.json`)

- `titulo`, `autor`, `bpm` y `pasos` identifican la canción y el número total
  de semicorcheas. `tiempos` contiene los segundos del comienzo de cada paso y
  un último valor con el final. Si falta, se usa un tempo uniforme.
- `melodia`, `coros`, `piano`, `arpegio` y `bajo` contienen entradas
  `[paso, nota MIDI, duración, intensidad, desfase]`. En `acordes`, la nota
  se sustituye por una lista de notas MIDI. La duración admite fracciones
  de paso. Intensidad de 0 a 1 y desfase de 0 a menos de 1 paso son opcionales.
  Si una nota cae fuera del teclado visible se ilumina la misma nota de la
  octava visible más cercana. El sonido conserva su registro.
- `envolventesCoros` guarda una curva por nota de coro. Cada par indica posición
  relativa (0–255) e intensidad (0–100).
- `dinamica` contiene las curvas de ganancia de acordes, arpegio, bajo, piano
  y batería. Los pares representan centésimas de segundo de la grabación
  y ganancia lineal. Se midieron los niveles de las pistas y la mezcla en
  ventanas cortas, suavizando el resultado y respetando los cortes. La
  automatización se interpola en la rejilla del disco y tiene su propio
  control de ganancia, independiente del mezclador y la atenuación por bombo.
- `nombres` asocia `[paso, símbolo de acorde]` para la pantalla.
- `bombo`, `caja`, `aro`, `charles`, `abiertos` y `cierres` son listas de pasos. `redoble` contiene
  parejas `[paso, intensidad]` que disparan la caja, en lugar de las palmas.
- `energia` guarda la intensidad RMS relativa por compás. El campo heredado
  `transporte_melodia` vale 0 en esta versión.

## Tocar y editar

- El instrumento abre con 61 teclas MIDI 36–96 (Do2–Do7). El modo de 25 teclas cubre 48–72. El rango se mueve hasta dos octavas hacia arriba o abajo. Las flechas recorren el piano y la tecla Intro sostiene una nota. Se pueden mantener, hacer acordes o deslizar los dedos y el puntero entre notas. Las letras sobre las teclas corresponden al teclado del ordenador. Mayús + 1–8 elige un sonido y los signos menos y más cambian la octava.
- Reproducir y Pausa comparten un botón y la barra espaciadora. Parar o 0 vuelve al inicio. Se puede tocar con la base en pausa.
- Las luces indican melodía en cian, coros en violeta, arpegio en ámbar, bajo en verde, piano en rosa, fondo en azul claro y mano en amarillo. En el piano ampliado una franja permite distinguir las pistas que coinciden en la misma tecla.
- Los números 1–8 corresponden a los pads. El selector Pads asigna percusión, sonidos, patrones de ritmo o silencios de la mezcla. En modo Ritmos los dos últimos pads alternan y detienen el transporte.
- Pulsa la pantalla OLED para pasar a la siguiente sección. Los cuatro botones bajo los pads abren Sonidos, Ritmos, Mezcla y Efectos. Usa Tab y las flechas en pestañas y deslizadores. «Atajos» muestra las combinaciones.
- Arrastra los mandos de volumen, filtro, reverb o eco en vertical o usa la rueda del ratón. La semirrueda mueve las notas tocadas hasta dos semitonos y vuelve al centro al soltarla. En Efectos se puede afinar hasta ±50 cents y transportar hasta ±12 semitonos todos los instrumentos tonales. La octava solo afecta a las teclas manuales.
- Acompañamiento selecciona el disco o el ritmo programado. La barra del disco salta a una posición de la grabación de referencia y arranca desde la semicorchea correspondiente.
- Ritmos incluye House, Lo-fi, Funk, Pop y Bossa, además de un patrón vacío. Elige la pista de percusión y activa pasos del 1 al 16. Cada patrón ocupa un compás en 4/4. Cambiar de patrón sustituye las ediciones. El ritmo se puede personalizar de 45 a 200 bpm y aplicar swing de 0 a 60 %.
- En la versión instrumental, Mezcla ajusta y silencia teclado, melodía, coros, piano, arpegio, fondo, bajo, batería y pads. «Melodía del disco» sustituye el instrumento de la voz de Borrowed Colors a partir de la próxima nota.
- Los valores se mantienen al salir y volver a entrar mientras la página siga abierta.

## Procesamiento

El audio pasa por buses de ganancia independientes. Las pistas melódicas alimentan un paso alto a 190 Hz antes de los envíos a reverb de convolución estéreo, eco filtrado a corchea con puntillo y chorus de retardo modulado. La salida completa pasa por un filtro paso bajo, compresor, volumen general y analizador. La programación de notas se adelanta 120 ms al reloj de audio. Los eventos visuales se invalidan al detener o mover el disco.

## Instrumentos y percusión

`const motor = creaVoces(ac)` crea un banco para un contexto de Web Audio.
Cada llamada a `motor.nota(destino, tipo, midi, t, velocidad, duracion, afinacion, curva, fraccion)`
toca una nota en el canal elegido. El inicio y la duración se expresan en segundos
del contexto. La velocidad va de 0 a 1 y afecta al volumen y al timbre.
Con una duración de `null`, la tecla permanece pulsada hasta llamar a
`voz.soltar(ac.currentTime)` sobre el objeto devuelto. Las notas con duración
fija también se pueden soltar antes. `fraccion` indica la parte de la nota que
ya había transcurrido al buscar o reanudar. Permite continuar una vocal o una
nota de piano sin repetir el ataque.

La señal de `afinacion`, en cents, se suma a la afinación de todos los osciladores
tonales de la voz. Al terminar la nota, la conexión se libera. La percusión conserva
su afinación al mover la rueda.

| Tipo | Nombre en pantalla | Cómo suena |
|---|---|---|
| `cola` | Piano de cola | 30 muestras estéreo de La0 a Do8, afinadas a la tecla más próxima, con filtro de velocidad y síntesis de respaldo. |
| `organo` | Órgano rotatorio | Armónicos de rueda fónica y altavoz rotatorio con movimiento estéreo. |
| `clavinet` | Clavinet | Cuerda pulsada con pastilla, ataque percusivo y resonancia corta. |
| `piano` | Piano de fieltro | Dos cuerdas ligeramente desafinadas, parciales inarmónicos y ruido de martillo. El brillo y la caída dependen del registro. |
| `rhodes` | Piano eléctrico | Modulación de frecuencia con relación 2,003 a 1. La intensidad de pulsación modifica el golpe inicial de la lámina. |
| `lead` | Voz de seda | Dos formas de onda vocales filtradas y soplo. Se mantiene la altura de la nota. |
| `pluck` | Metal suave | Dos sierras a ±3 cents. La velocidad abre el filtro resonante para el crescendo del arpegio inicial de Borrowed Colors. |
| `cuerdas` | Cuerdas | Dos voces estéreo con vibratos independientes y ruido de arco. |
| `pad` | Nube | Fondo estéreo con ataque de hasta 480 ms, modulación lenta y cola de 950 ms. |
| `bajo` | Bajo profundo | Onda de armónicos graves con filtro de ataque breve. |
| `marimba` | Marimba | Barra percutida con modos a 4,01 y 9,86 veces la frecuencia fundamental y golpe de maza. |

La pista de coros usa los bancos **Choir Aahs** y **Voice Oohs** de FluidR3 GM
de Frank Wen, con [muestras de MIDI.js Soundfonts](https://github.com/gleitz/midi-js-soundfonts)
bajo [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Se cargan al
reproducir el disco instrumental. Se combinan dos vocales por nota, con
transposición, fundidos, ajuste estéreo y una envolvente de amplitud propia.
Si no cargan, el motor genera tres voces de apoyo. El efecto de chorus
está inicialmente al 0 % y sigue disponible en Efectos.

El piano de cola usa [Salamander Grand Piano de Alexander Holm](https://github.com/sfzinstruments/SalamanderGrandPiano),
con licencia [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
Las [muestras MP3 de Tone.js](https://tonejs.github.io/audio/salamander/) se solicitan al abrir el instrumento
con este timbre, al seleccionarlo o al tocar la partitura con piano de cola. Se ajustan inicio, duración, afinación, nivel y filtro
en memoria. Si faltan muestras, se usa una vecina a cuatro semitonos como máximo
o se genera el sonido localmente.

`motor.pad(destino, indice, t, velocidad)` sintetiza cada golpe al usarlo por primera
vez y reutiliza su búfer en las siguientes pulsaciones. Los índices empiezan en 0.
Cada golpe, salvo el bombo, varía ligeramente de afinación.

| Tecla | Índice | Sonido |
|---|---|---|
| 1 | 0 | Bombo con caída hasta 51,9 Hz, transitorio de ruido y saturación suave. |
| 2 | 1 | Caja con dos resonancias de parche y ruido filtrado de bordonera. |
| 3 | 2 | Charles cerrado. Apaga el abierto del mismo canal en unos milisegundos. |
| 4 | 3 | Charles abierto con ruido agudo y parciales metálicos. |
| 5 | 4 | Palmas con tres ataques espaciados y una cola de ruido. |
| 6 | 5 | Tom grave a 81 Hz. |
| 7 | 6 | Tom agudo a 124 Hz. |
| 8 | 7 | Gota del verso de Borrowed Colors, con resonancias a 703, 880 y 951 Hz. |
