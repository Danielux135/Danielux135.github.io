# Sintetizador del escritorio 3D

Aquí se guardan los sonidos, ritmos y discos que va teniendo el teclado MIDI del
prototipo «Escritorio de Daniel» (artifact privado en claude.ai:
https://claude.ai/artifact/6RWCiTDtGjFwSvkjmXrPdn). El objetivo es que acabe
siendo un sintetizador de verdad: elegir sonido, poner ritmos, cambiar de tono, etc.
La copia local de la demo es el `index.html` de esta carpeta (ver `AGENTS.md`).

Todo suena con Web Audio. `voces.js` sintetiza los instrumentos y la percusión
en memoria. `audio.js` organiza la interpretación, los ritmos, la mezcla y los efectos.

## Ritmos y discos

### Lo-fi (en el código, `programa`)
- 84 bpm, swing del 18 % en las semicorcheas pares.
- Bucle de 4 compases sobre ii–V–I–vi en Do: Rem9 · Sol13 · Domaj9 · Lam11
  (acordes `[53,57,60,64] [53,57,59,64] [52,55,59,62] [55,59,60,64]`, bajos `38 43 36 45`).
- Bombo en 1, 3+ y (compases pares) 2+; caja en 2 y 4; charles en corcheas.
- Melodía en los compases 2 y 4.

### Borrowed Colors (`discos/borrowed-colors.json`)
- 123,8 bpm (la rejilla sigue al tempo real de la canción, que se mueve un poco).
  Suno dice 122 en la descripción, pero el bombo marca 123,8 de media.
- Sol# menor. Bucle principal: Sol#m · Si · Fa# · Do#; en los estribillos salen
  Sol#maj7 · Re#maj7 · Do#maj7 · Simaj7 · Fa#maj7.
- 140 compases (2.240 semicorcheas). Capas: melodía 692 notas, piano 804,
  arpegio 1.718, bajo 774, 74 acordes, bombo 340, palmas 199, charles 554.
- Batería de deep house: bombo a negras, palmas en 2 y 4, charles a contratiempo.
- `borrowed-colors.mid`: lo mismo en MIDI multipista (melodía, piano, arpegio,
  acordes, bajo y batería en el canal 10), a tempo fijo 123,78.

## Formato de un disco (`.json`)

Las posiciones van en semicorcheas (pasos de 1/16) desde el principio.

```
{
  "titulo": "Borrowed Colors", "autor": "Danielux", "bpm": 123.78, "pasos": 2240,
  "melodia": [[paso, nota_midi, duracion_en_pasos], ...],   // dentro del teclado (52-72)
  "piano":   [[paso, nota_midi, duracion, intensidad_0_a_1], ...],  // 48-72, hasta 4 a la vez
  "arpegio": [[paso, nota_midi, duracion], ...],            // 55-79, hasta 2 a la vez
  "acordes": [[paso, [notas_midi], duracion], ...],
  "nombres": [[paso, "Fa#maj7"], ...],                      // para el OLED
  "bajo":    [[paso, nota_midi, duracion], ...],
  "bombo": [pasos], "caja": [pasos], "charles": [pasos],
  "energia": [0..1 por compás],
  "transporte_melodia": 0                                    // octavas movidas para que quepa
}
```

## Cómo se sacó (para repetirlo con otra canción)

1. Stems de Suno: «Obtener stems» → separación automática → descargar en WAV con
   «Seguir cambios de tempo» (así cuadran con el mp3). Gasta una descarga del plan.
2. `python transcribe.py cancion.mp3 carpeta_stems salida "Título"`
   (necesita `librosa`, `mido`, `basic-pitch` con su modelo ONNX y, para la
   comparación, `demucs`). También vale con stems de Demucs (`vocals/drums/bass/other.wav`).
   - Pulso: seguimiento de golpes sobre batería + bajo, y la semicorchea se saca
     partiendo cada pulso en 4 (si no, la rejilla se descuadra con el tempo de Suno).
   - Melodía, bajo, piano y arpegio: Basic Pitch (Spotify) sobre cada stem.
   - Acordes: croma por pulso + Viterbi (cambiar de acorde penaliza).
   - Batería: picos por bandas; la palma necesita ganarle al clic del bombo.
3. `compara.py` compara los stems de Suno con los de Demucs.

### Suno o Demucs (comparado el 16/12/2026)
- Suma de stems contra la canción: Suno +9,7 dB, Demucs −3 dB (en parte por
  desfase del mp3 al leerlo).
- Batería igual de limpia en los dos (parte armónica 1 % frente a 1,4 %).
- Voz: 95,5 % de notas en la escala con Suno, 93,7 % con Demucs; además Suno
  separa voz principal y coros.
- Lo que más aporta Suno: pistas separadas de teclado, sinte, cuerdas y percusión.

## Ideas para el sintetizador

- Selector de sonido para las teclas: piano lo-fi, lead, pluck, pad, bajo.
- Transportar (cambiar de tono) con dos botones: todo lo que suena sube o baja.
- Tempo con una de las ruedas del teclado.
- Silenciar capas del disco (melodía, piano, arpegio, batería) desde los pads.
- Secuenciador de pads: 16 pasos por pad, editable.
- Grabar lo que se toca encima del disco.

## Instrumentos y percusión

`const motor = creaVoces(ac)` crea un banco para un contexto de Web Audio.
Cada llamada a `motor.nota(destino, tipo, midi, t, velocidad, duracion, afinacion, anterior)`
toca una nota en el canal elegido. El inicio y la duración se expresan en segundos
del contexto. La velocidad va de 0 a 1 y afecta al volumen y al timbre.
Con una duración de `null`, la tecla permanece pulsada hasta llamar a
`voz.soltar(ac.currentTime)` sobre el objeto devuelto. Las notas con duración
fija también se pueden soltar antes.

La señal de `afinacion`, en cents, se suma a la afinación de todos los osciladores
tonales de la voz. Al terminar la nota, la conexión se libera. La percusión conserva
su afinación al mover la rueda.

| Tipo | Nombre en pantalla | Cómo suena |
|---|---|---|
| `piano` | Piano de fieltro | Dos cuerdas ligeramente desafinadas, parciales inarmónicos y ruido de martillo. El brillo y la caída dependen del registro. |
| `rhodes` | Piano eléctrico | Modulación de frecuencia con relación 2,003 a 1. La intensidad de pulsación modifica el golpe inicial de la lámina. |
| `lead` | Voz de seda | Melodía instrumental con soplo, tres formantes y vibrato progresivo. Si recibe la nota MIDI `anterior` a una octava o menos, enlaza ambas alturas en 35–54 ms. |
| `pluck` | Metal suave | Dos sierras a ±3 cents. La velocidad abre el filtro resonante para el crescendo del arpegio inicial de Borrowed Colors. |
| `cuerdas` | Cuerdas | Dos voces estéreo con vibratos independientes y ruido de arco. |
| `pad` | Nube | Fondo estéreo con ataque de hasta 480 ms, modulación lenta y cola de 950 ms. |
| `bajo` | Bajo profundo | Onda de armónicos graves con filtro de ataque breve. |
| `marimba` | Marimba | Barra percutida con modos a 4,01 y 9,86 veces la frecuencia fundamental y golpe de maza. |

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
