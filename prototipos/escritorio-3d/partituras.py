"""Convierte los MIDI de piano de Ichigo's en partituras del tocadiscos.
Uso: python partituras.py Passion.mid BloodyTears.mid  (requiere mido)
"""
import hashlib
import json
import sys
from bisect import bisect_right
from collections import defaultdict, deque
from pathlib import Path

import mido

PASSION = '644a6b97fb1aec061b692388da13ee8abb0b9a38d56eb536e8a15c062dd777f0'


BLOODY = '1ee0625ef2d188cb3ac549163bd5548826ba06d528e2e7d8bfeb8c10cffc935c'
DISCOS = {
    PASSION: ('passion', 'Passion', 'Hikaru Utada', 'Andy Nguyen', '165', 120),
    BLOODY: ('bloody-tears', 'Bloody Tears', 'Kenichi Matsubara', 'Sebastien Skaf', 'c#s3040', 226)
}


def izquierda_skaf(compas, pulso, n):
    """El MIDI reúne los dos pentagramas. Seguir los cruces de la partitura
    impresa contando las dos pasadas del signo de repetición por separado.
    """
    if compas in (12, 20):  # el do♯ del acorde de la derecha
        return n < 61
    if compas in (41, 42, 75, 76):
        return n < 56
    if compas in (43, 77) and pulso < .5:
        return n < 54
    if 51 <= compas <= 57:
        return n < (59 if compas == 53 else 61)
    if 25 <= compas <= 39 or 59 <= compas <= 73:
        return n < 69
    return n < 64


def revisa_skaf(notas, negra):
    # Al exportar el compás 62 de la página 3 se perdió el pentagrama
    # superior. Está completo en el 26, con las mismas notas y duraciones.
    salto = (68 - 26) * 4 * negra
    acorde = {(t+salto, n): (fin+salto, v, mano)
              for (t, n), (fin, v, mano) in notas.items()
              if t // (4*negra) == 25 and not mano}
    assert len(acorde) == 8 and notas.keys().isdisjoint(acorde)
    notas.update(acorde)

    # En los dos finales de frase, el mi y el si están ligados. Evitar el
    # segundo golpe espurio y dejar sonar la apoyatura antes del si.
    for compas in (32, 66):
        pulso = (compas-1)*4*negra + negra
        for n in (76, 83):
            primero, segundo = sorted(t for t, m in notas if m == n and pulso <= t < pulso+negra)
            fin, v, mano = notas[primero, n]
            notas[primero, n] = max(fin, notas.pop((segundo, n))[0]), v, mano
        _, v, mano = notas.pop((pulso, 82))
        notas[pulso-negra//5, 82] = pulso, v, mano


def partitura(ruta):
    fuente = hashlib.sha256(ruta.read_bytes()).hexdigest()
    if fuente not in DISCOS:
        raise ValueError('MIDI desconocido. Consulta las dos fuentes en SINTETIZADOR.md')
    slug, titulo, autor, piano, ficha, bpm = DISCOS[fuente]
    midi = mido.MidiFile(ruta)
    negra = midi.ticks_per_beat
    cambios = {0: 500000}
    pedal = {}
    activas = defaultdict(deque)
    notas = {}
    tick = 0
    for m in midi.merged_track:
        tick += m.time
        if m.type == 'set_tempo':
            cambios[tick] = m.tempo
        if m.type == 'control_change' and m.control == 64:
            pedal[tick] = m.value >= 64
        if m.type not in ('note_on', 'note_off'):
            continue
        tecla = activas[m.channel, m.note]
        if m.type == 'note_on' and m.velocity:
            tecla.append((tick, m.velocity))
            continue
        inicio, v = tecla.popleft()
        # Unísono de los dos pentagramas: un solo martillo, con la duración mayor.
        if fuente == BLOODY:
            compas, fase = divmod(inicio / negra, 4)
            mano = int(izquierda_skaf(compas+1, fase, m.note))
        else:
            mano = int(m.channel == 2)
        clave = inicio, m.note
        fin, fuerza, parte = notas.get(clave, (0, 0, 1))
        notas[clave] = max(fin, tick), max(fuerza, v), min(parte, mano)

    if fuente == BLOODY:
        revisa_skaf(notas, negra)
    tempos = list(cambios)
    tiempos = [0.]
    for a, b in zip(tempos, tempos[1:]):
        tiempos.append(tiempos[-1] + (b-a)*cambios[a]/negra/1000)

    def ms(t):
        j = bisect_right(tempos, t) - 1
        return round(tiempos[j] + (t-tempos[j])*cambios[tempos[j]]/negra/1000)

    # Curvas de frase en compases de la interpretación, con repeticiones.
    # El valor se suma a la velocidad individual de cada ataque del MIDI.
    frases = ([(1,-4),(5,0),(8,-2),(9,2),(12,-4),(15,4),(17,-2),(21,2),
               (24,0),(25,4),(28,-2),(32,4),(33,-3),(37,1),(41,5),(43,-3),
               (48,2),(51,-3),(54,0),(58,4),(59,0),(63,4),(67,-2),(73,4),
               (76,3),(77,-2),(81,0),(83,-4),(85,-14)]
              if fuente == BLOODY else
              [(1,-5),(5,3),(8,-3),(11,4),(13,-3),(16,0),(20,4),(23,-3),
               (27,4),(30,-2),(32,3),(36,-2),(40,3),(44,-4),(48,4),(51,0),
               (55,3),(59,-3),(63,-5),(67,0),(71,4),(73,-3),(78,3),(81,-2),
               (85,5),(88,-3),(89,-2),(92,3),(96,-3),(100,4),(104,1),
               (107,5),(110,-1),(113,2),(116,-3),(118,0),(121,-5)])
    def arco(pos):
        for (t0, v0), (t1, v1) in zip(frases, frases[1:]):
            if pos <= t1:
                return v0 + (v1-v0) * (pos-t0) / (t1-t0)
        return frases[-1][1]

    # Distinguir la voz superior de las notas interiores de cada acorde.
    aguda = {}
    for (t, n), (_, _, mano) in notas.items():
        if not mano:
            aguda[t] = max(n, aguda.get(t, 0))

    def velocidad(inicio, n, v, mano):
        pulso = inicio / negra
        interior = not mano and n < aguda[inicio]
        frase = arco(1 + pulso / 4) * (.65 if mano else 1)
        if fuente == BLOODY:
            # La figuración repetida debe quedar detrás de la voz cantada.
            # El crescendo y los contrastes mp/mf/f ya están en el MIDI.
            if mano:
                v *= .79 if n < 50 else .72
            elif interior:
                v *= .84
            elif pulso % 1 < .1:
                v += 2
            return round(v + frase)
        # En la introducción de Passion, acercar el pianissimo al forte del
        # compás 16. Al final, volver a la dinámica del comienzo.
        if pulso < 60:
            v = (32 + v*.86) if not mano else (25 + v*.56)
            v += 5 * max(0, (pulso-48)/12)
        elif mano:
            v *= .82 if n < 60 else .76
        else:
            v *= 1.07
        if pulso > 432:
            v *= 1 - .40 * ((pulso-432)/48) ** 1.4
        return round(v + frase + (0 if mano else -8 if interior else 3))

    # En el MIDI hay renovaciones de pedal sin un CC64=0 intermedio.
    # Soltar también en la renovación, el siguiente ataque de la misma
    # tecla o el límite de resonancia. Guardar aparte el tiempo del dedo.
    marcas = list(pedal)
    siguiente = {}
    eventos = []
    for (t, n), (fin, v, mano) in sorted(notas.items(), reverse=True):
        # El pedal de Skaf llega unas centésimas después de los acordes.
        # Una cuerda se sostiene si el pedal está bajado al soltar el dedo.
        i = bisect_right(marcas, fin if fuente == BLOODY else t)
        resonancia = fin
        if i and pedal[marcas[i-1]]:
            cambio = marcas[i] if i < len(marcas) else tick
            limite = 4 if fuente == BLOODY else 3 if t < 60*negra else 1.5
            resonancia = max(fin, min(cambio, t + limite * negra))
        fin_real = min(resonancia, siguiente.get(n, tick))
        siguiente[n] = t
        ataque = ms(t)
        eventos.append([ataque, n, ms(fin_real)-ataque, velocidad(t,n,v,mano),
                        mano, ms(min(fin,fin_real))-ataque])

    # Espacio tras el último acorde para que se extinga antes de repetir.
    cola = 4 if fuente == BLOODY else 2
    rejilla = [ms(t) for t in range(0, tick + cola*negra + 2, negra//4)]
    return dict(id=slug, titulo=titulo, autor=autor, piano=piano,
                fuente='https://ichigos.com/sheets/' + ficha, bpm=bpm,
                tiempos=rejilla, notas=eventos[::-1])


if __name__ == '__main__':
    for nombre in sys.argv[1:]:
        disco = partitura(Path(nombre))
        destino = Path(__file__).parent / 'discos' / (disco['id'] + '.json')
        destino.write_text(json.dumps(disco, separators=(',', ':')) + '\n', encoding='utf8')
        print(disco['titulo'], len(disco['notas']), 'ataques en', disco['tiempos'][-1] / 1000, 'segundos')
