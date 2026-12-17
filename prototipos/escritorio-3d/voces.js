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
  function panorama(destino, valor) {
    const pan = ac.createStereoPanner();
    pan.pan.value = valor;
    pan.connect(destino);
    return pan;
  }

  // Un espectro por familia. El navegador genera tablas limitadas en banda.
  function onda(...armonicos) {
    return ac.createPeriodicWave(new Float32Array(armonicos.length + 1), new Float32Array([0, ...armonicos]));
  }
  const macillo = onda(1, .062, -.125, .056, -.076, -.038, .022, 0, -.015, .016, .009);
  const unisono = onda(1, .104, -.075, .11, -.043, .025, 0, -.015);
  const puente = onda(1, -.62, .31, -.19, -.137, .1, -.05, .02);
  const lamina = onda(1, -.09, -.07, .032, .014);
  const ruedas = onda(.44, 1, .31, .49, 0, .165, 0, .092);
  const trompa = onda(1, .63, -.32, .19, -.045, .038);
  const pastilla = onda(1, .85, -.47, -.11, .26, -.28, .092, .034, .16, -.158, .07, .047, .035, -.068, .06, -.037);
  const arco = onda(1, -.59, .34, -.26, .27, -.16, .13, -.15, .09, -.12, .07, -.055, .08, -.04, .035, -.05, .033, -.023);
  const aire = onda(1, .42, .24, .12, .06, .038, .018, .013);
  // Distribución de armónicos de las vocales sostenidas en las respuestas.
  // El segundo armónico predomina en la vocal abierta de la subida.
  const abierta = onda(.44,1,.205,-.105,.195,-.11,.058,.039,-.042,.029,.012,.008);
  const suave = onda(1,.54,.156,-.091,.054,.041,-.028,.018,.009,.006);
  const oscura = onda(.97,.36,.15,-.098,.023,.039,.014,-.009);
  const grave = onda(1, .37, .25, .085, .087, .035, .04, .02);
  const ruido = ac.createBuffer(1, Math.ceil(ac.sampleRate * .5), ac.sampleRate);
  const blanco = ruido.getChannelData(0);
  for (let i = 0; i < blanco.length; i++) blanco[i] = Math.random() * 2 - 1;
  const ciclo = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const seno = ciclo.getChannelData(0);
  for (let i = 0; i < seno.length; i++) seno[i] = Math.sin(TAU * i / seno.length);

  // Salamander Grand Piano, Alexander Holm (CC BY 3.0). Las grabaciones
  // estéreo sólo se solicitan al elegir el piano de cola.
  const grabaciones = new Map(), avisos = new Set();
  const teclas = Array.from({length: 30}, (_, i) => 21 + i * 3)
    .sort((a, b) => Math.abs(a - 63) - Math.abs(b - 63));
  let carga;
  async function cargaTecla(midi) {
    const nombre = ['C', 'Ds', 'Fs', 'A'][(midi % 12) / 3] + (Math.floor(midi / 12) - 1);
    const control = new AbortController();
    const limite = setTimeout(() => control.abort(), 15000);
    try {
      const r = await fetch('https://tonejs.github.io/audio/salamander/' + nombre + '.mp3',
        {signal: control.signal, referrerPolicy: 'no-referrer'});
      if (!r.ok) return;
      const original = await ac.decodeAudioData(await r.arrayBuffer());
      const sr = original.sampleRate, canales = original.numberOfChannels;
      // Medimos los primeros 400 ms. Dejar intactos los primeros 2 ms del
      // macillo evita tanto el silencio del MP3 como el clic al cortar.
      const n = Math.min(original.length, Math.round(sr * .4));
      let pico = 0, energia = 0, inicio = n;
      for (let c = 0; c < canales; c++) {
        const x = original.getChannelData(c);
        for (let i = 0; i < n; i++) {
          const a = Math.abs(x[i]);
          pico = Math.max(pico, a);
          energia += a * a;
          if (a > .004) inicio = Math.min(inicio, i);
        }
      }
      if (!pico || inicio === n) return;
      const rms = Math.sqrt(energia / (n * canales));
      const nivel = Math.min(.32 / pico, 2.1, (.068 / rms) ** .74);
      inicio = Math.max(0, inicio - Math.round(.002 * sr));
      // Las tomas duran hasta 25 s. Se conserva más caída en los graves y
      // se funde el último segundo de las colas largas para limitar memoria.
      const max = sr * (midi <= 45 ? 14 : midi <= 63 ? 9 : midi <= 78 ? 6 : 5);
      const largo = Math.min(original.length - inicio, max);
      const buffer = ac.createBuffer(canales, largo, sr);
      for (let c = 0; c < canales; c++) {
        const x = buffer.getChannelData(c);
        x.set(original.getChannelData(c).subarray(inicio, inicio + largo));
        if (largo === max) {
          for (let i = 1; i < sr; i++) x[largo - i] *= i / sr;
        }
      }
      grabaciones.set(midi, {buffer, nivel});
    } catch {
      // Sin red o sin decodificador MP3 sigue disponible el piano sintetizado.
      return;
    } finally {
      clearTimeout(limite);
    }
    for (const aviso of avisos) aviso(grabaciones.size, teclas.length);
  }

  function precarga(aviso) {
    if (typeof aviso === 'function') {
      if (grabaciones.size) aviso(grabaciones.size, teclas.length);
      avisos.add(aviso);
    }
    if (!carga) {
      const faltan = teclas.filter(m => !grabaciones.has(m));
      async function siguiente() {
        while (faltan.length) await cargaTecla(faltan.shift());
      }
      carga = Promise.all([siguiente(), siguiente(), siguiente()])
        .then(() => grabaciones.size)
        .finally(() => { carga = null; avisos.clear(); });
    }
    return carga;
  }

  // FluidR3 GM de Frank Wen, MP3 de MIDI.js Soundfonts (CC BY 3.0).
  // Dos vocales con ataques y resonancias distintos. Se cargan solo al
  // poner el disco instrumental y no impiden tocar si falla la red.
  const vocales = new Map();
  const bancos = [[69,'A4'],[65,'F4'],[72,'C5'],[60,'C4'],[55,'G3']];
  let cargaCoros;
  async function cargaVocal(tipo,nombre) {
    const url='https://gleitz.github.io/midi-js-soundfonts/FluidR3_GM/'+tipo+'-mp3/'+nombre+'.mp3';
    const control=new AbortController();
    const timeout=setTimeout(()=>control.abort(),12000);
    try {
      const r=await fetch(url,{signal:control.signal,referrerPolicy:'no-referrer'});
      if (!r.ok) return;
      const buffer=await ac.decodeAudioData(await r.arrayBuffer());
      // Compara la parte sostenida, sin el inicio lento de la vocal abierta.
      const z=buffer.getChannelData(0).subarray(.35*buffer.sampleRate,1.1*buffer.sampleRate);
      let energia=0;
      for (const x of z) energia+=x*x;
      if (energia>0) {
        // Prolonga el cuerpo para la última vocal con fundidos solapados.
        // Repetir desde un cruce arbitrario de la onda daría un clic.
        const sr=buffer.sampleRate, paso=Math.round(sr*1.5);
        const inicio=Math.round(sr*.74), fundido=Math.round(sr*.31);
        const largo=ac.createBuffer(buffer.numberOfChannels,sr*6,sr);
        for (let ch=0;ch<buffer.numberOfChannels;ch++) {
          const x=buffer.getChannelData(ch), y=largo.getChannelData(ch);
          y.set(x.subarray(0,inicio));
          for (let i=inicio;i<y.length;i++) {
            const j=(i-inicio)%paso;
            if (j>=fundido || i<inicio+paso) y[i]=x[inicio+j];
            else {
              const u=j*Math.PI/(2*fundido);
              y[i]=x[inicio+j]*Math.sin(u)+x[inicio+paso+j]*Math.cos(u);
            }
          }
        }
        return {buffer:largo,nivel:limita(.088/Math.sqrt(energia/z.length),.4,6)};
      }
    } catch { /* La voz sintetizada cubre bancos que no se han descargado. */ }
    finally { clearTimeout(timeout); }
  }
  function preparaCoros() {
    if (!cargaCoros) cargaCoros=(async()=>{
      for (const [m,nombre] of bancos) {
        if (vocales.has(m)) continue;
        const par=await Promise.all(['choir_aahs','voice_oohs'].map(k=>cargaVocal(k,nombre)));
        if (par.every(Boolean)) vocales.set(m,par);
      }
      return vocales.size;
    })().finally(()=>{ cargaCoros=null; });
    return cargaCoros;
  }

  function nota(destino, tipo, midi, tiempo, velocidad = 1, duracion = null, afinacion, curva, fraccion = 0) {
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

    function afina(o) {
      if (afinacion) {
        afinacion.connect(o.detune);
        o.onended = () => {
          // La rueda es común a todas las voces y vive más que cada nota.
          try { afinacion.disconnect(o.detune); } catch { /* Rueda ya desconectada. */ }
        };
      }
    }

    function oscilador(salida, forma, frecuencia, cents = 0) {
      const o = ac.createOscillator();
      if (typeof forma === 'string') o.type = forma;
      else o.setPeriodicWave(forma);
      o.frequency.value = frecuencia;
      o.detune.value = cents;
      afina(o);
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

    // Todas las notas del acorde comparten la fase del altavoz, aunque se
    // pulsen en momentos distintos. El motor se detiene al liberar cada voz.
    function rotor(hz, fase = 0) {
      const lfo = ac.createBufferSource();
      lfo.buffer = ciclo;
      lfo.loop = true;
      lfo.playbackRate.value = hz;
      lfo.start(t, (t * hz + fase) % 1);
      fuentes.push(lfo);
      return lfo;
    }

    function envolvente(pico, ataque, nivel, caida, liberacion) {
      const a = Math.min(ataque, hasta * .55);
      const nivelMax = pico * v;
      tono.gain.setValueAtTime(0, t);
      tono.gain.linearRampToValueAtTime(nivelMax, t + a);
      tono.gain.setTargetAtTime(nivelMax * nivel, t + a, caida);
      cola = liberacion;
    }

    function soplo(hz, q, nivel, caida, salida = tono) {
      const fuente = ac.createBufferSource();
      fuente.buffer = ruido;
      const g = ganancia(salida, 0);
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

    // Durante la carga se puede usar una tecla próxima sin desplazar más de
    // una tercera mayor. Si aún no existe, la síntesis responde al instante.
    if (tipo === 'cola' && grabaciones.size) {
      let centro;
      for (const n of grabaciones.keys()) {
        if (centro == null || Math.abs(n - midi) < Math.abs(centro - midi)) centro = n;
      }
      if (Math.abs(centro - midi) <= 4) {
        const {buffer, nivel} = grabaciones.get(centro);
        const fuente = ac.createBufferSource();
        fuente.buffer = buffer;
        fuente.playbackRate.value = 2 ** ((midi - centro) / 12);
        afina(fuente);
        // Pedal corto en las sílabas rápidas. Al reanudar una nota larga,
        // continuar en el cuerpo de la muestra sin repetir el martillo.
        const salto = fraccion ? hasta*fraccion/(1-fraccion) : 0;
        const offset = Math.min(buffer.duration-.01, salto*fuente.playbackRate.value);
        envolvente(nivel, fraccion ? .014 : .002, 1, .1, limita(hasta*1.03,.22,.62));
        fuente.connect(filtro(tono, 'lowpass', corte(2300 + v * v * 14500), -3));
        fuente.start(t,offset);
        fuentes.push(fuente);
        if (Number.isFinite(hasta)) soltar(t + hasta);
        return {soltar};
      }
    }

    switch (tipo) {
      case 'organo': {
        // Tiradores de 16', 8', 5⅓', 4' y 2⅔'. El tambor gira más despacio
        // que la trompa y la percusión de tercer armónico muere al principio.
        envolvente(.216, .006, .91, .095, .097);
        const tambor = panorama(tono, 0), agudo = panorama(tono, 0);
        const a = oscilador(ganancia(tambor, .86), ruedas, f / 2);
        const b = oscilador(ganancia(agudo, .35), trompa, f * 2);
        rotor(.81).connect(ganancia(tambor.pan, .36));
        rotor(.81, .25).connect(ganancia(a.detune, 3.1));
        rotor(4.97).connect(ganancia(agudo.pan, .73));
        rotor(4.97, .25).connect(ganancia(b.detune, 12));
        parcial(3, .31, .093);
        soplo(3050, 1.1, .41, .005);
        break;
      }
      case 'clavinet': {
        // Pulso de goma contra la cuerda y cancelación entre las dos pastillas.
        envolvente(.237, .002, .41, .067, .092);
        tono.gain.setTargetAtTime(0, t + .157, .51);
        const muesca = filtro(tono, 'notch', corte(f * 3.92), 1.8);
        const lp = filtro(muesca, 'lowpass', corte(1200 + 7600 * v * v), .6);
        lp.frequency.setTargetAtTime(corte(f * 3.4), t + .014, .079);
        oscilador(lp, pastilla, f);
        parcial(2.003, .26, .119, puente);
        soplo(1630, 1.3, .58, .007);
        break;
      }
      case 'coda': {
        // Piano eléctrico del cierre. Mantener el grave después del ataque
        // y dejar que los agudos se apaguen antes de la siguiente frase.
        const bajo=midi<55;
        envolvente(bajo ? .24 : .22,.006,0,bajo ? 2.45 : midi<70 ? 1.55 : .63,bajo ? .82 : .48);
        const caja=panorama(tono,limita((midi-61)*.012,-.32,.32));
        oscilador(ganancia(caja,.92),lamina,f);
        oscilador(ganancia(caja,.104),'sine',f*2.002);
        parcial(3.008,.13*v,.132);
        parcial(5.016,.098*v,.042);
        soplo(1650,1.3,.22,.009);
        break;
      }
      case 'rhodes': {
        // La púa excita la lámina. El índice de FM se relaja mucho antes
        // que el cuerpo de la nota y cambia con la fuerza de pulsación.
        envolvente(.211, .004, 0, 1.39, .475);
        const pan = panorama(tono, 0);
        rotor(4.35).connect(ganancia(pan.pan, .38));
        const portadora = oscilador(pan, lamina, f);
        const indice = ganancia(portadora.frequency, f * (.35 + 2.25 * v * v));
        indice.gain.setTargetAtTime(f * .19, t + .005, .174);
        oscilador(indice, 'sine', f * 2.003);
        parcial(4.014, .19 * v, .176);
        parcial(7.025, .097 * v, .064);
        soplo(2180, .8, .21, .012);
        break;
      }
      case 'cuerdas':
      case 'pad': {
        const cuerda = tipo === 'cuerdas';
        envolvente(cuerda ? .215 : .185, cuerda ? .105 : .47, .83, .51, cuerda ? .59 : 1.09);
        const lp = filtro(tono, 'lowpass', corte(f * 1.8), -2);
        lp.frequency.setValueAtTime(corte(f * 1.8), t);
        lp.frequency.exponentialRampToValueAtTime(corte(cuerda ? 2400 + 3300 * v : 1000 + 1700 * v), t + Math.min(.7, hasta * .7));
        lp.frequency.setTargetAtTime(corte(Math.max(f * 2, cuerda ? 2400 : 830)), t + .72, 1.5);
        for (const lado of [-1, 1]) {
          const pan = panorama(lp, lado * (cuerda ? .55 : .74));
          const o = oscilador(ganancia(pan, .48), cuerda ? arco : aire, f, lado * (cuerda ? 4.5 : 6));
          vibrato(o, cuerda ? 5 + lado * .43 : .42 + lado * .13, cuerda ? 7 : 3.8, .085);
        }
        oscilador(ganancia(lp, .23), cuerda ? aire : 'sine', f);
        if (cuerda) soplo(2020, .68, .18, .105);
        else {
          // La octava aparece lentamente detrás del acorde.
          const brillo = ganancia(lp, 0);
          brillo.gain.setTargetAtTime(.148, t + .245, .49);
          oscilador(brillo, aire, f * 2, 1.6);
          rotor(.18).connect(ganancia(lp.frequency, 255));
        }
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
        // El disco lleva una línea monofónica. En el teclado pueden sonar
        // varios bajos al mismo tiempo y hace falta margen para el acorde.
        envolvente(duracion == null ? .204 : .345, .007, .66, .111, .133);
        const lp = filtro(tono, 'lowpass', corte(f * (5 + 6 * v)), -.8);
        lp.frequency.setTargetAtTime(corte(f * 2.45), t + .011, .048);
        oscilador(lp, grave, f);
        break;
      }
      case 'lead':
      case 'coro': {
        // La mano y el solista se mantienen afinados. El coro se abre en
        // estéreo con dos voces laterales y una central, sin LFO de tono.
        const coro = tipo==='coro';
        const corta = hasta < .35;
        const ataque = coro ? (fraccion ? .014 : corta ? .043 : .066) : .016;
        envolvente(coro ? .249 : .201, ataque, coro ? 1 : .82, .135, coro ? (corta ? .24 : .46) : .18);
        const expresion = ganancia(tono,1);
        if (coro && curva?.length>=4) {
          const puntos=expresion.gain;
          const pos=fraccion*255;
          let i=2;
          while(i+2<curva.length && curva[i]<pos) i+=2;
          const u=limita((pos-curva[i-2])/Math.max(1,curva[i]-curva[i-2]),0,1);
          puntos.setValueAtTime((curva[i-1]+u*(curva[i+1]-curva[i-1]))/100,t);
          for(;i<curva.length;i+=2) {
            puntos.linearRampToValueAtTime(curva[i+1]/100,t+hasta*(curva[i]-pos)/(255-pos));
          }
        }
        let raiz;
        if (coro) for (const n of vocales.keys()) {
          if (Math.abs(n-midi)<=4 && (raiz==null || Math.abs(n-midi)<Math.abs(raiz-midi))) raiz=n;
        }
        if (raiz!=null) {
          const par=vocales.get(raiz);
          // Una respuesta breve necesita la vocal ya abierta en el ataque.
          // En un doblaje largo se conserva el inicio del conjunto.
          const capas=corta ? [.93,.4] : [.94,.28];
          const tiempoTranscurrido=hasta*fraccion/(1-fraccion);
          for (let i=0;i<2;i++) {
            const {buffer,nivel}=par[i];
            const fuente=ac.createBufferSource();
            fuente.buffer=buffer;
            fuente.playbackRate.value=2**((midi-raiz)/12);
            const arranque=i ? .139 : corta ? .35 : .238;
            const pos=arranque+tiempoTranscurrido*fuente.playbackRate.value;
            const pan=panorama(expresion,i ? .31 : -.31);
            fuente.connect(ganancia(pan,nivel*capas[i]/.249));
            afina(fuente);
            fuente.start(t,Math.min(buffer.duration-.01,pos));
            fuentes.push(fuente);
          }
          break;
        }
        const boca = filtro(expresion,'lowpass',corte(f*2.6),-1.6);
        boca.frequency.setValueAtTime(corte(f*2.6),t);
        boca.frequency.linearRampToValueAtTime(corte(1600+v*3600),t+Math.min(hasta*.46,.094));
        boca.frequency.setTargetAtTime(corte(1250+1400*v),t+Math.min(.185,hasta*.7),.12);
        if (coro) {
          const centro = ganancia(boca,.56);
          centro.gain.setTargetAtTime(.38,t+.075,.16);
          oscilador(centro, abierta, f);
          oscilador(ganancia(panorama(boca,-.73),.39), suave,f,-2.3);
          oscilador(ganancia(panorama(boca,.73),.41), oscura,f,2.1);
        } else {
          oscilador(ganancia(boca,.85),suave,f);
          oscilador(ganancia(boca,.15),abierta,f);
        }
        soplo(2440,1.33,.62,.045,expresion);
        soplo(3700,.8,.27,.15,expresion);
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
      case 'cola':
      default: { // El fieltro amortigua el ataque y acorta la resonancia.
        const colaLarga = tipo === 'cola';
        const escala = limita((midi - 36) / 54, 0, 1);
        const brillo = colaLarga ? 1 : .51;
        envolvente(colaLarga ? .194 : .225, colaLarga ? .002 : .005, .64, .096, colaLarga ? .51 : .34);
        tono.gain.setTargetAtTime(0, t + .227, (1.79 - escala * 1.14) * (colaLarga ? 1.24 : .79));
        const caja = panorama(tono, .58 * (escala - .5));
        const lp = filtro(caja, 'lowpass', corte(f * (3 + 9 * brillo * v)), -3);
        lp.frequency.setTargetAtTime(corte(f * (1.8 + brillo)), t + .022, .164);
        // Las cuerdas en unísono laten levemente al mantenerse pulsada la tecla.
        oscilador(ganancia(lp, .66), macillo, f, -1.25);
        oscilador(ganancia(lp, .41), unisono, f, 1.74);
        // La rigidez de la cuerda estira progresivamente los modos superiores.
        const rigidez = .00024 + .00059 * escala * escala;
        const modo = n => n * Math.sqrt(1 + rigidez * (n * n - 1));
        parcial(modo(2), .18 + brillo * .3 * v, .57, puente);
        parcial(modo(3), .29 * brillo * v, .265, puente);
        if (colaLarga) {
          parcial(modo(5), .176 * v, .192, unisono);
          parcial(modo(8), .126 * v * v, .094, puente);
        }
        soplo(420 + 160 * escala, 1.9, .88, .024);
        soplo(880 + 2700 * brillo * v, .82, .22 + .42 * brillo * v, .012);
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
  return { nota, pad, precarga, preparaCoros, get muestras() { return grabaciones.size; }, totalMuestras: teclas.length };
};
