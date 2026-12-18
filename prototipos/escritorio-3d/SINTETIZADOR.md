# Sintetizador del escritorio 3D

Pulsa el teclado 3D o la etiqueta «Sintetizador» para abrir el instrumento a pantalla completa.
Esc o «Escritorio» permite volver sin interrumpir el disco. En el panel Música hay otro acceso.
La vista de dos dimensiones también permite tocar si el dispositivo carece de WebGL.

Todo suena con Web Audio. `voces.js` combina muestras de piano con instrumentos sintetizados y percusión en memoria. `audio.js` organiza la interpretación, los ritmos, la mezcla y los efectos.

## Ritmos y discos

### Passion · Kingdom Hearts II

El tocadiscos abre con «Passion» de Hikaru Utada. La [transcripción de piano de Andy Nguyen](https://ichigos.com/sheets/165) es la primera de las dos versiones idénticas para piano. Ichigo’s indica [uso exclusivamente no comercial](https://ichigos.com/legal) para sus transcripciones. Esta indicación se refiere a la transcripción. No acredita una licencia independiente sobre la composición.

El piano de cola toca ambas manos en tiempo real. La derecha tiene luz cian y la izquierda rosa. En Mezcla se puede silenciar cada mano y controlar su nivel. «Sonido del disco» cambia el instrumento de las dos manos a partir de la próxima pulsación. El sonido de tus teclas se controla aparte en Sonidos.

- Los 2.089 ataques escritos se reducen a 2.072 pulsaciones de piano. Si una tecla aparece a la vez en ambas manos se conserva el ataque más fuerte y la duración más larga.
- La introducción se toca suave. Se ha reducido el salto de intensidad de los 30 s y ajustado la dinámica del acompañamiento y de la despedida.
- El pedal se renueva en cada marca, incluso si el MIDI repite el mensaje de pedal bajado. La resonancia añadida termina antes de volver a pulsar la misma tecla. El tiempo de la luz corresponde al dedo.
- Los acordes desplegados a los 175 s conservan los pequeños desfases entre ataques. El último sol♯5 se mantiene hasta los 240,15 s con el re♯4 y el sol♯4 de la izquierda. Se deja un segundo para apagar las cuerdas antes de repetir.

### Bloody Tears · Castlevania II

La pieza de Kenichi Matsubara se toca a partir del [arreglo para piano de Sebastien Skaf](https://ichigos.com/sheets/c#s3040), con las mismas condiciones de uso no comercial de Ichigo’s. El enlace `?disco=bloody-tears` selecciona este disco desde el principio. El botón contiguo a Reproducir permite pasar de una pieza a otra. También se puede elegir en Música o en el selector del sinte.

- La partitura empieza a 226 bpm, baja en las cadencias y se frena hasta 137,5 bpm al final. El bucle dura aproximadamente 94 segundos con la resonancia del último acorde.
- El MIDI viene en una sola pista. El conversor distingue las dos manos según los pentagramas, incluidos los cruces de registro.
- En el compás impreso 62 se recuperan ocho ataques de la derecha del compás idéntico 26. Se unen las ligaduras de mi y si de los compases impresos 32 y 60 y se anticipan las dos apoyaturas. El resultado tiene 1.022 pulsaciones.
- Se conserva el pedal al soltar los dedos y el contraste entre el arranque en mezzo piano, la parte central en forte y el final más suave.

### Dinámica y vista Notas

Al abrir el sinte con un disco en marcha aparece Notas. También se puede abrir desde la pestaña, con el ratón o con las flechas. Las barras descienden hasta un teclado de do1 a do7 y duran lo que el dedo permanece sobre la tecla. El color identifica la mano y el brillo expresa la fuerza. Al lado del nombre de la nota aparece la velocidad MIDI.

El control Dinámica modifica la fuerza de las pulsaciones del disco, el brillo del timbre y la iluminación. Al 0 % la velocidad es 64 para todas las teclas. Al 70 % coincide con el arreglo. Al 100 % se amplía la diferencia entre notas suaves y acentuadas. Los controles de volumen y las notas manuales siguen siendo independientes.

### Regenerar las dos partituras

Descarga los MIDI de piano originales de las fichas enlazadas. Con Python y `mido` instalado, ejecuta `python partituras.py ruta/Passion.mid ruta/BloodyTears.mid` en la carpeta del prototipo. También se puede pasar un archivo individual. El script identifica las fuentes por SHA-256, conserva el mapa de tempo y escribe los JSON en `discos/`.

#### Datos

`tiempos` contiene las marcas de semicorchea en milisegundos, incluido el límite final. `bpm` es el tempo de referencia (120 o 226). Cada fila de `notas` contiene `[inicio_ms, nota_MIDI, duración_con_pedal_ms, velocidad_MIDI, mano, duración_dedo_ms]`. La mano 0 es la derecha y la 1 la izquierda. El reproductor agrupa las notas por paso sin redondear el inicio a la rejilla.

### Lo-fi (función `lofi`)
- 84 bpm, swing del 18 % en las semicorcheas pares.
- Bucle de 4 compases sobre ii–V–I–vi en Do: Rem9 · Sol13 · Domaj9 · Lam11
  (acordes `[53,57,60,64] [53,57,59,64] [52,55,59,62] [55,59,60,64]`, bajos `38 43 36 45`).
- Bombo en 1, 3+ y (compases pares) 2+; caja en 2 y 4; charles en corcheas.
- Melodía en los compases 2 y 4.

## Tocar y editar

- El instrumento abre con 61 teclas MIDI 36–96 (Do2–Do7). El modo de 25 teclas cubre 48–72. El rango se mueve hasta dos octavas hacia arriba o abajo. Las flechas recorren el piano y la tecla Intro sostiene una nota. Se pueden mantener, hacer acordes o deslizar los dedos y el puntero entre notas. Las letras sobre las teclas corresponden al teclado del ordenador. Mayús + 1–8 elige un sonido y los signos menos y más cambian la octava.
- Reproducir y Pausa comparten un botón y la barra espaciadora. Parar o 0 vuelve al inicio. Se puede tocar con la base en pausa.
- Amarillo identifica las notas que tocas. En Lo-fi la melodía se indica en cian, el piano en rosa y el bajo en verde. En el piano ampliado una franja permite distinguir las pistas que coinciden en la misma tecla.
- Los números 1–8 corresponden a los pads. El selector Pads asigna percusión, sonidos, patrones de ritmo o silencios de la mezcla. En modo Ritmos los dos últimos pads alternan y detienen el transporte.
- Pulsa la pantalla OLED para pasar a la siguiente sección. Los cuatro botones bajo los pads abren Sonidos, Ritmos, Mezcla y Efectos. Usa Tab y las flechas en pestañas y deslizadores. «Atajos» muestra las combinaciones.
- Arrastra los mandos de volumen, filtro, reverb o eco en vertical o usa la rueda del ratón. La semirrueda mueve las notas tocadas hasta dos semitonos y vuelve al centro al soltarla. En Efectos se puede afinar hasta ±50 cents y transportar hasta ±12 semitonos todos los instrumentos tonales. La octava solo afecta a las teclas manuales.
- Acompañamiento selecciona el disco o el ritmo programado. La barra del disco salta al instante elegido y recupera las cuerdas que estaban resonando.
- Ritmos incluye House, Lo-fi, Funk, Pop y Bossa, además de un patrón vacío. Elige la pista de percusión y activa pasos del 1 al 16. Cada patrón ocupa un compás en 4/4. Cambiar de patrón sustituye las ediciones. El ritmo se puede personalizar de 45 a 260 bpm y aplicar swing de 0 a 60 %.
- Mezcla muestra los canales de cada acompañamiento, las teclas manuales y los pads.
- Los valores se mantienen al salir y volver a entrar mientras la página siga abierta.

## Procesamiento

El audio pasa por buses de ganancia independientes. Las pistas melódicas alimentan un paso alto a 190 Hz antes de los envíos a reverb de convolución estéreo, eco filtrado a corchea con puntillo y chorus de retardo modulado. La salida completa pasa por un filtro paso bajo, compresor, volumen general y analizador. La programación de notas se adelanta 120 ms al reloj de audio. Los eventos visuales se invalidan al detener o mover el disco.

## Instrumentos y percusión

`const motor = creaVoces(ac)` crea un banco para un contexto de Web Audio.
Cada llamada a `motor.nota(destino, tipo, midi, t, velocidad, duracion, afinacion, fraccion)`
toca una nota en el canal elegido. El inicio y la duración se expresan en segundos
del contexto. La velocidad va de 0 a 1 y afecta al volumen y al timbre.
Con una duración de `null`, la tecla permanece pulsada hasta llamar a
`voz.soltar(ac.currentTime)` sobre el objeto devuelto. Las notas con duración
fija también se pueden soltar antes. `fraccion` indica la parte de la nota que
ya había transcurrido al buscar o reanudar. Permite continuar una nota de piano sin repetir el ataque.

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
| `pluck` | Metal suave | Dos sierras a ±3 cents. La velocidad abre el filtro resonante y aumenta el brillo del ataque. |
| `cuerdas` | Cuerdas | Dos voces estéreo con vibratos independientes y ruido de arco. |
| `pad` | Nube | Fondo estéreo con ataque de hasta 480 ms, modulación lenta y cola de 950 ms. |
| `bajo` | Bajo profundo | Onda de armónicos graves con filtro de ataque breve. |
| `marimba` | Marimba | Barra percutida con modos a 4,01 y 9,86 veces la frecuencia fundamental y golpe de maza. |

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
| 8 | 7 | Gota de agua, con resonancias a 703, 880 y 951 Hz. |
