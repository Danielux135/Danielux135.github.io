# Sintetizador del escritorio 3D

Aquí se guardan los sonidos, ritmos y discos que va teniendo el teclado MIDI del
prototipo «Escritorio de Daniel» (artifact privado en claude.ai:
https://claude.ai/artifact/6RWCiTDtGjFwSvkjmXrPdn). El objetivo es que acabe
siendo un sintetizador de verdad: elegir sonido, poner ritmos, cambiar de tono, etc.
La copia local de la demo es el `index.html` de esta carpeta (ver `AGENTS.md`).

Todo suena con Web Audio, sin archivos de audio: cada sonido es una función que
crea osciladores, ruido y filtros. Todo vive dentro de `AUDIO` en `index.html`.

## Sonidos

| Nombre | Función | Cómo está hecho | Dónde se usa |
|---|---|---|---|
| Piano lo-fi | `nota(m, t, vel, dur)` | seno + triángulo desafinado 7 cents + armónico x4 con caída corta; paso bajo que se cierra | Teclas tocadas a mano, acordes del lo-fi, piano de Borrowed Colors |
| Lead «Borrowed» (nuevo) | `lead(m, t, dur, vel)` | sierra (−6 cents) + cuadrada al 45 % (+6 cents); paso bajo con Q 3 que da un golpe de brillo a los 25 ms y se cierra; vibrato de 5,5 Hz y 16 cents que entra a los 0,3 s, solo en notas largas | Melodía (voz) de Borrowed Colors |
| Pluck (nuevo) | `pluck(m, t, vel)` | cuadrada + triángulo una octava arriba; paso bajo con Q 6 que cae de f×9 a f×1,4 en 160 ms; dura 0,22 s | Arpegio del sinte de Borrowed Colors |
| Pad (nuevo) | `pad(m, t, dur, vel)` | dos sierras a ±9 cents, paso bajo fijo (f×3, máx. 1,8 kHz), ataque lento de hasta 0,35 s | Acordes de fondo de Borrowed Colors |
| Bajo | `bajo(m, t, dur)` | triángulo con paso bajo a 520 Hz | Bajo de los dos discos (las notas se doblan a 28–47) |
| Siseo de vinilo | `ponSiseo(on)` | ruido en bucle, paso banda a 3,2 kHz, muy bajo | Solo en el disco lo-fi |

### Pads (teclas 1 a 8 del ordenador)

| Pad | Sonido |
|---|---|
| 1 | Bombo: seno que cae de 150 a 45 Hz |
| 2 | Caja: ruido con paso alto a 1,4 kHz + cuerpo triangular |
| 3 | Charles cerrado: ruido corto con paso alto a 7,5 kHz |
| 4 | Charles abierto: ruido largo con paso alto a 6,5 kHz |
| 5 | Palmas: tres ráfagas de ruido en paso banda a 1,3 kHz (la palma de Borrowed Colors) |
| 6 | Tom grave: seno de 120 a 72 Hz |
| 7 | Tom agudo: seno de 190 a 120 Hz |
| 8 | Cencerro / clic: cuadrada a 880 Hz + ruido |

Charles de Borrowed Colors: ruido de 90 ms con paso alto a 7,5 kHz, a contratiempo.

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
