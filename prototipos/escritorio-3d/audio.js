/* Sintetizador del escritorio. Las notas del disco y las que tocas comparten
   instrumentos y efectos, pero tienen transportes y canales independientes. */
window.AUDIO = (() => {
  'use strict';
  const sonidos = {
    cola: 'Piano de cola', piano: 'Piano de fieltro', rhodes: 'Piano eléctrico', lead: 'Voz de seda', pluck: 'Metal suave',
    cuerdas: 'Cuerdas', pad: 'Nube', bajo: 'Bajo profundo', marimba: 'Marimba', organo: 'Órgano rotatorio', clavinet: 'Clavinet'
  };
  const pads = ['Bombo', 'Caja', 'Charles', 'Abierto', 'Palmas', 'Tom grave', 'Tom agudo', 'Gota'];
  const pistas = {teclas:'Teclado', melodia:'Melodía', piano:'Piano', acordes:'Ambiente', bajo:'Bajo', bateria:'Batería', pads:'Pads'};
  const colores = {melodia:'#00dcff', piano:'#ff769a', bajo:'#3cfa9e', teclas:'#fff478'};
  const estado = {
    sonido: 'cola', vozDisco: 'cola', volumen: 78, filtro: 97, reverb: 23, eco: 0, chorus: 0,
    afinacion: 0, tono: 0, octava: 0, bend: 0, bpm: 120, swing: 0, dinamica: 70,
    teclas: 88, melodia: 100, piano: 86, acordes: 62, bajo: 83, bateria: 76, pads: 88
  };
  const rango = {
    afinacion: [-50, 50], tono: [-12, 12], octava: [-2, 2], bend: [-200, 200],
    bpm: [45, 260], swing: [0, 60]
  };
  const ritmos = [
    ['House', 124, ['1000100010001000', '', '0010001000100010', '0000000000000010', '0000100000001000']],
    ['Lo-fi', 84, ['1000000100100000', '0000100000001000', '1010101010101010', '0000000000000010']],
    ['Funk', 106, ['1001000000100100', '0000100100001000', '1010101110101011', '0000000001000000', '', '', '0000000000000001']],
    ['Pop', 112, ['1000001010000000', '0000100000001000', '1010101010101010', '', '0000000000001000', '', '', '0001000000010000']],
    ['Bossa', 96, ['1001000010010000', '', '1010101010101010', '', '', '0000001000000010', '', '1001001000100100']],
    ['Vacío', 100, []]
  ];
  const patron = Array.from({length: 8}, () => Array(16).fill(false));
  const evento = (tipo, detail) => dispatchEvent(new CustomEvent(tipo, {detail}));
  let ac, motor, salida, filtro, mezcla, reverb, eco, chorus, delay, analizador, datos;
  let tono, rueda, acento, buses = {}, pistasDisco, siseo, sonando = false;
  const discos = {
    passion: {titulo:'Passion', obra:'Kingdom Hearts II'},
    'bloody-tears': {titulo:'Bloody Tears', obra:'Castlevania II'}
  };
  const canciones = new Map();
  const solicitado = new URLSearchParams(location.search).get('disco');
  let disco = Object.hasOwn(discos, solicitado) ? solicitado : 'passion';
  const esPiano = () => Object.hasOwn(discos, disco);
  let cancion, paso, siguiente, reloj, sesion = 0, ritmo = 0;
  let entrada = 0, segundoActual = 0;
  let mensaje = '', pausa = false, posicion = 0, relojPaso = 0, resto = 0;
  let cargando = false, primerCompas;
  function preparaPiano() {
    if (cargando || !inicia() || motor.muestras === motor.totalMuestras) return cargando;
    let listo;
    primerCompas = new Promise(resolve => { listo = resolve; });
    const aviso = () => {
      if (motor.inicioListo || !cargando) listo();
      evento('muestras',motor.muestras);
    };
    cargando = motor.precarga(aviso).finally(() => { cargando = false; aviso(); });
    return cargando;
  }
  function preparaDisco() {
    return estado.vozDisco==='cola' && preparaPiano();
  }
  const manos = new Map(), silencios = new Set();
  const ganancia = (v, destino) => {
    const n = ac.createGain(); n.gain.value = v;
    if (destino) n.connect(destino);
    return n;
  };
  function suave(param, valor, segundos = .014) {
    param.setTargetAtTime(valor, ac.currentTime, segundos);
  }
  function inicia() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return true; }
    const Contexto = window.AudioContext || window.webkitAudioContext;
    if (!Contexto) return false;
    ac = new Contexto({latencyHint:'interactive'});
    ac.resume();
    motor = creaVoces(ac);
    analizador = ac.createAnalyser();
    analizador.fftSize = 256; analizador.smoothingTimeConstant = .68;
    datos = new Uint8Array(analizador.frequencyBinCount);
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -8; comp.knee.value = 6; comp.ratio.value = 4;
    comp.attack.value = .003; comp.release.value = .105;
    salida = ganancia(0, analizador); analizador.connect(ac.destination);
    comp.connect(salida);
    filtro = ac.createBiquadFilter(); filtro.type = 'lowpass'; filtro.Q.value = -.5;
    filtro.connect(comp);
    mezcla = ganancia(1, filtro);
    // El bajo y el bombo no pasan por los envíos para dejar limpio el ataque.
    const envio = ganancia(1), grave = ac.createBiquadFilter();
    grave.type = 'highpass'; grave.frequency.value = 190; envio.connect(grave);
    for (const id of Object.keys(pistas)) {
      const canal = buses[id] = ganancia(0, mezcla);
      if (!['bajo', 'bateria', 'pads'].includes(id)) canal.connect(envio);
    }
    tono = ac.createConstantSource(); rueda = ac.createConstantSource();
    tono.offset.value = rueda.offset.value = 0; tono.start(); rueda.start();
    acento = ganancia(1); rueda.connect(acento); tono.connect(acento);
    // Respuesta impulsional estéreo con reflexiones tempranas y cola difusa.
    const sala = ac.createConvolver(), sr = ac.sampleRate;
    const ir = ac.createBuffer(2, Math.floor(3.2 * sr), sr);
    for (let ch = 0; ch < 2; ch++) {
      const c = ir.getChannelData(ch);
      for (let i = Math.floor(sr * .022); i < c.length; i++) {
        c[i] = (Math.random() * 2 - 1) * Math.exp(-i / (.58 * sr));
      }
      for (const t of [.014,.023,.039,.061]) c[Math.floor(sr * (t + ch * .002))] += 5;
    }
    sala.buffer = ir; reverb = ganancia(0, filtro); grave.connect(sala); sala.connect(reverb);
    delay = ac.createDelay(2);
    const repite = ac.createBiquadFilter(); repite.type = 'lowpass'; repite.frequency.value = 3200;
    eco = ganancia(0, filtro); grave.connect(delay); delay.connect(repite);
    repite.connect(ganancia(.31, delay)); repite.connect(eco);
    const duplica = ac.createDelay(.1), lfo = ac.createOscillator();
    duplica.delayTime.value = .018; lfo.frequency.value = .61;
    lfo.connect(ganancia(.003, duplica.delayTime)); lfo.start();
    chorus = ganancia(0, filtro); grave.connect(duplica); duplica.connect(chorus);
    for (const k of Object.keys(estado)) aplica(k, true);
    return true;
  }
  function aplica(k, directo = false) {
    if (!ac) return;
    const v = estado[k], fija = (p, valor) => directo ? p.value = valor : suave(p, valor);
    if (buses[k]) fija(buses[k].gain, silencios.has(k) ? 0 : v / 100);
    if (k === 'volumen') fija(salida.gain, v / 83);
    if (k === 'filtro') fija(filtro.frequency, Math.min(ac.sampleRate * .47, 105 * 195 ** (v / 100)));
    if (k === 'reverb') fija(reverb.gain, v / 72);
    if (k === 'eco') fija(eco.gain, v / 124);
    if (k === 'chorus') fija(chorus.gain, v / 150);
    if (k === 'bpm') fija(delay.delayTime, 45 / v);
    if (k === 'tono' || k === 'afinacion') fija(tono.offset, estado.tono * 100 + estado.afinacion);
    if (k === 'bend') fija(rueda.offset, v);
  }
  function ajusta(k, valor) {
    if (!Object.hasOwn(estado, k)) return;
    if (k === 'sonido' || k === 'vozDisco') { if (!Object.hasOwn(sonidos, valor)) return; }
    else {
      if (!Number.isFinite(+valor)) return;
      const [min, max] = rango[k] || [0, 100];
      valor = Math.max(min, Math.min(max, +valor));
      if (k !== 'bpm') valor = Math.round(valor);
    }
    if (valor === 'cola') preparaPiano();
    estado[k] = valor; aplica(k); evento('ajuste', k);
  }
  function suelta(id) {
    const voz = manos.get(id); if (!voz) return;
    voz.nota.soltar(ac.currentTime);
    manos.delete(id); evento('soltar', voz.m);
  }
  function pulsar(m, id, vel = .85) {
    if (!inicia() || manos.has(id)) return;
    if (estado.sonido==='cola' && !motor.muestras) preparaPiano();
    if (manos.size >= 24) suelta(manos.keys().next().value);
    const n = motor.nota(buses.teclas, estado.sonido, m + 12 * estado.octava, ac.currentTime, vel, null, acento);
    manos.set(id, {nota:n, m}); evento('golpe', {notas:[m], pista:'teclas', mano:true, sostenida:true, velocidad:vel});
  }
  function avisa(d, t) {
    const vez = sesion;
    setTimeout(() => {
      if (!sonando || sesion !== vez) return;
      if (d.segundo !== undefined) {
        segundoActual = d.segundo; posicion = d.pos; relojPaso = t;
      }
      if (!d.pista || !silencios.has(d.pista)) evento('golpe', d);
    }, Math.max(0, (t - ac.currentTime) * 1000));
  }
  function golpe(i, t, v) {
    motor.pad(pistasDisco.bateria, i, t, v);
    if (!silencios.has('bateria')) avisa({pad:i}, t);
  }
  function preparaCancion(d) {
    const tiempos = d.tiempos.map(ms => ms / 1000);
    const pasos = tiempos.length - 1;
    const notas = [];
    const por = Array.from({length:pasos}, () => []);
    // La rejilla solo sirve para planificar. Los ataques conservan su tiempo
    // dentro del paso y cada tecla se ilumina hasta que el dedo la suelta.
    let s = 0, maxima = 0;
    for (const [ms,n,l,v,mano,dedo] of d.notas) {
      const inicio = ms / 1000;
      while (s < pasos-1 && tiempos[s+1] <= inicio) s++;
      const ev = {inicio,n,dur:l/1000,v,k:mano?'piano':'melodia',dedo:dedo/1000};
      por[s].push(ev);
      notas.push(ev);
      maxima = Math.max(maxima,l/1000);
    }
    return {bpm:d.bpm, tiempos, por, pasos, maxima, notas};
  }
  // 0 % iguala el ataque, 70 % reproduce las velocidades de la partitura.
  // El mismo valor alimenta el macillo, el filtro y la luz de cada tecla.
  function fuerza(v) {
    return Math.max(16, Math.min(120, 64 + (v-64)*estado.dinamica/70)) / 127;
  }
  function interpreta(ev, t, escala, transcurrido=0) {
    const {n,k,v,dur,dedo} = ev;
    const velocidad = fuerza(v);
    motor.nota(pistasDisco[k],estado.vozDisco,n,t,velocidad,(dur-transcurrido)*escala,tono,transcurrido/dur);
    if (dedo>transcurrido) {
      avisa({pista:k,notas:[n],velocidad,dur:Math.max(.06,(dedo-transcurrido)*escala)},t);
    }
  }
  function programaCancion(s, t, desde=cancion.tiempos[s]) {
    const escala = cancion.bpm / estado.bpm;
    for (const ev of cancion.por[s]) {
      if (ev.inicio >= desde) interpreta(ev,t+(ev.inicio-desde)*escala,escala);
    }
    avisa({paso:s%16,pos:s,segundo:desde}, t);
    return (cancion.tiempos[s+1]-desde)*escala;
  }
  const acordes = [[53,57,60,64],[53,57,59,64],[52,55,59,62],[55,59,60,64]];
  const bajos = [38,43,36,45];
  const melodia = {1:[[2,72],[6,69],[10,67],[13,64]],3:[[0,67],[3,69],[6,72],[9,69],[12,67]]};
  function lofi(b, compas, t, semi) {
    if (b===0 || b===10 || (b===7 && compas%2)) golpe(0,t,.78);
    if (b===4 || b===12) golpe(1,t,.7);
    if (b%2===0) golpe(2,t,b%4 ? .33 : .5);
    if (b===14 && compas===3) golpe(3,t,.4);
    if (b===0) {
      acordes[compas].forEach((m,i) => motor.nota(pistasDisco.piano,'rhodes',m,t+i*.014,.52,semi*14,tono));
      if (!silencios.has('piano')) avisa({pista:'piano',notas:acordes[compas],dur:semi*14},t);
    }
    if (b===0 || b===8) {
      const dur=semi*(b ? 5 : 7);
      motor.nota(pistasDisco.bajo,'bajo',bajos[compas],t,.78,dur,tono);
      if (!silencios.has('bajo')) avisa({pista:'bajo',notas:[bajos[compas]],dur},t);
    }
    for (const [p,m] of melodia[compas] || []) if (p===b) {
      motor.nota(pistasDisco.melodia,'piano',m,t,.74,.45,tono);
      if (!silencios.has('melodia')) avisa({pista:'melodia',notas:[m],dur:.25},t);
    }
  }
  function bucle() {
    // Si la pestaña se ha dormido, omite los pasos perdidos en lugar de dispararlos juntos.
    if (siguiente < ac.currentTime - .2) siguiente = ac.currentTime + .025;
    while (siguiente < ac.currentTime + .12) {
      if (esPiano()) {
        siguiente += programaCancion(paso,siguiente);
        paso = (paso + 1) % cancion.pasos;
        continue;
      }
      const b = paso % 16, semi = 15 / estado.bpm;
      const t = siguiente + (b%2 ? semi * estado.swing / 100 : 0);
      if (disco === 'lofi') lofi(b,Math.floor(paso / 16) % 4,t,semi);
      else patron.forEach((fila,i) => { if (fila[b]) golpe(i,t,b%4 ? .65 : .88); });
      avisa({paso:b, pos:paso, segundo:0},t);
      siguiente += semi; paso++;
    }
  }
  function pasoEn(segundo) {
    let inicio=0, fin=cancion.pasos;
    while (inicio+1<fin) {
      const medio = (inicio+fin) >> 1;
      if (cancion.tiempos[medio]<=segundo) inicio=medio;
      else fin=medio;
    }
    return inicio;
  }
  function play() {
    if (sonando || (esPiano() && !cancion && mensaje) || !inicia()) return;
    mensaje = ''; evento('avisoAudio','');
    sonando = true; pausa=false; sesion++;
    evento('musica',true);
    if (esPiano()) {
      // Un clic durante la carga de la partitura queda pendiente hasta que llegue.
      if (!cancion) return;
      arrancaPiano(sesion);
    } else arranca();
  }
  async function arrancaPiano(vez) {
    const carga = preparaDisco();
    if (carga && !(entrada===0 && motor.inicioListo)) {
      // Empezar en cuanto haya piano para la entrada. Al buscar más adelante
      // se necesita todo el registro. Si falla la red queda la síntesis local.
      const listo = entrada===0 ? primerCompas : carga;
      await Promise.race([listo, new Promise(resolve => setTimeout(resolve,2400))]);
      if (sesion !== vez || !sonando) return;
    }
    arranca();
  }
  function arranca() {
    pistasDisco = {};
    const nivel = esPiano() ? 1.5 : 1;
    for (const k of Object.keys(pistas)) pistasDisco[k]=ganancia(nivel,buses[k]);
    if (disco === 'lofi') {
      siseo = ac.createBufferSource();
      siseo.buffer = ac.createBuffer(1,ac.sampleRate,ac.sampleRate);
      const d = siseo.buffer.getChannelData(0);
      for (let i=0;i<d.length;i++) d[i]=Math.random()*2-1;
      const f=ac.createBiquadFilter(); f.type='bandpass'; f.frequency.value=3200;
      siseo.loop=true; siseo.connect(f); f.connect(ganancia(.007,pistasDisco.acordes)); siseo.start();
    }
    paso = esPiano() ? pasoEn(entrada) : posicion;
    segundoActual = entrada; entrada = 0; siguiente = ac.currentTime + .045;
    posicion = paso; relojPaso = siguiente;
    if (esPiano() && segundoActual>0) {
      // Reanudar desde el cuerpo de cada cuerda que sigue resonando.
      const escala = cancion.bpm / estado.bpm;
      for (let s=pasoEn(segundoActual-cancion.maxima); s<=paso; s++) {
        for (const ev of cancion.por[s]) {
          const edad = segundoActual - ev.inicio;
          if (edad>0 && edad<ev.dur) interpreta(ev,siguiente,escala,edad);
        }
      }
      siguiente += programaCancion(paso,siguiente,segundoActual);
      paso = (paso + 1) % cancion.pasos;
    } else if (resto) {
      siguiente+=resto; paso++; resto=0;
    }
    reloj = setInterval(bucle, 25); bucle();
  }
  function ahora() {
    if (!sonando || !pistasDisco) return entrada;
    if (!esPiano()) return 0;
    return Math.min(cancion.tiempos.at(-1)-.001,
      segundoActual+Math.max(0,ac.currentTime-relojPaso)*estado.bpm/cancion.bpm);
  }
  function deten(conservar) {
    if (conservar && !sonando) return;
    entrada = conservar ? ahora() : 0;
    if (!conservar) posicion=resto=0;
    else if (!esPiano()) {
      // Conserva cuánto falta hasta el siguiente paso de la rejilla.
      // El bucle vuelve a aplicar el swing al programar ese paso.
      const semi=15/estado.bpm;
      resto=Math.max(.001,semi*(1-(posicion%2)*estado.swing/100) - (ac.currentTime-relojPaso));
    }
    pausa = conservar;
    if (pistasDisco) {
      if (siseo) { siseo.stop(); siseo=null; }
      const viejas = Object.values(pistasDisco);
      pistasDisco=null;
      for (const n of viejas) {
        n.gain.cancelScheduledValues(ac.currentTime);
        suave(n.gain,0,.009);
      }
      setTimeout(() => viejas.forEach(n => n.disconnect()),100);
    }
    sonando = false; sesion++; clearInterval(reloj);
    segundoActual = entrada;
    evento('musica',false);
  }
  function stop() { deten(false); }
  function pausar() { deten(true); }
  function ponDisco(id) {
    if (!canciones.has(id) && id!=='lofi' && id!=='ritmo') return;
    if (id===disco && id!=='ritmo') return;
    const iba = sonando;
    stop(); disco = id; cancion = canciones.get(id);
    mensaje=''; evento('avisoAudio','');
    ajusta('bpm', cancion ? cancion.bpm : id==='lofi' ? 84 : ritmos[ritmo][1]);
    ajusta('swing', id==='lofi' || (id==='ritmo' && ritmo===1) ? 18 : 0);
    evento('disco',id); if (iba) play();
  }
  function cargaRitmo(i) {
    ritmo = i;
    patron.forEach((fila,p) => fila.forEach((_,b) => fila[b] = ritmos[i][2][p]?.[b]==='1'));
  }
  cargaRitmo(0);
  return {
    discos, fuerza, disponible: id => canciones.has(id),
    get notas() { return cancion?.notas || []; },
    sonidos, pads, pistas, colores, estado, pausar, preparaPiano, preparaDisco, patron, ritmos, rango, silencios, ajusta, play, stop, pulsar, suelta, ponDisco,
    alternar() { sonando ? pausar() : play(); },
    get pausado() { return pausa; }, get segundo() { return ahora(); },
    get muestras() { return motor?.muestras || 0; }, get cargando() { return !!cargando; },
    get duracion() { return cancion?.tiempos.at(-1) || 0; },
    get aviso() { return mensaje; },
    get esCancion() { return esPiano(); },
    buscar(segundo) {
      if (!this.esCancion || !cancion || !Number.isFinite(segundo)) return;
      const pos = Math.max(0,Math.min(segundo,this.duracion-.05));
      stop();
      entrada = pos;
      play();
    },
    libera() { for (const id of manos.keys()) suelta(id); ajusta('bend',0); },
    mantenida(m) { for (const v of manos.values()) if (v.m===m) return true; return false; },
    tocar(m) { const id = Symbol(); pulsar(m,id); setTimeout(() => suelta(id),280); },
    pad(i) {
      if (!inicia()) return;
      motor.pad(buses.pads,i,ac.currentTime,.92); evento('golpe',{pad:i,mano:true});
    },
    silencia(k) {
      if (!Object.hasOwn(pistas,k)) return;
      if (silencios.has(k)) silencios.delete(k); else silencios.add(k);
      aplica(k); evento('ajuste',k);
    },
    ponRitmo(i) { if (!ritmos[i]) return; cargaRitmo(i); ponDisco('ritmo'); },
    cargaCancion(d) {
      if (!Object.hasOwn(discos,d.id) || d.titulo!==discos[d.id].titulo || !d.notas?.length) {
        throw new Error('Partitura incorrecta');
      }
      canciones.set(d.id,preparaCancion(d));
      if (disco===d.id) {
        cancion=canciones.get(disco);
        ajusta('bpm',cancion.bpm);
        if (sonando && !pistasDisco) arrancaPiano(sesion);
      }
      evento('catalogo',d.id);
    },
    errorCancion(id) {
      if (disco!==id) return;
      stop();
      mensaje='No se ha podido cargar '+discos[id].titulo+'. Recarga la página o elige otro disco.';
      evento('avisoAudio',mensaje);
    },
    get disco() { return disco; }, get on() { return sonando; },
    get nombreDisco() { return esPiano() ? discos[disco].titulo : disco==='lofi' ? 'Lo-fi' : ritmos[ritmo][0]; },
    get ritmo() { return ritmo; }, get hayCancion() { return !!cancion; },
    niveles() { if (!analizador) return null; analizador.getByteFrequencyData(datos); return datos; }
  };
})();
