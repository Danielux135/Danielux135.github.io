// Instrumentos del escritorio. Todo el tiempo se expresa en segundos del AudioContext.
window.creaVoces = function creaVoces(ac) {
  const TAU = Math.PI * 2;
  const limita = (x, min, max) => Math.min(max, Math.max(min, x));
  const ganancia = (destino, valor) => {
    const g = ac.createGain();
    g.gain.value = valor;
    g.connect(destino);
    return g;
  };
  function filtro(destino, tipo, frecuencia, q) {
    const f = ac.createBiquadFilter();
    f.type = tipo;
    f.frequency.value = frecuencia;
    f.Q.value = q;
    f.connect(destino);
    return f;
  }

  // Un espectro por familia. El navegador genera tablas limitadas en banda.
  function onda(...armonicos) {
    return ac.createPeriodicWave(new Float32Array(armonicos.length + 1), new Float32Array([0, ...armonicos]));
  }
  const macillo = onda(1, .095, -.245, .115, -.085, -.076, .031, 0, -.031, .016, .009);
  const puente = onda(1, -.62, .31, -.19, -.137, .1, -.05, .02);
  const lamina = onda(1, -.04, -.04, .02, .014);
  const arco = onda(1, -.59, .34, -.26, .27, -.16, .13, -.15, .09, -.12, .07, -.055, .08, -.04, .035, -.05, .033, -.023);
  const aire = onda(1, .42, .24, .12, .06, .038, .018, .013);
  const glotis = onda(1, -.15, .076, -.038, .029, -.021, .016, -.012, .009, -.007, .005, -.004);
  const grave = onda(1, .37, .25, .085, .087, .035, .04, .02);
  const ruido = ac.createBuffer(1, Math.ceil(ac.sampleRate * .5), ac.sampleRate);
  const blanco = ruido.getChannelData(0);
  for (let i = 0; i < blanco.length; i++) blanco[i] = Math.random() * 2 - 1;

  function nota(destino, tipo, midi, tiempo, velocidad = 1, duracion = null, afinacion, anterior) {
    const t = Math.max(0, tiempo);
    const v = limita(velocidad, 0, 1);
    const f = 440 * 2 ** ((midi - 69) / 12);
    const hasta = duracion == null ? Infinity : Math.max(.02, duracion);
    const corte = hz => limita(hz, 30, ac.sampleRate * .46);
    const puerta = ganancia(destino, 1);
    const tono = ganancia(puerta, 0);
    const fuentes = [];
    let cola = .18, fin = Infinity;

    // La puerta de salida es independiente del ataque. Así soltar una tecla
    // a mitad de una rampa conserva la amplitud instantánea y evita chasquidos.
    function soltar(cuando = ac.currentTime) {
      const inicio = Math.max(t, cuando);
      if (inicio >= fin) return;
      fin = inicio;
      puerta.gain.cancelScheduledValues(inicio);
      puerta.gain.setTargetAtTime(0, inicio, cola / 7);
      for (const o of fuentes) o.stop(inicio + cola);
    }

    function oscilador(salida, forma, frecuencia, cents = 0) {
      const o = ac.createOscillator();
      if (typeof forma === 'string') o.type = forma;
      else o.setPeriodicWave(forma);
      o.frequency.value = frecuencia;
      o.detune.value = cents;
      if (afinacion) {
        afinacion.connect(o.detune);
        o.onended = () => {
          // La rueda es común a todas las voces y vive más que cada nota.
          try { afinacion.disconnect(o.detune); } catch { /* Rueda ya desconectada. */ }
        };
      }
      o.connect(salida);
      o.start(t);
      fuentes.push(o);
      return o;
    }

    function vibrato(o, hz, profundidad, entrada) {
      const lfo = ac.createOscillator(), g = ganancia(o.detune, 0);
      lfo.frequency.value = hz;
      g.gain.setValueAtTime(0, t + entrada);
      g.gain.linearRampToValueAtTime(profundidad, t + entrada + .19);
      lfo.connect(g);
      lfo.start(t);
      fuentes.push(lfo);
    }

    function envolvente(pico, ataque, nivel, caida, liberacion) {
      const a = Math.min(ataque, hasta * .55);
      const nivelMax = pico * v;
      tono.gain.setValueAtTime(0, t);
      tono.gain.linearRampToValueAtTime(nivelMax, t + a);
      tono.gain.setTargetAtTime(nivelMax * nivel, t + a, caida);
      cola = liberacion;
    }

    function soplo(hz, q, nivel, caida) {
      const fuente = ac.createBufferSource();
      fuente.buffer = ruido;
      const g = ganancia(tono, 0);
      g.gain.setValueAtTime(nivel, t);
      g.gain.setTargetAtTime(0, t, caida);
      fuente.connect(filtro(g, 'bandpass', corte(hz), q));
      fuente.start(t, Math.random() * .15, Math.min(.34, caida * 7));
    }

    function parcial(multiple, nivel, caida, forma = 'sine') {
      if (f * multiple >= ac.sampleRate * .44) return;
      const g = ganancia(tono, nivel);
      g.gain.setTargetAtTime(0, t, caida);
      oscilador(g, forma, f * multiple);
    }

    switch (tipo) {
      case 'rhodes': {
        // La púa excita la lámina. El índice de FM se relaja mucho antes
        // que el cuerpo de la nota y cambia con la fuerza de pulsación.
        envolvente(.186, .005, 0, 1.24, .39);
        const portadora = oscilador(tono, lamina, f);
        const indice = ganancia(portadora.frequency, f * (.16 + 1.97 * v * v));
        indice.gain.setTargetAtTime(f * .11, t + .005, .117);
        oscilador(indice, 'sine', f * 2.003);
        parcial(4.014, .28 * v, .122);
        soplo(2200, .8, .148, .009);
        break;
      }
      case 'cuerdas':
      case 'pad': {
        const cuerda = tipo === 'cuerdas';
        envolvente(cuerda ? .205 : .173, cuerda ? .115 : .48, .83, .51, cuerda ? .47 : .95);
        const lp = filtro(tono, 'lowpass', corte(f * 1.8), -2);
        lp.frequency.setValueAtTime(corte(f * 1.8), t);
        lp.frequency.exponentialRampToValueAtTime(corte(cuerda ? 2400 + 3300 * v : 1000 + 1700 * v), t + Math.min(.7, hasta * .7));
        lp.frequency.setTargetAtTime(corte(Math.max(f * 2, cuerda ? 2400 : 830)), t + .72, 1.5);
        for (const lado of [-1, 1]) {
          const pan = ac.createStereoPanner();
          pan.pan.value = lado * .48;
          pan.connect(lp);
          const o = oscilador(ganancia(pan, .57), cuerda ? arco : aire, f, lado * (cuerda ? 4.5 : 6));
          vibrato(o, cuerda ? 5 + lado * .43 : .42 + lado * .13, cuerda ? 7 : 3.8, .085);
        }
        if (cuerda) soplo(2020, .68, .18, .105);
        break;
      }
      case 'pluck': {
        // El arpegio pasa de redondo a metálico en el crescendo del disco.
        envolvente(.218, .008, 0, .204, .245);
        const lp = filtro(tono, 'lowpass', corte(f * 1.16), 1.3);
        lp.frequency.setValueAtTime(corte(f * 1.16), t);
        lp.frequency.exponentialRampToValueAtTime(corte(f * (1.4 + 16 * v ** 3)), t + .022);
        lp.frequency.exponentialRampToValueAtTime(corte(f * 1.35), t + .19);
        oscilador(ganancia(lp, .7), 'sawtooth', f, -3);
        oscilador(ganancia(lp, .46), 'sawtooth', f, 3);
        break;
      }
      case 'bajo': {
        envolvente(.345, .007, .66, .111, .133);
        const lp = filtro(tono, 'lowpass', corte(f * (5 + 6 * v)), -.8);
        lp.frequency.setTargetAtTime(corte(f * 2.45), t + .011, .048);
        oscilador(lp, grave, f);
        break;
      }
      case 'lead': {
        // Tres formantes, un pequeño soplo inicial y vibrato tardío.
        // El portamento sólo se solicita si ambas notas comparten frase.
        // En el registro agudo el fundamental atraviesa el primer formante.
        const compensa = limita((midi - 68) / 8, 0, 1);
        envolvente(.177 * (1 - .27 * compensa), .038, .78, .163, .195);
        const aireVocal = filtro(tono, 'peaking', 2780, 4);
        aireVocal.gain.value = 8.5;
        const vocal = filtro(aireVocal, 'peaking', 1480, 3.8);
        vocal.gain.value = 5.3;
        const boca = filtro(vocal, 'peaking', 470, 3.5);
        boca.gain.value = 2.2 + 2.6 * v;
        boca.frequency.setValueAtTime(470, t);
        boca.frequency.linearRampToValueAtTime(740, t + .094);
        boca.frequency.setTargetAtTime(570, t + .095, .19);
        const o = oscilador(boca, glotis, f);
        const distancia = Number.isFinite(anterior) ? anterior - midi : 0;
        const une = distancia && Math.abs(distancia) <= 12;
        o.detune.setValueAtTime(une ? distancia * 100 : -15, t);
        o.detune.linearRampToValueAtTime(0, t + (une ? .035 + Math.abs(distancia) * .0016 : .053));
        vibrato(o, 5.16 + Math.random() * .28, 16, .179);
        // El aire se concentra al principio de la frase y acompaña la vocal.
        soplo(2650, 1.84, une ? .12 : .31, .074);
        soplo(1150, 2.1, une ? .09 : .25, .156);
        break;
      }
      case 'marimba': {
        envolvente(.202, .003, 0, .317, .42);
        oscilador(tono, 'sine', f);
        parcial(4.01, .31 * v, .098);
        parcial(9.86, .18 * v, .032);
        soplo(1320, 1.1, .42, .013);
        break;
      }
      default: { // Piano de fieltro
        const escala = limita((midi - 36) / 54, 0, 1);
        envolvente(.212, .003, .61, .075, .348);
        tono.gain.setTargetAtTime(0, t + .214, 1.34 - escala * .94);
        const lp = filtro(tono, 'lowpass', corte(f * (4 + 7 * v)), -3);
        lp.frequency.setTargetAtTime(corte(f * 2.54), t + .024, .102);
        oscilador(ganancia(lp, .68), macillo, f, -1.85);
        oscilador(ganancia(lp, .4), macillo, f, 2.38);
        // La rigidez de la cuerda estira los parciales superiores.
        parcial(2.0012 + .002 * escala, .18 + .19 * v, .28, puente);
        parcial(3.005 + .006 * escala, .335 * v, .11, puente);
        soplo(470, 2.1, .71, .021);
        soplo(1050 + 2100 * v, .66, .26 + .31 * v, .011);
        break;
      }
    }
    if (Number.isFinite(hasta)) soltar(t + hasta);
    return { soltar };
  }

  // La percusión se sintetiza en memoria. Cada golpe posterior sólo
  // necesita un BufferSource y un control de dinámica.
  const banco = [];
  const duraciones = [.47, .32, .107, .55, .33, .45, .35, .154];
  const picos = [.72, .39, .165, .16, .39, .41, .38, .32];
  function construyePad(indice) {
    // Los instrumentos graves necesitan menos muestras que los platos.
    // El BufferSource interpola a la frecuencia de la salida de audio.
    const tasa = Math.min(ac.sampleRate, [24000, 44100, 44100, 44100, 32000, 24000, 24000, 24000][indice]);
    const largo = Math.ceil(duraciones[indice] * tasa);
    const buffer = ac.createBuffer(1, largo, tasa);
    const x = buffer.getChannelData(0);
    let pico = 0, lento = 0, rapido = 0, s = 0;
    const ruidoFiltrado = hz => 1 - Math.exp(-TAU * hz / tasa);
    const a = ruidoFiltrado(indice === 7 ? 460 : 880);
    const b = ruidoFiltrado(indice === 7 ? 1530 : 6600);
    const decae = tau => Math.exp(-s / tau);
    const seno = (hz, caida = 0, tau = .016) => Math.sin(TAU * (hz * s + (caida ? caida * tau * (1 - decae(tau)) : 0)));
    const golpe = instante => s < instante ? 0 : Math.exp(-(s - instante) / .006);
    for (let i = 0; i < largo; i++) {
      s = i / tasa;
      const r = Math.random() * 2 - 1;
      lento += a * (r - lento);
      rapido += b * (r - rapido);
      const grano = rapido - lento;
      let y;
      switch (indice) {
        case 0: {
          const cuerpo = seno(51.9, 119, .011) + .21 * seno(103.8, 238, .011);
          y = Math.tanh(1.94 * cuerpo * decae(.108) + grano * 1.35 * decae(.006));
          break;
        }
        case 1:
          y = (.72 * seno(182, 63) + .32 * seno(314, 54)) * decae(.048) +
            (.87 * grano + .51 * (r - lento)) * decae(.059);
          break;
        case 2:
        case 3: {
          const metal = seno(4531) * seno(3271) + seno(7913) * seno(1730);
          y = (r - rapido + .106 * metal) * (.36 * decae(.009) + .64 * decae(indice === 2 ? .022 : .123));
          break;
        }
        case 4: {
          y = grano * (golpe(0) + .83 * golpe(.011) + golpe(.023) + .63 * decae(.077));
          break;
        }
        case 5:
        case 6: {
          const hz = indice === 5 ? 81 : 124;
          y = seno(hz, hz * .67, .021) * decae(.088) + .34 * seno(hz * 1.56, 38) * decae(.06) + grano * decae(.008);
          break;
        }
        case 7:
          y = (seno(703, 114, .009) + .52 * seno(880) + .36 * seno(951)) * decae(.019) +
            grano * 5 * decae(.018);
          break;
      }
      x[i] = y * Math.min(1, s * 2500, (largo - i) / (.01 * tasa));
      pico = Math.max(pico, Math.abs(x[i]));
    }
    for (let i = 0; i < largo; i++) x[i] *= picos[indice] / pico;
    return buffer;
  }

  const abiertos = new WeakMap();
  function pad(destino, indice, tiempo, velocidad = 1) {
    if (!Number.isInteger(indice) || indice < 0 || indice >= picos.length) return;
    const s = ac.createBufferSource();
    s.buffer = banco[indice] ??= construyePad(indice);
    const g = ganancia(destino, limita(velocidad, 0, 1));
    // La baqueta cambia ligeramente el tono de cada golpe salvo el bombo.
    if (indice) s.detune.value = (Math.random() - .5) * 29;
    if (indice === 2 || indice === 3) {
      const abierto = abiertos.get(destino);
      if (abierto) abierto.gain.setTargetAtTime(0, tiempo, .008);
      if (indice === 3) {
        abiertos.set(destino, g);
        s.onended = () => {
          if (abiertos.get(destino) === g) abiertos.delete(destino);
        };
      } else abiertos.delete(destino);
    }
    s.connect(g);
    s.start(tiempo);
  }
  return { nota, pad };
};
