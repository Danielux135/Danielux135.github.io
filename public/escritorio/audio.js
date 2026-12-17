/* Sintetizador del escritorio. Las notas del disco y las que tocas comparten
   instrumentos y efectos, pero tienen transportes y canales independientes. */
window.AUDIO = (() => {
  'use strict';
  const sonidos = {
    cola: 'Piano de cola', piano: 'Piano de fieltro', rhodes: 'Piano eléctrico', lead: 'Voz de seda', pluck: 'Metal suave',
    cuerdas: 'Cuerdas', pad: 'Nube', bajo: 'Bajo profundo', marimba: 'Marimba', organo: 'Órgano rotatorio', clavinet: 'Clavinet'
  };
  const pads = ['Bombo', 'Caja', 'Charles', 'Abierto', 'Palmas', 'Tom grave', 'Tom agudo', 'Gota'];
  const pistas = { teclas: 'Teclado', melodia: 'Melodía', piano: 'Piano', arpegio: 'Arpegio',
    acordes: 'Fondo', bajo: 'Bajo', bateria: 'Batería', pads: 'Pads', coros: 'Coros' };
  const colores = {melodia:'#00dcff', coros:'#b273ff', arpegio:'#ffad37', bajo:'#3cfa9e',
    piano:'#ff769a', acordes:'#bbc5eb', teclas:'#fff478'};
  const estado = {
    sonido: 'cola', vozDisco: 'cola', volumen: 78, original: 82, filtro: 97, reverb: 28, eco: 9, chorus: 0,
    afinacion: 0, tono: 0, octava: 0, bend: 0, bpm: 123.78, swing: 0,
    teclas: 88, melodia: 100, piano: 72, coros: 88, arpegio: 76, acordes: 62, bajo: 83, bateria: 76, pads: 88
  };
  const rango = {
    afinacion: [-50, 50], tono: [-12, 12], octava: [-2, 2], bend: [-200, 200],
    bpm: [45, 200], swing: [0, 60]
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
  let tono, rueda, acento, buses = {}, pistasDisco, automatizacion, siseo, sonando = false;
  const esBorrowed = id => id === 'original' || id === 'borrowed';
  const archivo = 'https://danielux.es/assets/music/Borrowed%20Colors.mp3';
  let disco = 'original', cancion, paso, siguiente, reloj, sesion = 0, ritmo = 0;
  let entrada = 0, pista, ultimoPaso = -1, segundoActual = 0;
  let revision=0, nivelSolista;
  let mensaje = '', pausa = false, posicion = 0, relojPaso = 0, resto = 0;
  let cargando = false;
  function preparaPiano() {
    if (cargando || !inicia() || motor.muestras === motor.totalMuestras) return cargando;
    const aviso = () => evento('muestras',motor.muestras);
    cargando = motor.precarga(aviso).finally(() => { cargando = false; aviso(); });
    return cargando;
  }
  function preparaDisco() {
    if (!inicia()) return;
    return Promise.all([estado.vozDisco==='cola' && preparaPiano(),motor.preparaCoros()]);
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
    // El máster ya está mezclado. Lo único común con el instrumento
    // es el volumen general y el analizador que anima la habitación.
    buses.original = ganancia(estado.original / 100, salida);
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
    // Dos reflexiones cortas abren el metal y la voz hacia los lados.
    // Filtrarlas evita duplicar el grave y deja el ataque en el centro.
    for (const lado of [-1,1]) {
      const rebote=ac.createDelay(.1), pan=ac.createStereoPanner();
      const hp=ac.createBiquadFilter(); hp.type='highpass'; hp.frequency.value=460;
      for (const [k,v] of [['melodia',.065],['arpegio',.18],['coros',.23]]) {
        buses[k].connect(ganancia(v,hp));
      }
      rebote.delayTime.value=lado<0?.023:.038;
      pan.pan.value=lado*.9; hp.connect(rebote); rebote.connect(pan); pan.connect(filtro);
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
    // Reflexiones más largas en la cola del piano y en las voces de apoyo.
    const distancia=ac.createDelay(.1), difuso=ac.createBiquadFilter();
    distancia.delayTime.value=.044;
    difuso.type='highpass'; difuso.frequency.value=285;
    for (const [k,v] of [['melodia',.93],['arpegio',1.14],['coros',1.28],['piano',.5]]) {
      buses[k].connect(ganancia(v,distancia));
    }
    distancia.connect(difuso); difuso.connect(sala);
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
    if (k === 'bpm') {
      fija(delay.delayTime, 45 / v);
      if (pista && disco === 'original') pista.playbackRate = v / (cancion?.bpm || 123.78);
    }
    if (k === 'tono' || k === 'afinacion') fija(tono.offset, estado.tono * 100 + estado.afinacion);
    if (k === 'bend') fija(rueda.offset, v);
    if (k === 'vozDisco' && nivelSolista) fija(nivelSolista, v==='cola'?1.56:1);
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
    manos.set(id, {nota:n, m}); evento('golpe', {notas:[m], pista:'teclas', mano:true, sostenida:true});
  }
  function avisa(d, t) {
    const vez = sesion, epoca=revision;
    setTimeout(() => {
      if (!sonando || sesion !== vez || epoca!==revision) return;
      if (d.segundo !== undefined) {
        segundoActual = d.segundo; posicion = d.pos; relojPaso = t;
      }
      evento('golpe', d);
    }, Math.max(0, (t - ac.currentTime) * 1000));
  }
  function golpe(i, t, v) {
    motor.pad(pistasDisco.bateria, i, t, v);
    if (!silencios.has('bateria')) {
      avisa({pad:i}, t);
      if (i===0 && disco==='borrowed') {
        // Deja espacio al ataque del bombo sin tocar el volumen del mezclador.
        for (const [k,min] of [['acordes',.35],['arpegio',.54],['bajo',.62]]) {
          const g=pistasDisco[k].gain;
          g.setValueAtTime(1,t); g.linearRampToValueAtTime(min,t+.009);
          g.linearRampToValueAtTime(1,t+.135);
        }
      }
    }
  }
  const capas = {
    melodia: ['cola', 1], coros: ['coro', 1], arpegio: ['pluck', 1], acordes: ['pad', .81],
    piano: ['rhodes', .78], bajo: ['bajo', .76]
  };
  // Con la base de baile el metal necesita más armónicos para atravesar el bajo.
  // Se conserva la apertura progresiva del filtro en la introducción.
  function intensidad(k,s,v) {
    return k === 'arpegio' && s >= 528 ? Math.min(.95,Math.sqrt(v)*1.16) : v;
  }
  function preparaCancion(d) {
    const por = Array.from({length:d.pasos}, () => []);
    for (const k of Object.keys(capas)) {
      for (const [j,[s,n,l,v = .8,delta = 0]] of (d[k] || []).entries()) {
        const curva = k === 'coros' ? d.envolventesCoros?.[j] : undefined;
        por[Math.floor(s)]?.push({k,n,l,v,curva,delta:delta+s%1});
      }
    }
    for (const [k,i,v] of [['bombo',0,.72],['caja',4,.72],['charles',2,.83],
      ['abiertos',3,.66],['cierres',2,.22],['aro',7,.59]]) {
      for (const s of d[k] || []) por[s]?.push({i,v});
    }
    for (const [s,v] of d.redoble || []) por[s]?.push({i:1,v});
    const tiempos = d.tiempos;
    const largo = s => tiempos ? tiempos[s+1] - tiempos[s] : 15 / d.bpm;
    // Interpolar también el final de una nota larga si atraviesa un cambio de tempo.
    function segundo(p) {
      if (!tiempos) return p * 15 / d.bpm;
      const i = Math.min(d.pasos-1,Math.floor(p));
      return tiempos[i] + (p-i) * largo(i);
    }
    // Las curvas vienen en centésimas de la toma. Interpolarlas en la rejilla
    // conserva los cambios de intensidad al alterar el tempo o al buscar.
    const dinamica = {};
    for (const [k,puntos] of Object.entries(d.dinamica || {})) {
      if (!puntos.length || !Object.hasOwn(pistas,k)) continue;
      let j=0;
      dinamica[k] = Float32Array.from({length:d.pasos+1},(_,s) => {
        const cs = segundo(s)*100;
        while (j+1<puntos.length && puntos[j+1][0]<=cs) j++;
        const [x,y] = puntos[j], fin = puntos[j+1];
        return !fin || cs<=x ? y : y+(fin[1]-y)*(cs-x)/(fin[0]-x);
      });
    }
    return {titulo:d.titulo, bpm:d.bpm, pasos:d.pasos, por, largo, segundo, dinamica, nombres:new Map(d.nombres)};
  }
  function creaCanales() {
    automatizacion = {};
    pistasDisco = {};
    for (const k of Object.keys(pistas)) {
      let destino=buses[k];
      if (disco==='borrowed') {
        // Separar automatización, atenuación por bombo y fader del usuario.
        if (k==='melodia') {
          destino=ganancia(estado.vozDisco==='cola'?1.56:1,destino);
          nivelSolista=destino.gain;
        }
        if (cancion.dinamica[k]) {
          destino=ganancia(1,destino);
          automatizacion[k]=destino.gain;
        }
      }
      pistasDisco[k]=ganancia(1,destino);
    }
  }
  function interpreta(ev,s,inicio,dur,fraccion=0) {
    const {k,n,v,curva} = ev;
    const [timbre, amp] = capas[k], notas = Array.isArray(n) ? n : [n];
    const tipo = k==='melodia' ? estado.vozDisco : k==='piano' && s>=2048 ? 'coda' : timbre;
    const nivel = k === 'melodia' && tipo === 'bajo' ? .59 : amp;
    for (const m of notas) {
      motor.nota(pistasDisco[k],tipo,m,inicio,intensidad(k,s,v)*nivel,dur,tono,curva,fraccion);
    }
    if (!silencios.has(k)) avisa({pista:k, notas, dur:Math.max(.06,dur)},inicio);
  }
  function programaCancion(s, t, semi, desde=0) {
    const nombre = cancion.nombres.get(s);
    if (nombre && !desde) avisa({acorde:nombre},t);
    for (const [k,param] of Object.entries(automatizacion)) {
      const curva=cancion.dinamica[k];
      param.setValueAtTime(curva[s]+desde*(curva[s+1]-curva[s]),t+desde*semi);
      param.linearRampToValueAtTime(curva[s+1],t+semi);
    }
    for (const ev of cancion.por[s]) {
      const {l,v,delta=0,i}=ev;
      if (delta<desde) continue;
      if (i !== undefined) { golpe(i,t,v); continue; }
      const dur = Math.max(.035, (cancion.segundo(s+delta+l) - cancion.segundo(s+delta))*cancion.bpm/estado.bpm);
      interpreta(ev,s,t+delta*semi,dur);
    }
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
      const b = paso % 16, s = disco === 'borrowed' ? paso % cancion.pasos : 0;
      const semi = disco === 'borrowed' ? cancion.largo(s) * cancion.bpm / estado.bpm : 15 / estado.bpm;
      const t = siguiente + (b%2 ? semi * estado.swing / 100 : 0);
      if (disco === 'borrowed') programaCancion(s,t,semi);
      else if (disco === 'lofi') lofi(b,Math.floor(paso / 16) % 4,t,semi);
      else patron.forEach((fila,i) => { if (fila[b]) golpe(i,t,b%4 ? .65 : .88); });
      avisa({paso:b, pos:paso, segundo:disco==='borrowed' ? cancion.segundo(s) : 0},t);
      siguiente += semi; paso++;
    }
  }
  function pasoEn(segundo) {
    let inicio=0, fin=cancion.pasos;
    while (inicio+1<fin) {
      const medio = (inicio+fin) >> 1;
      if (cancion.segundo(medio)<=segundo) inicio=medio;
      else fin=medio;
    }
    return inicio;
  }
  // El reloj del reproductor manda incluso al saltar, al repetir y al
  // recuperar el foco. La partitura solo dibuja las luces, nunca suena encima.
  function sigueOriginal() {
    if (pista.paused || pista.seeking || pista.readyState<2) return;
    const ahora = pista.currentTime;
    segundoActual = ahora;
    const s = cancion ? pasoEn(ahora) : Math.floor(ahora*8);
    if (s === ultimoPaso) return;
    ultimoPaso = s;
    evento('golpe',{paso:s%16,segundo:ahora,acorde:cancion?.nombres.get(s)});
    if (!cancion) return;
    for (const {k,n,l,i,delta} of cancion.por[s]) {
      if (i!==undefined) evento('golpe',{pad:i});
      else {
        const inicio = cancion.segundo(s+delta);
        const dur = Math.max(.09,(cancion.segundo(s+delta+l)-inicio)/pista.playbackRate);
        avisa({pista:k,notas:Array.isArray(n)?n:[n],dur},
          ac.currentTime+Math.max(0,inicio-ahora)/pista.playbackRate);
      }
    }
  }
  function reproduceOriginal() {
    if (!pista) {
      pista = new Audio();
      pista.crossOrigin = 'anonymous';
      pista.loop = true;
      pista.preservesPitch = true;
      ac.createMediaElementSource(pista).connect(buses.original);
    }
    const vez = sesion;
    const fallo = () => {
      if (sesion!==vez || !sonando) return;
      stop();
      mensaje = 'No se ha podido reproducir el original. Vuelve a intentarlo o elige la versión del sintetizador.';
      evento('avisoAudio',mensaje);
    };
    pista.onerror = fallo;
    if (!pista.src || pista.error) pista.src=archivo;
    pista.playbackRate = estado.bpm / (cancion?.bpm || 123.78);
    pista.currentTime = entrada;
    segundoActual = entrada; entrada = 0; ultimoPaso = -1;
    pista.play().catch(fallo);
    reloj=setInterval(sigueOriginal,25);
    evento('musica',true);
  }
  function play() {
    if (!inicia() || sonando) return;
    mensaje = ''; evento('avisoAudio','');
    sonando = true; pausa=false; sesion++;
    if (disco==='original') { reproduceOriginal(); return; }
    if (disco==='borrowed') preparaDisco();
    creaCanales();
    if (disco === 'lofi') {
      siseo = ac.createBufferSource();
      siseo.buffer = ac.createBuffer(1,ac.sampleRate,ac.sampleRate);
      const d = siseo.buffer.getChannelData(0);
      for (let i=0;i<d.length;i++) d[i]=Math.random()*2-1;
      const f=ac.createBiquadFilter(); f.type='bandpass'; f.frequency.value=3200;
      siseo.loop=true; siseo.connect(f); f.connect(ganancia(.007,pistasDisco.acordes)); siseo.start();
    }
    paso = disco==='borrowed' ? pasoEn(entrada) : posicion;
    segundoActual = entrada; entrada = 0; siguiente = ac.currentTime + .045;
    posicion = paso; relojPaso = siguiente;
    if (disco==='borrowed' && segundoActual>0) {
      // Recupera las notas largas y la fracción de paso al buscar o reanudar.
      const offset = (segundoActual-cancion.segundo(paso))/cancion.largo(paso);
      const escala = cancion.bpm/estado.bpm;
      for (let s=Math.max(0,paso-64);s<=paso;s++) {
        for (const ev of cancion.por[s]) {
          const {k,l,delta}=ev;
          if (!k || s+delta>=paso+offset || s+delta+l<=paso+offset) continue;
          const dur=(cancion.segundo(s+delta+l)-segundoActual)*escala;
          interpreta(ev,s,siguiente,dur,(paso+offset-s-delta)/l);
        }
      }
      if (offset>0) {
        const semi = cancion.largo(paso)*escala;
        programaCancion(paso,siguiente-offset*semi,semi,offset);
        siguiente += (1-offset)*semi; paso++;
      }
    } else if (resto) {
      siguiente+=resto; paso++; resto=0;
    }
    reloj = setInterval(bucle, 25); bucle(); evento('musica',true);
  }
  function ahora() {
    if (!sonando) return entrada;
    if (disco==='original') return pista.currentTime;
    if (disco!=='borrowed') return 0;
    return Math.min(cancion.segundo(cancion.pasos)-.001,
      segundoActual+Math.max(0,ac.currentTime-relojPaso)*estado.bpm/cancion.bpm);
  }
  function deten(conservar) {
    if (conservar && !sonando) return;
    entrada = conservar ? ahora() : 0;
    if (!conservar) posicion=resto=0;
    else if (!esBorrowed(disco)) {
      // Conserva cuánto falta hasta el siguiente paso de la rejilla.
      // El bucle vuelve a aplicar el swing al programar ese paso.
      const semi=15/estado.bpm;
      resto=Math.max(.001,semi*(1-(posicion%2)*estado.swing/100) - (ac.currentTime-relojPaso));
    }
    pausa = conservar;
    if (sonando && disco==='original') pista.pause();
    else if (sonando) {
      if (siseo) { siseo.stop(); siseo=null; }
      const viejas = Object.values(pistasDisco);
      nivelSolista=null;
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
    if (!['original','borrowed','lofi','ritmo'].includes(id) || (id==='borrowed' && !cancion)) return;
    if (id===disco && id!=='ritmo') return;
    const iba = sonando, comparar = (iba || pausa) && esBorrowed(id) && esBorrowed(disco);
    const marca = ahora();
    stop(); disco = id; entrada = comparar ? marca : 0; pausa = comparar && !iba;
    mensaje=''; evento('avisoAudio','');
    ajusta('bpm', comparar ? estado.bpm : esBorrowed(id) ? cancion?.bpm || 123.78 : id==='lofi' ? 84 : ritmos[ritmo][1]);
    ajusta('swing', id==='lofi' || (id==='ritmo' && ritmo===1) ? 18 : 0);
    evento('disco',id); if (iba) play();
  }
  function cargaRitmo(i) {
    ritmo = i;
    patron.forEach((fila,p) => fila.forEach((_,b) => fila[b] = ritmos[i][2][p]?.[b]==='1'));
  }
  cargaRitmo(0);
  return {
    sonidos, pads, pistas, colores, estado, pausar, preparaPiano, preparaDisco, patron, ritmos, rango, silencios, ajusta, play, stop, pulsar, suelta, ponDisco,
    alternar() { sonando ? pausar() : play(); },
    get pausado() { return pausa; }, get segundo() { return ahora(); },
    get muestras() { return motor?.muestras || 0; }, get cargando() { return !!cargando; },
    get duracion() { return cancion?.segundo(cancion.pasos) || pista?.duration || 268.92; },
    get aviso() { return mensaje; },
    get esCancion() { return esBorrowed(disco); },
    buscar(segundo) {
      if (!esBorrowed(disco) || !Number.isFinite(segundo)) return;
      const pos = Math.max(0,Math.min(segundo,this.duracion-.05));
      if (disco==='original' && sonando) { revision++; pista.currentTime=pos; ultimoPaso=-1; evento('reposicion'); return; }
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
      if (silencios.has(k)) silencios.delete(k); else silencios.add(k);
      aplica(k); evento('ajuste',k);
    },
    ponRitmo(i) { if (!ritmos[i]) return; cargaRitmo(i); ponDisco('ritmo'); },
    cargaCancion(d) {
      cancion=preparaCancion(d);
      if (disco==='original' && !sonando && !pausa) { disco='borrowed'; ajusta('bpm',cancion.bpm); }
      evento('disco',disco);
    },
    get disco() { return disco; }, get on() { return sonando; },
    get nombreDisco() { return esBorrowed(disco) ? cancion?.titulo || 'Borrowed Colors' : disco==='lofi' ? 'Lo-fi' : ritmos[ritmo][0]; },
    get ritmo() { return ritmo; }, get hayCancion() { return !!cancion; },
    niveles() { if (!analizador) return null; analizador.getByteFrequencyData(datos); return datos; }
  };
})();
