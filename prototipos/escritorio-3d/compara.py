"""Compara las pistas de Demucs con las de Suno sin fiarse de ninguna."""
import sys
from pathlib import Path
import numpy as np, librosa
from basic_pitch.inference import predict, Model
from basic_pitch import ICASSP_2022_MODEL_PATH

SR = 22050
L = lambda p: librosa.load(p, sr=SR, mono=True)[0]
mezcla = Path(sys.argv[1])
mix = L(mezcla)
D = {k: L(f'stems/htdemucs/{mezcla.stem}/{k}.wav') for k in ['vocals', 'drums', 'bass', 'other']}
SU = {k: L(f'suno_stems/{f}.wav') for k, f in [('lead', '0 Lead Vocals'), ('backing', '1 Backing Vocals'), ('drums', '2 Drums'), ('bass', '3 Bass'),
                                                ('keys', '4 Keyboard'), ('perc', '5 Percussion'), ('strings', '6 Strings'), ('synth', '7 Synth'), ('other', '8 Other')]}
n = min(len(mix), *[len(v) for v in D.values()], *[len(v) for v in SU.values()])
mix = mix[:n]
def sdr(ref, est):
    est = est[:n]; return 10 * np.log10((ref ** 2).sum() / (((ref - est) ** 2).sum() + 1e-12))
print('Suma vs mezcla (dB, más alto = la suma reconstruye mejor la canción)')
print('  Demucs', round(sdr(mix, sum(v[:n] for v in D.values())), 2))
print('  Suno  ', round(sdr(mix, sum(v[:n] for v in SU.values())), 2))

def nivel(x): return 10 * np.log10((x[:n] ** 2).mean() + 1e-12)
print('Nivel de cada pista (dB):')
for k, v in SU.items(): print(f'  suno {k:8s} {nivel(v):6.1f}')
for k, v in D.items(): print(f'  demucs {k:6s} {nivel(v):6.1f}')

# fugas: graves (bombo/bajo) dentro de la voz, y contenido afinado dentro de la batería
def banda(x, lo, hi):
    S = np.abs(librosa.stft(x[:n], n_fft=2048, hop_length=1024)) ** 2
    f = librosa.fft_frequencies(sr=SR, n_fft=2048)
    return S[(f >= lo) & (f < hi)].sum() / S.sum()
print('Graves <100 Hz dentro de la voz (menos = más limpia):')
print('  demucs vocals', round(banda(D['vocals'], 20, 100), 4), ' suno lead', round(banda(SU['lead'], 20, 100), 4))
def armonico(x):
    h, p = librosa.effects.hpss(x[:n])
    return (h ** 2).sum() / ((x[:n] ** 2).sum() + 1e-12)
print('Parte armónica dentro de la batería (menos = batería más limpia):')
print('  demucs', round(armonico(D['drums']), 3), ' suno', round(armonico(SU['drums']), 3), ' suno+perc', round(armonico(SU['drums'] + SU['perc']), 3))

# voz: notas de Basic Pitch y cuántas caen en la escala de Sol# menor
ESCALA = {8, 10, 11, 1, 3, 4, 6}   # Sol# La# Si Do# Re# Mi Fa#
m = Model(ICASSP_2022_MODEL_PATH)
import soundfile as sf
for nombre, x in [('demucs vocals', D['vocals']), ('suno lead', SU['lead'])]:
    sf.write('tmp_voz.wav', x, SR)
    _, _, ev = predict('tmp_voz.wav', m, onset_threshold=.45, frame_threshold=.3, minimum_note_length=90, minimum_frequency=110, maximum_frequency=1000, melodia_trick=True)
    ev = [e for e in ev if e[3] > .25]
    dentro = np.mean([e[2] % 12 in ESCALA for e in ev])
    print(f'{nombre}: {len(ev)} notas, {dentro * 100:.1f}% en la escala de Sol# menor')
