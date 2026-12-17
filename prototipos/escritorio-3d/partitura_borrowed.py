"""Arreglo instrumental de Borrowed Colors a partir de la mezcla estéreo de Danielux.

Desde esta carpeta, python partitura_borrowed.py (requiere numpy, soundfile y mido).
Fraseo medido en la grabación de Danielux y contrastado con las voces separadas.
La mezcla original aporta matices y microtiempo. No se copia audio al disco.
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


def voces():
    """Una entrada por articulación. Tiempos de la toma en centésimas de segundo.
    Las vocales de apoyo llevan una envolvente de pares posición y amplitud.
    Los coros se mantienen independientes incluso si cantan al unísono.
    """
    fuente = json.loads((RAIZ / 'fraseo_borrowed.json').read_text(encoding='utf8'))
    pasos = np.arange(N + 1)

    def linea(pista):
        for inicio, fin, nota, vel, *_ in fuente[pista]:
            a, b = np.interp([inicio / 100, fin / 100], T, pasos)
            yield evento(float(a), nota, float(b - a), vel)

    return dict(melodia=list(linea('melodia')), coros=list(linea('coros')),
                envolventesCoros=[v[4] for v in fuente['coros']],
                dinamica=fuente['dinamica'])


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
    acordes = [evento(.65, [68], 15.3, .64)]
    bajo, piano, metal = [], [], []
    # En la mezcla y en 7 Synth los parciales impares distinguen la octava
    # de la respuesta grave. En Sol#m se oyen 104, 312, 520 y 728 Hz aunque
    # a veces el segundo armónico (208 Hz) destaque más que la fundamental.
    respuesta_grave = {1, 3, 5, 45, 47, 49, 53, 57, 103, 105, 107, 120}
    # Dos últimas notas de cada frase de dos compases. La vuelta de 103
    # repite el gesto de la entrada, pero acaba bajando de Do#4 a Sol#3.
    remates = {
        1: (58, 63), 3: (47, 61), 5: (42, 61), 41: (42, 56),
        53: (58, 63), 55: (53, 54), 57: (61, 58),
        103: (58, 63), 105: (61, 58), 107: (61, 56), 109: (61, 49),
    }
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
            largo = dur - .25 if c >= 128 else min(16, dur - .2)
            # La coda deja oír el acorde abierto. En el último ataque se
            # distinguen Fa#2, Do#3, Fa#3, La#3 y Do#4 bajo la mano derecha.
            if c == 136:
                for i, (n, v) in enumerate([(42,.84),(49,.65),(54,.52),(58,.47),(61,.45)]):
                    piano.append(evento(p + .17*i, n, dur - .17*i - .25, v))
                continue
            for i, n in enumerate([raiz + 12, raiz + 19, notas[-1]]):
                v = (.73, .36, .34)[i] if c == 132 else suave - .035*i
                piano.append(evento(p + .065 * i, n, largo, v))
            if c < 25 or c >= 132:
                bajo.append(evento(p, raiz, 11 if c < 25 else 16, .37))

        # Ostinato a tres semicorcheas. Los dos últimos golpes resuelven
        # antes del cambio de acorde. No volver a tocar las repeticiones del eco.
        if c < 9:
            perfil = {1: (.47, .98), 3: (.66, .35), 5: (.47, .93), 7: (.65, .25)}[c]
        elif 17 <= c <= 29:
            perfil = (.22, .39) if c < 25 else (.39, .22)
        elif c in (49, 53):
            perfil = (.48, .85)
        elif 103 <= c <= 109:
            perfil = (.76, .93) if c < 109 else (.89, .47)
        elif 120 <= c <= 124:
            perfil = (.38, .82)
        elif 41 <= c <= 59 or 91 <= c <= 101:
            perfil = (.37, .82) if c in (41, 55, 91) else (.61, .47)
        else:
            continue
        if c in respuesta_grave:
            par = (par[0], raiz + 12)
        elif c == 122:
            par = (58, 39)
        for i, paso in enumerate(range(0, dur, 3)):
            compas = c + paso // 16
            if compas in (52, 102) or (c == 7 and paso > 18) or (c == 59 and paso >= 24):
                break
            if c in (120, 122, 124) and paso > 15:
                break
            n = par[i % 2]
            if c in remates and paso in (27, 30):
                n = remates[c][i - 9]
            if c == 41 and paso == 24:
                n = 58
            v = np.interp(paso, [0, 12 if c >= 120 else dur - 2], perfil)
            if c in (41, 91) and paso < 6:
                continue
            if c in (43, 45, 47, 51, 93, 95, 97, 99, 101):
                v *= .65
            metal.append(evento(p + paso + .035 * (i % 2), n, min(2.62, dur - paso - .16),
                                 v * (1 if i % 2 == 0 or n < 48 else .9)))

    # A 5,34 s destacan los 311 Hz, pero también suben 104, 416 y 520 Hz.
    # Es el tercer armónico del Sol#2. El Re#4 de verdad llega a los 5,80 s.
    metal.extend([evento(42.08, 44, .93, .8), evento(45.06, 44, 1.05, .76)])

    # Síncopa del bajo. En la negra el bombo ocupa el grave. En los huecos
    # vuelve la fundamental. No confundir la caída de tono del bombo con el bajo.
    # Anticipaciones confirmadas en 3 Bass y en el máster. Por ejemplo, en
    # el paso 782 sube de 62 a 69 Hz y en el 814 pasa de 46 a 58 Hz.
    anticipaciones = {
        654: 39, 681: 30, 685: 30, 686: 34, 717: 34, 750: 37, 782: 37, 814: 34,
        875: 34, 877: 37, 878: 39, 910: 30, 941: 32, 942: 34,
        1005: 34, 1006: 37, 1102: 34, 1130: 34, 1133: 34, 1134: 37, 1165: 34,
        1229: 39, 1230: 30, 1517: 32, 1518: 30, 1550: 34, 1582: 37,
        1678: 39, 1711: 39, 1743: 39, 1774: 39, 1950: 35, 2014: 30,
    }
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
            pulso = 16 * c + 4 * j
            inicio = pulso + 1.19
            nota = anticipaciones.get(pulso + 1, raiz)
            for paso in (pulso + 2, pulso + 3):
                if paso in anticipaciones:
                    bajo.append(evento(inicio, nota, paso - inicio - .06, vel))
                    inicio, nota = paso, anticipaciones[paso]
            bajo.append(evento(inicio, nota, pulso + 3.83 - inicio, vel))

    # Notas aisladas del final. El último acorde queda sonando a solas.
    for c, frase in [(129, [(8,70),(12,65),(14,66)]),
                     (130, [(0,65)]), (132, [(9,71)]), (133, [(0,75),(8,83),(10,82),(12,75)]),
                     (134, [(0,78)]), (135, [(1,83),(5,82),(9,75),(14,73)]),
                     (136, [(1,75),(4,70)])]:
        for paso, nota in frase:
            largo = 3.8 if c == 129 and paso == 12 else 5
            v = .35 if c == 136 else .53 if nota >= 75 else .57
            piano.append(evento(c*16 + paso, nota, largo, v))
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
                redoble.append([paso, round(min(.96, v * 1.4), 2)])
    # El corte antes de la segunda estrofa cae en el tercer tiempo.
    charles = [p for p in charles if p < 968 or p >= 976]
    abiertos = [p for p in charles if p % 8 == 6 and p >= 528]
    return dict(bombo=[p for p in bombo if p < 968 or p >= 976],
                caja=[p for p in caja if p < 968 or p >= 976], aro=aro,
                charles=sorted(set(charles) - set(abiertos)), abiertos=abiertos,
                cierres=[p+1 for p in abiertos], redoble=redoble)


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
        k = {1:'acordes', 2:'bajo', 3:'piano', 4:'arpegio', 9:'bateria'}.get(canal)
        if k:
            # CC11 se reproduce en el mismo mapa de tempo que las notas.
            for cs, nivel in disco['dinamica'][k]:
                tick = round(120 * np.interp(cs/100, T, np.arange(N+1)))
                marcas.append((tick, -1, min(127, round(94 * nivel))))
        for paso, notas, largo, vel, ajuste in eventos:
            inicio = round(120 * (paso + ajuste))
            for n in notas if isinstance(notas, list) else [notas]:
                marcas.append((inicio, round(vel*114), n))
                marcas.append((inicio + round(largo*120) - 1, 0, n))
        previo = 0
        for t, v, n in sorted(marcas):
            if v < 0:
                track.append(mido.Message('control_change', channel=canal, time=t-previo, control=11, value=n))
            else:
                track.append(mido.Message('note_on' if v else 'note_off',
                             channel=canal, time=t-previo, note=n, velocity=v))
            previo = t

    pista('Melodía', 0, 0, disco['melodia'])
    pista('Colchón', 1, 89, disco['acordes'])
    pista('Bajo', 2, 38, disco['bajo'])
    pista('Piano', 3, 0, disco['piano'])
    pista('Metal', 4, 62, disco['arpegio'])
    pista('Coros', 5, 52, disco['coros'])
    perc = [('bombo', 36, 1.), ('caja', 39, .82), ('aro', 37, .74), ('charles', 42, .83),
            ('abiertos', 46, .66), ('cierres', 42, .22)]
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
        'tiempos': T.round(5).tolist(), **voces(),
        **acompanamiento(), **percusion(), 'transporte_melodia': 0,
        'energia': [round(z/max(energia), 3) for z in energia],
    }
    midi(disco)
    (RAIZ / 'discos/borrowed-colors.json').write_text(
        json.dumps(disco, ensure_ascii=False, separators=(',', ':')), encoding='utf8')


if __name__ == '__main__':
    main()
