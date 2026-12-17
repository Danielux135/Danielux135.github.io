"""Genera discos/passion.json a partir del MIDI de Andy Nguyen (Ichigo's, ficha 165).
Uso: python partitura_passion.py ruta/al/Passion.mid  (requiere mido)
"""
import hashlib
import json
import sys
from bisect import bisect_right
from collections import defaultdict, deque
from pathlib import Path

import mido

FUENTE = '644a6b97fb1aec061b692388da13ee8abb0b9a38d56eb536e8a15c062dd777f0'


def partitura(ruta):
    if hashlib.sha256(ruta.read_bytes()).hexdigest() != FUENTE:
        raise ValueError('Se esperaba el MIDI de Passion de Andy Nguyen (piano, 120 compases)')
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
        mano = int(m.channel == 2)
        clave = inicio, m.note
        fin, fuerza, parte = notas.get(clave, (0, 0, 1))
        notas[clave] = max(fin, tick), max(fuerza, v), min(parte, mano)

    tempos = list(cambios)
    tiempos = [0.]
    for a, b in zip(tempos, tempos[1:]):
        tiempos.append(tiempos[-1] + (b-a)*cambios[a]/negra/1000)

    def ms(t):
        j = bisect_right(tempos, t) - 1
        return round(tiempos[j] + (t-tempos[j])*cambios[tempos[j]]/negra/1000)

    # La introducción tiene indicaciones de 11–26 en la voz superior. Se
    # conserva el piano y se acerca al siguiente forte, dejando aire al bajo.
    # El último motivo vuelve poco a poco al registro dinámico del comienzo.
    def velocidad(inicio, n, v, mano):
        pulso = inicio / negra
        if pulso < 60:
            v = (32 + v*.86) if not mano else (25 + v*.56)
            v += 5 * max(0, (pulso-48)/12)
        elif mano:
            v *= .82 if n < 60 else .76
        else:
            v *= 1.07
        if pulso > 432:
            v *= 1 - .40 * ((pulso-432)/48) ** 1.4
        return round(v)

    # En el MIDI hay renovaciones de pedal sin un CC64=0 intermedio.
    # Soltar también en la renovación, el siguiente ataque de la misma
    # tecla o el límite de resonancia. Guardar aparte el tiempo del dedo.
    marcas = list(pedal)
    siguiente = {}
    eventos = []
    for (t, n), (fin, v, mano) in sorted(notas.items(), reverse=True):
        i = bisect_right(marcas, t)
        resonancia = fin
        if i and pedal[marcas[i-1]]:
            cambio = marcas[i] if i < len(marcas) else tick
            limite = 3 if t < 60*negra else 1.5
            resonancia = max(fin, min(cambio, t + limite * negra))
        fin_real = min(resonancia, siguiente.get(n, tick))
        siguiente[n] = t
        ataque = ms(t)
        eventos.append([ataque, n, ms(fin_real)-ataque, velocidad(t,n,v,mano),
                        mano, ms(min(fin,fin_real))-ataque])

    # Espacio tras el último acorde para que se extinga antes de repetir.
    rejilla = [ms(t) for t in range(0, tick + 2*negra + 2, negra//4)]
    return dict(titulo='Passion', compositora='Hikaru Utada', piano='Andy Nguyen',
                fuente='https://ichigos.com/sheets/165', bpm=120, tiempos=rejilla,
                notas=eventos[::-1])


if __name__ == '__main__':
    disco = partitura(Path(sys.argv[1]))
    destino = Path(__file__).parent / 'discos' / 'passion.json'
    destino.write_text(json.dumps(disco, separators=(',', ':')) + '\n', encoding='utf8')
    print(len(disco['notas']), 'ataques en', disco['tiempos'][-1] / 1000, 'segundos')
