"""Pasa una canción a notas para el teclado del escritorio 3D.

Uso: python transcribe.py <mezcla.mp3> <carpeta_stems> <salida_sin_extension> [titulo]
La carpeta puede tener los stems de Suno ("0 Lead Vocals.wav", "2 Drums.wav"...)
o los de Demucs (vocals/drums/bass/other.wav).
Saca: pulso (siguiendo el tempo real), melodía (voz principal), piano (teclado),
arpegio (sinte), bajo, acordes y batería (bombo, caja, charles). Escribe <salida>.json (disco del teclado)
y <salida>.mid (MIDI multipista, a tempo fijo).
"""
from pathlib import Path
import sys, json, numpy as np, librosa, mido
from basic_pitch.inference import predict, Model
from basic_pitch import ICASSP_2022_MODEL_PATH

SR = 22050
mezcla, carpeta, salida = sys.argv[1], sys.argv[2], sys.argv[3]
TITULO = sys.argv[4] if len(sys.argv) > 4 else Path(mezcla).stem
import os
SUNO = {'vocals': '0 Lead Vocals', 'drums': '2 Drums', 'bass': '3 Bass', 'keys': '4 Keyboard', 'synth': '7 Synth',
        'strings': '6 Strings', 'other': '8 Other'}
ES_SUNO = os.path.exists(f'{carpeta}/2 Drums.wav')
ruta = lambda n: f'{carpeta}/{SUNO[n] if ES_SUNO else n}.wav'
def carga(n):
    if not ES_SUNO and n in ('keys', 'synth', 'strings'): return None
    return librosa.load(ruta(n), sr=SR, mono=True)[0]

# ---------- pulso que sigue a la canción ----------
y = librosa.load(mezcla, sr=SR, mono=True)[0]
dur = len(y) / SR
drums, bass_sig, voz = carga('drums'), carga('bass'), carga('vocals')
otro = carga('other') + sum(x for x in (carga('keys'), carga('synth'), carga('strings')) if x is not None)
HB = 64
oenv = librosa.onset.onset_strength(y=drums + .5 * bass_sig, sr=SR, hop_length=HB)
_, beats = librosa.beat.beat_track(onset_envelope=oenv, sr=SR, hop_length=HB, units='time', start_bpm=124, tightness=300)
P = float(np.median(np.diff(beats)))
# completa por delante y por detrás a tempo constante
antes = np.arange(beats[0] - P, -P, -P)[::-1]
despues = np.arange(beats[-1] + P, dur + 2 * P, P)
B = np.concatenate([antes, beats, despues])
BPM = 60 / P

# ---------- bandas de la batería ----------
HS = 128
spec = np.abs(librosa.stft(drums, n_fft=2048, hop_length=HS))
fr = librosa.fft_frequencies(sr=SR, n_fft=2048)
ft = librosa.frames_to_time(np.arange(spec.shape[1]), sr=SR, hop_length=HS)
def banda(lo, hi):
    e = np.log1p(spec[(fr >= lo) & (fr < hi)].sum(0))
    o = np.maximum(0, np.diff(e, prepend=e[0]))
    return o / (np.percentile(o, 99.5) + 1e-9)
b_k, b_lm, b_s, b_h = banda(30, 110), banda(160, 400), banda(1200, 4500), banda(7000, 11000)
def pico(o, t, ancho):
    a, b = np.searchsorted(ft, t - ancho), np.searchsorted(ft, t + ancho)
    return float(o[a:b].max()) if b > a else 0.

# fase del compás: palmas/caja en 2 y 4, bombo en 1
fase = np.zeros(4)
for i, t in enumerate(B):
    fase[i % 4] += pico(b_s, t, .03) * pico(b_lm, t, .03)
# las dos fases con más caja son 2 y 4; el 1 va justo antes de la primera de ellas
pares = [fase[0] + fase[2], fase[1] + fase[3]]
f2 = int(np.argmax(pares))                         # fase del pulso 2 (o 4)
cands = [(f2 - 1) % 4, (f2 + 1) % 4]
kick_f = [sum(pico(b_k, B[i], .03) for i in range(c, len(B), 4)) for c in cands]
f1 = cands[int(np.argmax(kick_f))]
B = B[f1:]
if B[0] > .02:                                       # compás de entrada antes de la música
    B = np.concatenate([B[0] - P * np.arange(4, 0, -1), B])
# rejilla de semicorcheas
T = np.concatenate([np.linspace(B[i], B[i + 1], 5)[:-1] for i in range(len(B) - 1)])
NS = len(T)
paso = lambda t: int(round(float(np.interp(t, T, np.arange(NS)))))
pasof = lambda t: float(np.interp(t, T, np.arange(NS)))
print(f'BPM {BPM:.2f}  pulsos {len(B)}  semicorcheas {NS}  compases {NS / 16:.1f}  fase caja {fase.round(1)}')

# ---------- notas con Basic Pitch ----------
modelo = Model(ICASSP_2022_MODEL_PATH)
def notas(ruta, fmin, fmax, onset, frame, min_ms):
    _, _, ev = predict(ruta, modelo, onset_threshold=onset, frame_threshold=frame, minimum_note_length=min_ms,
                       minimum_frequency=fmin, maximum_frequency=fmax, melodia_trick=True)
    return sorted((float(e[0]), float(e[1]), int(e[2]), float(e[3])) for e in ev)

def monofonica(ev, min_amp):
    """Una sola nota a la vez: en cada paso gana la más fuerte (y, a igualdad, la más aguda)."""
    q = {}
    for a, b, n, v in ev:
        if v < min_amp: continue
        s = paso(a)
        if s < 0: continue
        l = max(1, round(pasof(b) - pasof(a)))
        if s not in q or (v, n) > (q[s][2], q[s][0]): q[s] = [n, l, v]
    out = sorted([s, n, l, round(v, 2)] for s, (n, l, v) in q.items())
    for k in range(len(out) - 1):
        out[k][2] = max(1, min(out[k][2], out[k + 1][0] - out[k][0]))
    return out

mel = monofonica(notas(ruta('vocals'), 110, 1000, .45, .3, 90), .25)
bajo = monofonica(notas(ruta('bass'), 28, 300, .4, .3, 100), .2)

def polifonica(ev, min_amp, lo, hi, max_voces, max_dur=None):
    """Notas a la rejilla, dobladas de octava dentro de [lo, hi], como mucho max_voces por paso."""
    q = {}
    for a, b, n, v in ev:
        if v < min_amp or (max_dur and b - a > max_dur): continue
        s = paso(a)
        if s < 0: continue
        while n > hi: n -= 12
        while n < lo: n += 12
        l = max(1, round(pasof(b) - pasof(a)))
        if (s, n) not in q or q[(s, n)][1] < v: q[(s, n)] = [l, v]
    por_paso = {}
    for (s, n), (l, v) in q.items(): por_paso.setdefault(s, []).append([s, n, l, round(v, 2)])
    out = []
    for s in sorted(por_paso):
        out += sorted(por_paso[s], key=lambda e: -e[3])[:max_voces]
    return sorted(out)

piano = polifonica([e for e in notas(ruta('keys'), 80, 2000, .5, .3, 80) if e[2] >= 43], .3, 48, 72, 4) if ES_SUNO else []
arpegio = polifonica(notas(ruta('synth'), 80, 2000, .5, .3, 60), .35, 55, 79, 2, max_dur=.35) if ES_SUNO else []
print('piano', len(piano), 'notas; arpegio', len(arpegio), 'notas')
print('melodía', len(mel), 'notas; bajo', len(bajo), 'notas')

# ---------- acordes: croma por pulso + Viterbi ----------
NOMBRES = 'Do Do# Re Re# Mi Fa Fa# Sol Sol# La La# Si'.split()
TIPOS = {'': [0, 4, 7], 'm': [0, 3, 7], 'maj7': [0, 4, 7, 11], 'm7': [0, 3, 7, 10], '7': [0, 4, 7, 10], 'sus2': [0, 2, 7], 'sus4': [0, 5, 7]}
PESO = {'': 1, 'm': 1, 'maj7': .96, 'm7': .96, '7': .9, 'sus2': .9, 'sus4': .9}
plant = []
for r in range(12):
    for tipo, iv in TIPOS.items():
        v = np.zeros(12); v[[(r + i) % 12 for i in iv]] = 1; v[r] += .6
        plant.append((r, tipo, v / np.linalg.norm(v)))
arm = librosa.effects.harmonic(otro + .6 * bass_sig)
chroma = librosa.feature.chroma_cqt(y=arm, sr=SR, hop_length=512)
ct = librosa.frames_to_time(np.arange(chroma.shape[1]), sr=SR, hop_length=512)
cb = librosa.feature.chroma_cqt(y=bass_sig, sr=SR, hop_length=512, fmin=librosa.note_to_hz('C1'), n_octaves=3)
nb = len(B) - 1
X = np.zeros((nb, len(plant)))
silencio = np.zeros(nb, bool)
for i in range(nb):
    a, b = np.searchsorted(ct, B[i]), np.searchsorted(ct, B[i + 1])
    c = chroma[:, a:b].mean(1) if b > a else np.zeros(12)
    rb = cb[:, a:b].mean(1) if b > a else np.zeros(12)
    silencio[i] = c.sum() < 1e-6
    c = c / (np.linalg.norm(c) + 1e-9)
    raiz = int(np.argmax(rb)) if rb.max() > .5 else -1
    X[i] = [float(c @ p[2]) * PESO[p[1]] * (1.05 if p[0] == raiz else 1) for p in plant]
# Viterbi: cambiar de acorde cuesta
CAMBIO = .35
cost = np.zeros_like(X); back = np.zeros(X.shape, int)
cost[0] = X[0]
for i in range(1, nb):
    mejor_prev = cost[i - 1].max(); arg_prev = int(cost[i - 1].argmax())
    seguir = cost[i - 1]
    saltar = mejor_prev - CAMBIO
    back[i] = np.where(seguir >= saltar, np.arange(len(plant)), arg_prev)
    cost[i] = np.maximum(seguir, saltar) + X[i]
camino = [int(cost[-1].argmax())]
for i in range(nb - 1, 0, -1): camino.append(int(back[i][camino[-1]]))
camino = camino[::-1]
segs = []
for i, k in enumerate(camino):
    if segs and segs[-1][1] == k: segs[-1][2] += 1
    else: segs.append([i, k, 1])
# voicing cerrado entre 48 y 67, moviéndose poco
voces, prev = [], [56, 59, 63]
for i, k, n in segs:
    r, tipo, _ = plant[k]
    pcs = [(r + x) % 12 for x in TIPOS[tipo]]
    mejor = None
    for inv in range(len(pcs)):
        orden = pcs[inv:] + pcs[:inv]
        for base in range(48, 60):
            if base % 12 != orden[0]: continue
            v = [base]
            for pc in orden[1:]:
                m = v[-1] + 1
                while m % 12 != pc: m += 1
                v.append(m)
            if v[-1] > 67: continue
            coste = abs(np.mean(v) - np.mean(prev)) + abs(np.mean(v) - 58) * .35
            if mejor is None or coste < mejor[0]: mejor = (coste, v)
    prev = mejor[1]
    voces.append([i * 4, prev, n * 4, NOMBRES[r] + tipo])
print('acordes', len(voces), ':', ' '.join(v[3] for v in voces[:30]))

# ---------- batería por paso ----------
kick, snare, hat = [], [], []
ancho = P / 8
vals = np.array([[pico(b_k, t, ancho), pico(b_lm, t, ancho), pico(b_s, t, ancho), pico(b_h, t, ancho)] for t in T])
for c0 in range(0, NS, 16):
    v = vals[c0:c0 + 16]
    if not len(v): continue
    mx = v.max(0)
    for j, (k, lm, s, h) in enumerate(v):
        st = c0 + j
        if k > .3 and k > .45 * mx[0]: kick.append(st)
        # caja/palmas: medios y graves-medios a la vez, y de los más fuertes del compás
        # con bombo a la vez, el clic del bombo se cuela en los medios: hace falta que los medios le ganen
        con_bombo = k > .3
        if s > .3 and s > .6 * mx[2] and lm > .2 and (s > 1.0 * k if con_bombo else True): snare.append(st)
        elif h > .28 and h > .4 * mx[3]: hat.append(st)
# la caja se escapa a veces bajo el bombo: por bloques de 4 compases, si suena en 2 y 4
# en alguno, se completa en todos los compases del bloque que llevan bombo
ks, ss = set(kick), set(snare)
for b0 in range(0, NS, 64):
    pos = {s % 16 for s in ss if b0 <= s < b0 + 64 and s % 16 in (4, 12)}
    for c in range(b0, min(NS, b0 + 64), 16):
        if sum(1 for j in range(16) if c + j in ks) >= 3:
            ss |= {c + p for p in pos}
snare = sorted(ss)
print('bombo', len(kick), 'caja', len(snare), 'charles', len(hat))

# ---------- dentro del teclado (48-72) ----------
med = float(np.median([n for _, n, _, _ in mel])) if mel else 64
shift = 12 * round((64 - med) / 12)
def dobla(n):
    n += shift
    while n > 72: n -= 12
    while n < 52: n += 12
    return n
mel_t = [[s, dobla(n), l] for s, n, l, _ in mel]
bajo_t = [[s, n, l] for s, n, l, _ in bajo]

# energía por compás (para saber dónde hay estribillo)
rms = librosa.feature.rms(y=y, hop_length=512)[0]
rt = librosa.frames_to_time(np.arange(len(rms)), sr=SR, hop_length=512)
energia = []
for c in range(0, NS, 16):
    a, b = np.searchsorted(rt, T[c]), np.searchsorted(rt, T[min(NS - 1, c + 15)] + P / 4)
    energia.append(float(rms[a:b].mean()) if b > a else 0.)
mx = max(energia) or 1
energia = [round(e / mx, 2) for e in energia]

datos = {
    'titulo': TITULO, 'autor': 'Danielux', 'bpm': round(BPM, 2), 'pasos': NS,
    'melodia': mel_t, 'acordes': [[s, v, l] for s, v, l, _ in voces], 'nombres': [[s, n] for s, _, _, n in voces],
    'piano': [[s, n, l, v] for s, n, l, v in piano], 'arpegio': [[s, n, l] for s, n, l, _ in arpegio],
    'bajo': bajo_t, 'bombo': kick, 'caja': snare, 'charles': hat, 'energia': energia, 'transporte_melodia': shift
}
json.dump(datos, open(salida + '.json', 'w', encoding='utf-8'), separators=(',', ':'), ensure_ascii=False)

# ---------- MIDI ----------
TPB = 480; TS = TPB // 4
mid = mido.MidiFile(ticks_per_beat=TPB)
meta = mido.MidiTrack(); mid.tracks.append(meta)
meta.append(mido.MetaMessage('track_name', name=f'{TITULO} (Danielux)', time=0))
meta.append(mido.MetaMessage('set_tempo', tempo=mido.bpm2tempo(BPM), time=0))
meta.append(mido.MetaMessage('time_signature', numerator=4, denominator=4, time=0))
def pista(nombre, canal, programa, eventos):
    tr = mido.MidiTrack(); mid.tracks.append(tr)
    tr.append(mido.MetaMessage('track_name', name=nombre, time=0))
    if canal != 9: tr.append(mido.Message('program_change', channel=canal, program=programa, time=0))
    ev = []
    for s, n, l, v in eventos:
        ev.append((s * TS, 1, n, v)); ev.append(((s + l) * TS - 1, 0, n, 0))
    ev.sort(key=lambda e: (e[0], e[1]))
    t = 0
    for tick, on, n, v in ev:
        tr.append(mido.Message('note_on' if on else 'note_off', channel=canal, note=n, velocity=v, time=tick - t)); t = tick
pista('Melodía (voz)', 0, 81, [[s, n, l, int(40 + 87 * min(1, v))] for s, n, l, v in mel])
pista('Acordes', 1, 4, [[s, n, l, 64] for s, v, l, _ in voces for n in v])
if piano: pista('Piano (teclado)', 3, 0, [[s, n, l, int(40 + 87 * min(1, v))] for s, n, l, v in piano])
if arpegio: pista('Arpegio (sinte)', 4, 81, [[s, n, l, 80] for s, n, l, _ in arpegio])
pista('Bajo', 2, 38, [[s, n, l, 100] for s, n, l, _ in bajo])
pista('Batería', 9, 0, [[s, 36, 1, 110] for s in kick] + [[s, 39, 1, 100] for s in snare] + [[s, 42, 1, 70] for s in hat])
mid.save(salida + '.mid')
print('ok', salida)
