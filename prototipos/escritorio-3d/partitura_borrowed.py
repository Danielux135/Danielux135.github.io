"""Arreglo instrumental de Borrowed Colors a partir de la mezcla estéreo de Danielux.

Desde esta carpeta, python partitura_borrowed.py (requiere numpy, soundfile y mido).
Escucha y transcripción por secciones, sin separadores de pistas. Los compases
se numeran desde 0. Cada frase contiene el paso de inicio, la nota MIDI y la
duración en semicorcheas. La mezcla original aporta matices y microtiempo,
pero ningún fragmento de audio se copia al disco.
"""
import json
from pathlib import Path

import mido
import numpy as np
import soundfile as sf


RAIZ = Path(__file__).resolve().parent
MP3 = RAIZ.parents[1] / 'public/assets/music/Borrowed Colors.mp3'
N = 139 * 16
BPM = 123.78

# Anclas (negra, segundo) tomadas sobre los ataques de la mezcla. La entrada
# del metal, el aro y después el bombo dan referencias mejores que la voz.
# El último compás deja respirar el acorde final antes de repetir.
ANCLAS = [
    (0, 0), (4, 2.146), (12, 6.044), (24, 11.91), (37, 18.237),
    (65, 31.89), (97, 47.509), (129, 63.11), (132, 64.574),
    (160, 78.20), (192, 93.755), (224, 109.301), (256, 124.80),
    (288, 140.27), (308, 149.935), (332, 161.50), (360, 174.99),
    (392, 190.39), (412, 199.98), (440, 213.38), (448, 217.19),
    (480, 232.78), (504, 244.30), (512, 248.15), (528, 255.88),
    (536, 259.78), (544, 263.62), (556, 268.92)
]
T = np.interp(np.arange(N + 1) / 4, *zip(*ANCLAS))


def evento(inicio, nota, dur, vel):
    paso = int(inicio)
    return [paso, nota, round(dur, 3), round(vel, 3), round(inicio - paso, 3)]


def voz(centro, sr):
    """Frases cantadas. Solo se reatacan sílabas, no ecos ni vibrato."""
    guia = []

    def frase(compas, texto, fuerza=.84):
        for token in texto.split():
            paso, nota, largo = map(float, token.split('/'))
            guia.append((16 * compas + paso, int(nota), largo, fuerza))

    # Tarareos, primera estrofa y aparición del aro.
    # Tras 10,2 y 14,1 s la voz se difumina en estéreo. La respuesta
    # que sigue viene del metal, no de otra sílaba de la cantante.
    frase(4, '8/61/1 9/63/4.7 14/61/3.2', .57)
    frase(6, '8/56/1 9/58/5.5 15/56/2.1', .56)
    frase(8, '4/56/1.9 6/58/1.6 8/56/1.5 10/58/1.9 12/56/1.9 14/54/1.7 16/56/3.6')
    frase(10, '4/56/1.7 6/58/1.5 8/56/1.6 10/58/1.8 12/56/1.7 14/54/1.9 16/56/3.5')
    frase(12, '4/54/1.6 6/54/1.15 8/54/1.8 10/56/1.9 12/58/1.8 14/59/1.7 16/58/2.5')
    frase(14, '4/54/1.1 6/54/1.3 8/54/1.7 10/56/1.7 12/58/2.2 16/56/1.6')
    frase(16, '4/56/1.3 6/56/1.4 8/56/1.5 12/56/1.8 14/54/1.9 16/56/3.5')
    frase(18, '2/54/1.7 4/56/1.6 6/58/1.9 8/61/1.7 10/58/1.7 12/56/1.9 14/54/1.7 16/56/6')
    frase(20, '2/54/1.6 4/54/1.7 6/54/3.7 10/56/1.7 12/58/2 16/58/4.5')
    frase(22, '4/54/1.8 6/54/1.6 8/54/1.8 10/56/1.8 12/58/3.8 16/56/7.5')

    # Subida. Al final se repite el acento agudo cada negra. Los máximos de
    # 932 Hz aparecen a 57,70, 58,18, 58,66… y decaen sobre el Sol# de fondo.
    frase(24, '10/66/1.7 12/68/1.7 14/68/3.6 18/66/1.7 20/63/2.8 24/66/1.9 26/68/1.7 28/66/1.6 30/68/1.5 32/63/1.8')
    frase(26, '10/66/1.8 12/68/1.7 14/68/3.7 18/66/1.9 20/63/1.7 22/63/2 24/68/1.8 26/63/3.6')
    frase(28, '0/66/1.6 2/68/9.6 12/66/1.6 14/68/2.8 20/68/2.9', .93)
    for i in range(12):
        frase(28, f'{24 + i * 4}/70/3.55', .91 - .028 * i)

    def estribillo(c, primera=False, ultimo=False):
        if primera:
            frase(c, '-8/68/1.2 -7/70/1.9 -4/61/2.1 0/61/1.7 2/59/2.4', .87)
        else:
            frase(c, '-8/68/1 -7/70/2.8 -4/71/1 -3/73/1 -2/71/1.7 0/71/1.7 2/71/6', .96)
        frase(c + 1, '-2/68/1.3 -1/71/4.6 4/70/1.8 6/71/1.4 8/63/2.6 11/63/1.6 14/66/3.5', .81)
        frase(c + 3, '-2/68/1 -1/70/1.7 2/70/1.7 4/70/1.6 6/70/1.5 10/66/4.6 15/68/1', .96)
        frase(c + 4, '0/65/1.8 2/68/3.4' if not primera else '0/65/2.1', .86)
        frase(c + 5, '-2/66/1 -1/68/2.6 2/68/1.7 4/68/1.7 6/68/1.7 8/68/1 9/70/1 10/65/1.9 12/65/1.7 14/65/1.8', .93)
        frase(c + 6, '0/66/1.8 2/65/1.1 3/63/2.2' if not primera else '0/63/2.4', .87)
        if ultimo:
            frase(c + 7, '-6/61/1.5 -4/66/1.7', .78)
        frase(c + 7, '-2/71/1.9 2/70/1.7 4/63/1.8 6/63/1.9 8/66/2.8 11/68/1 12/66/1.5', .82)
        frase(c + 7, '14/70/29' if ultimo else '14/70/3.2', .85)

    def respuesta(c):
        frase(c, '-4/66/1.5 -2/70/1 -1/71/2 2/70/1.8 4/66/1.7 6/66/1.7 8/68/3.8 12/70/1.5 14/71/2.7 17/70/1 18/68/7.3', .87)
        frase(c + 2, '-1/71/1.8 1/71/2.5 4/71/1.7 6/71/1.5 8/71/1.7 10/70/1.8 12/71/1.8 14/68/1.8 16/66/3.5', .94)
        frase(c + 4, '-1/71/2.5 2/71/1.8 4/71/1.7 6/71/1.7 8/71/1.5 10/70/1.8 12/71/1.8 14/70/1.7 16/71/1.7 18/70/1.8 20/71/1.4 22/70/7', .93)
        frase(c + 6, '10/61/1.5 12/68/1 13/70/2.5 16/70/1.9 18/68/3', .79)
        frase(c + 8, '-1/71/4.7 4/68/1 5/70/1.6 8/65/3.8 12/65/1.8 14/66/1.9 16/63/1.8', .91)

    estribillo(33, primera=True)
    respuesta(44)
    frase(54, '9/71/1 10/73/3 14/73/3.3 18/73/6', .57)
    frase(56, '-2/68/1 -1/71/4.8 4/70/1.6 6/71/1.8 8/71/1.7 10/70/1.7 13/71/1 14/70/11', .69)
    frase(58, '8/68/1 9/70/7 16/68/11', .52)

    # Estrofa sobre base de baile y segundo crescendo.
    frase(60, '12/61/1.7 14/58/1 15/61/2.6 18/63/3.7 22/58/1.8 24/61/1.8 26/61/3 30/58/1.8 32/61/1 33/63/3.6')
    frase(62, '10/61/2 13/58/1 14/61/3.4 18/58/1.8 20/61/1.7 22/58/1.8 24/61/1.8 26/61/3.4 30/58/1.8 32/61/1 33/63/4')
    frase(64, '10/63/2.9 14/61/2 18/58/1.9 21/61/2.8 26/63/3.6 30/61/4')
    frase(66, '14/61/3.2 18/56/1.8 20/56/1.7 22/56/2.8 25/56/1 26/61/1.8 28/58/1.7 30/58/6.8')
    frase(68, '12/66/1.9 14/66/1.8 16/66/5.4 22/63/1.7 24/63/1 25/66/1.8 27/66/2.7 30/63/1.7 32/66/1.8 34/63/3.6')
    frase(70, '12/66/1.8 14/66/3.8 18/63/1.8 20/63/1 21/66/2.4 26/66/1.8 28/66/1.8 30/66/6')
    frase(72, '10/66/1.8 12/66/1.8 14/68/1 15/66/2.7 18/70/3.4 22/70/3.6 26/68/1.9 28/68/1.9 30/68/1 31/70/2 33/68/8')
    frase(74, '10/66/4 16/68/1.8 18/70/3.7 22/70/2.9 25/68/1 26/70/1.8 28/68/1.7 30/71/1.8 32/70/8')
    frase(76, '10/66/1.8 12/68/1.8 14/68/3.1 18/66/1.7 20/63/1.7 22/63/1.6 24/66/1 25/68/2.6 28/66/1 29/68/1 30/66/1.8 32/63/5', .75)
    frase(78, '12/66/1.7 14/68/3.3 18/66/1.7 20/63/1.8 22/63/1.8 24/66/1 25/68/4 30/68/1.8', .83)
    frase(80, '0/66/1 1/68/6.8 8/68/3.9 12/70/1.8 14/71/1.8 16/70/22.6', .92)
    estribillo(83)
    respuesta(94)

    # Puente, estribillo final y respuesta lejana sobre el piano.
    frase(110, '6/66/1.7 9/71/2.7 12/70/1.8 14/70/1.8 16/71/3.7 20/70/1.9 22/71/1.7 24/63/2.7 28/66/2.8 31/71/4.5', .79)
    frase(112, '9/71/2.5 12/70/2.6 15/70/4.7 20/63/1.8 22/63/1.8 24/63/1.7 26/63/1.7 28/66/2.7 31/71/2', .73)
    frase(114, '6/70/1.7 8/70/1 9/71/2.7 12/70/5.6 18/70/3.7 24/61/3.3 28/66/1.8 30/66/1 31/68/1.2 33/66/2.7', .85)
    frase(116, '6/66/1.7 8/68/1.7 10/70/5.6 16/68/3.7 20/68/3.7 24/68/1.9 26/66/2.7 29/66/1 30/71/1.8 32/70/23', .9)
    estribillo(120, ultimo=True)
    frase(131, '-1/71/4.5 4/70/1 5/71/1.5 8/65/5.7 14/66/1 15/65/1 16/63/5.5', .43)
    return matices(guia, centro, sr)


def matices(guia, centro, sr):
    """Localiza las consonantes y el inicio de la vocal en torno a cada sílaba.

    Se miden cuatro parciales de la nota anotada en ventanas solapadas.
    No se convierten en notas nuevas los armónicos, las colas ni la batería.
    """
    muestras = np.arange(round(.07 * sr))
    ventana = np.hanning(len(muestras))
    plantilla = {}
    medidas = []
    for paso, n, dur, base in guia:
        if n not in plantilla:
            f = 440 * 2 ** ((n - 69) / 12)
            fase = np.outer(np.arange(1, 5), muestras * f / sr)
            plantilla[n] = (ventana * np.exp(-2j * np.pi * fase)).astype('complex64')
        busca = np.arange(-.35, 1.06, .1)
        inicio = np.round(np.interp(paso + busca, np.arange(N+1), T) * sr).astype(int)
        fragmentos = centro[inicio[:, None] + muestras[None, :] - len(muestras)//2]
        fuerza = np.linalg.norm(fragmentos @ plantilla[n].T, axis=1) / ventana.sum()
        # Si la anterior ya suena a la misma altura, respetar el pulso.
        cruce = np.argmax(fuerza > .49 * fuerza.max())
        ajuste = np.clip(busca[cruce] - .12, -.18, .45) if cruce else .04
        nivel = .68 + .18 * np.clip(np.log2(fuerza.max() / .025 + 1), 0, 2.55)
        acento = 1.03 if paso % 4 == 0 else .96 if dur >= 1.5 else .84
        medidas.append((paso + ajuste, n, dur, min(1., nivel * acento * base)))
    salida = []
    for i, (p, nota, dur, v) in enumerate(medidas):
        if i + 1 < len(medidas):
            siguiente, n2, *_ = medidas[i + 1]
            assert siguiente > p, (p, siguiente)
            # Ligar sin solapar dos voces. Dejar aire si se repite una nota.
            dur = min(dur, siguiente - p - (.18 if nota == n2 else .035))
        salida.append(evento(round(p, 3), nota, dur, v))
    return salida


# Tónica de bajo, inversión del colchón y pareja principal del metal.
# Sol# menor y Re# menor se distinguen bien por la tercera en la señal lateral.
ARMONIA = {
    'Sol#m': (32, [56, 59, 63], [59, 56]),
    'Si':    (35, [54, 59, 63], [63, 59]),
    'Fa#':   (30, [54, 58, 61], [58, 54]),
    'Do#':   (37, [53, 56, 61], [56, 49]),
    'Re#m':  (39, [54, 58, 63], [54, 51]),
    'La#m':  (34, [53, 58, 61], [58, 53]),
}
BASE = ['Sol#m', 'Si', 'Fa#', 'Do#']
GIRO = ['Sol#m', 'Re#m', 'Do#']


def mapa():
    secciones = [
        (1, BASE * 3), (25, BASE[:3]), (31, ['Fa#']),
        (33, GIRO + ['Si', 'Re#m', 'Do#'] + BASE + ['Sol#m', 'Re#m', 'Fa#', 'Do#']),
        (61, BASE * 2 + BASE[:3]), (83, GIRO * 2 + BASE * 2),
        (111, BASE), (119, ['Do#']),
        (120, GIRO * 2 + BASE[:3])
    ]
    armonia = {}
    for inicio, secuencia in secciones:
        for i, nombre in enumerate(secuencia):
            armonia[inicio + 2 * i] = nombre
    armonia[26] = armonia[78] = 'La#m'
    armonia[77] = 'Sol#m'
    return armonia


def baile(c):
    return 33 <= c < 52 or 53 <= c < 77 or 83 <= c < 102 or 103 <= c < 111 or 120 <= c < 127


def acompanamiento():
    armonia = mapa()
    nombres = [[c * 16, nombre] for c, nombre in sorted(armonia.items())]
    acordes = [evento(.65, [68], 15.3, .4)]
    bajo, piano, metal = [], [], []
    for (p, nombre), (sig, _) in zip(nombres, nombres[1:] + [[N, None]]):
        c, dur = p // 16, sig - p
        raiz, notas, par = ARMONIA[nombre]
        volumen = .48 if baile(c) else .62
        # El Sol# agudo del fondo permanece mientras la voz pulsa La#.
        if c in (29, 31):
            notas = notas + [68]
        acordes.append(evento(p + .07, notas, dur - .3, volumen))
        if not baile(c):
            # Ataque discreto del piano y nota grave, más audible en la coda.
            suave = .38 if c < 9 or 25 <= c < 33 else .52
            for i, n in enumerate([raiz + 12, raiz + 19, notas[-1]]):
                piano.append(evento(p + .065 * i, n, min(16, dur - .2), suave - .035 * i))
            if c < 25 or c >= 132:
                bajo.append(evento(p, raiz, 11 if c < 25 else 16, .37))

        # Ostinato a tres semicorcheas. Los dos últimos golpes resuelven
        # antes del cambio de acorde. No volver a tocar las repeticiones del eco.
        if c < 9:
            perfil = {1: (.47, .98), 3: (.66, .35), 5: (.47, .93), 7: (.65, .25)}[c]
        elif 17 <= c <= 31:
            perfil = (.22, .39) if c < 25 else (.39, .28)
        elif 41 <= c <= 59 or 91 <= c <= 109 or 120 <= c <= 126:
            perfil = (.37, .82) if c in (41, 55, 91, 105, 120) else (.61, .47)
        else:
            continue
        for i, paso in enumerate(range(0, dur, 3)):
            compas = c + paso // 16
            if compas in (52, 102, 127) or (compas == 32 and paso % 16 >= 8):
                break
            n = par[i % 2]
            # En la intro la respuesta viene una octava por debajo de lo que
            # parece si se sigue el segundo armónico. Sol#2 mide unos 104 Hz.
            if c in (1, 3, 5) and i % 2:
                n = raiz + 12
            if dur == 32 and paso >= 27:
                n = {1: (58, 63), 3: (47, 63), 5: (42, 61),
                     7: (56, 49), 41: (54, 56), 55: (56, 54),
                     105: (61, 58)}.get(c, (par[1], par[0]))[i-9]
            v = np.interp(paso, [0, dur - 2], perfil)
            if (c in (41, 91) and paso < 6) or (c == 3 and paso == 30):
                continue
            if c in (43, 45, 47, 49, 51, 93, 95, 97, 99, 101):
                v *= .65
            metal.append(evento(p + paso + .035 * (i % 2), n, min(2.62, dur - paso - .16),
                                 v * (1 if i % 2 == 0 or n < 48 else .9)))

    # A 5,34 s destacan los 311 Hz, pero también suben 104, 416 y 520 Hz.
    # Es el tercer armónico del Sol#2. El Re#4 de verdad llega a los 5,80 s.
    metal.extend([evento(42.08, 44, .93, .8), evento(45.06, 44, 1.05, .76)])

    # Síncopa del bajo. En la negra el bombo ocupa el grave. En los huecos
    # vuelve la fundamental. No confundir la caída de tono del bombo con el bajo.
    for c in range(N // 16):
        if c in armonia:
            raiz = ARMONIA[armonia[c]][0]
        if not baile(c):
            continue
        if c in (55, 85, 91, 122):
            raiz = 27
        for j in range(4):
            if c == 60 and j >= 2:
                break
            vel = (.77 if 61 <= c < 77 else .93) * (1 if j % 2 == 0 else .92)
            bajo.append(evento(16 * c + 4 * j + 1.19, raiz, 2.64, vel))

    # Notas aisladas del final. El último acorde queda sonando a solas.
    for c, frase in [(129, [(8,70),(12,65),(14,66)]),
                     (130, [(0,65)]), (132, [(9,71)]), (133, [(0,75),(8,83),(10,82),(12,75)]),
                     (134, [(0,78)]), (135, [(1,83),(5,82),(9,75),(14,73)]),
                     (136, [(1,75),(4,70)])]:
        for paso, nota in frase:
            largo = 3.8 if c == 129 and paso == 12 else 5
            piano.append(evento(c*16 + paso, nota, largo, .55 if nota >= 75 else .39))
    def orden(eventos):
        return sorted(eventos, key=lambda e: e[0] + e[4])

    return dict(acordes=acordes, nombres=nombres, bajo=orden(bajo),
                piano=orden(piano), arpegio=orden(metal))


def percusion():
    bombo, caja, aro, charles = [], [], [], []
    for c in range(N // 16):
        p = 16 * c
        if 9 <= c < 17:
            aro.extend([p+4, p+12])
        elif 17 <= c < 32 or baile(c):
            caja.extend([p+4, p+12])
        if baile(c):
            bombo.extend(range(p, p+16, 4))
            charles.extend(range(p+2, p+16, 4))
        elif c in (77, 111):
            bombo.append(p)
    redoble = []
    for inicio, fin in [(28, 33), (81, 83), (118, 120)]:
        # Cada redoble se corta al entrar la anacrusa de la voz.
        a, b = inicio * 16, fin * 16 - 8
        for paso in range(a, b):
            divisor = 1 if paso >= b - 12 else 2 if paso >= b - 32 else 4
            if paso % divisor == 0:
                v = (.10 + .57 * (paso - a) / (b - a)) * (1 if paso % 4 == 0 else .72)
                redoble.append([paso, round(v, 2)])
    # El corte antes de la segunda estrofa cae en el tercer tiempo.
    return dict(bombo=[p for p in bombo if p < 968 or p >= 976],
                caja=[p for p in caja if p < 968 or p >= 976], aro=aro,
                charles=[p for p in charles if p < 968 or p >= 976], redoble=redoble)


def midi(disco):
    mid = mido.MidiFile(ticks_per_beat=480)
    meta = mid.add_track('Borrowed Colors (Danielux)')
    meta.append(mido.MetaMessage('time_signature', numerator=4, denominator=4))
    previo = 0
    for (a, t), (b, u) in zip(ANCLAS, ANCLAS[1:]):
        tempo = round(1_000_000 * (u-t)/(b-a))
        meta.append(mido.MetaMessage('set_tempo', tempo=tempo, time=480*(a-previo)))
        previo = a
    meta.append(mido.MetaMessage('end_of_track', time=N*120-previo*480))

    def pista(nombre, canal, programa, eventos):
        track = mid.add_track(nombre)
        if canal != 9:
            track.append(mido.Message('program_change', channel=canal, program=programa))
        marcas = []
        for paso, notas, largo, vel, ajuste in eventos:
            inicio = round(120 * (paso + ajuste))
            for n in notas if isinstance(notas, list) else [notas]:
                marcas.append((inicio, round(vel*114), n))
                marcas.append((inicio + round(largo*120) - 1, 0, n))
        previo = 0
        for t, v, n in sorted(marcas):
            track.append(mido.Message('note_on' if v else 'note_off',
                         channel=canal, time=t-previo, note=n, velocity=v))
            previo = t

    pista('Melodía', 0, 53, disco['melodia'])
    pista('Colchón', 1, 89, disco['acordes'])
    pista('Bajo', 2, 38, disco['bajo'])
    pista('Piano', 3, 0, disco['piano'])
    pista('Metal', 4, 62, disco['arpegio'])
    perc = [('bombo', 36, 1.), ('caja', 39, .82), ('aro', 37, .74), ('charles', 42, .61)]
    pista('Batería', 9, 0, [evento(p, n, .7, v) for k, n, v in perc for p in disco[k]]
          + [evento(p, 38, .7, v) for p, v in disco['redoble']])
    mid.save(RAIZ / 'borrowed-colors.mid')


def main():
    audio, sr = sf.read(MP3, dtype='float32')
    if abs(len(audio)/sr - T[-1]) > .05:
        raise ValueError('La duración no coincide con la mezcla de referencia.')
    centro = audio.mean(axis=1)
    energia = []
    for a, b in zip(T[::16], T[16::16]):
        trozo = centro[round(a*sr):round(b*sr)]
        energia.append(float(np.sqrt(np.mean(trozo**2))))
    disco = {
        'titulo': 'Borrowed Colors', 'autor': 'Danielux', 'bpm': BPM, 'pasos': N,
        'tiempos': T.round(5).tolist(), 'melodia': voz(centro, sr),
        **acompanamiento(), **percusion(), 'transporte_melodia': 0,
        'energia': [round(z/max(energia), 3) for z in energia],
    }
    midi(disco)
    (RAIZ / 'discos/borrowed-colors.json').write_text(
        json.dumps(disco, ensure_ascii=False, separators=(',', ':')), encoding='utf8')


if __name__ == '__main__':
    main()
