/* El diálogo coloca controles accesibles sobre el teclado de la escena. */
window.SINTE = (() => {
  'use strict';
  const a = AUDIO, e = a.estado, sonidos = Object.keys(a.sonidos);
  const teclas = 'awsedftgyhujkolpñzxcvbnm,';
  const nombres = ['Do','Do♯','Re','Re♯','Mi','Fa','Fa♯','Sol','Sol♯','La','La♯','Si'];
  const menus = ['Sonidos','Ritmos','Mezcla','Efectos','Notas'];
  const fx = {filtro:'Filtro', reverb:'Reverb', eco:'Eco', chorus:'Chorus'};
  const etiquetas = {...fx,...a.pistas, dinamica:'Dinámica', tono:'Transporte', octava:'Octava', afinacion:'Afinación', bend:'Pitch bend', volumen:'Volumen', swing:'Swing', bpm:'Tempo'};
  const manosPiano = {melodia:'Derecha', piano:'Izquierda', teclas:'Teclado', pads:'Pads'};
  const canales = () => a.esCancion ? manosPiano : a.disco==='ritmo'
    ? {bateria:'Batería',teclas:'Teclado',pads:'Pads'} : a.pistas;
  const icono = n => `<i aria-hidden="true" class="fa-solid fa-${n}"></i>`;
  const boton = (id,txt,title) => `<button type="button" id="s-${id}" title="${title}" aria-label="${title}">${txt}</button>`;
  const rueda = (id,css='') => {
    const [min,max] = a.rango[id] || [0,100];
    return `<input aria-label="${etiquetas[id]}" class="s-range ${css}" data-param="${id}" type="range" min="${min}" max="${max}" step="${id==='bpm'?.01:1}">`;
  };
  const valor = id => `<output data-valor="${id}"></output>`;
  const rotulo = id => `<label class="s-fader"><span>${etiquetas[id]}</span>${valor(id)}${rueda(id)}</label>`;
  const pasos = id => `<div class="s-pasos"><span>${etiquetas[id]}</span>
    <button data-menos="${id}" aria-label="Bajar ${etiquetas[id].toLowerCase()}">${icono('minus')}</button>
    ${valor(id)}<button data-mas="${id}" aria-label="Subir ${etiquetas[id].toLowerCase()}">${icono('plus')}</button></div>`;
  const pantalla = document.createElement('dialog');
  pantalla.id = 'sinte';
  pantalla.setAttribute('aria-label','Sintetizador Danielux');
  const numMenus = () => a.esCancion ? menus.length : menus.length-1;
  const menu = (i) => `<button role="tab" id="s-tab${i}" aria-controls="s-panel${i}" data-tab="${i}">${icono(['wave-square','drum','sliders','wand-magic-sparkles','music'][i])}${menus[i]}</button>`;
  function onda(i) {
    let puntos = '';
    for (let x=0;x<=100;x++) {
      const t=x*.17;
      const y=[.6*Math.sin(t*1.14)+.36*Math.sin(2.28*t)*Math.exp(-x*.022),Math.sin(t)*Math.exp(-x*.015)+.25*Math.sin(3*t),Math.sin(t+.9*Math.sin(2*t)),
        .74*Math.sin(t+.38*Math.cos(4*t)),.87*Math.sin(t)*Math.exp(-(x%36)*.055),
        .49*Math.sin(t*2)+.32*Math.sin(t*2.35)+.16*Math.sin(t*4),
        Math.cos(.55*t)*Math.sin(2.4*t),.83*Math.tanh(2.8*Math.sin(.73*t)),
        Math.sin(t*1.6)*Math.exp(-(x%29)*.08),.5*Math.sin(t)+.36*Math.sin(t*3)+.15*Math.sin(t*6),
        (.64*Math.sin(t*2)+.32*Math.sin(t*5))*Math.exp(-(x%38)*.036)][i];
      puntos+=x+','+(13-y*10).toFixed(1)+' ';
    }
    return `<svg viewBox="0 0 101 26" aria-hidden="true"><polyline points="${puntos}" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>`;
  }
  pantalla.innerHTML = `
    <div id="s-consola">
      <div class="s-cab">
        ${boton('salir',icono('arrow-left')+'<span>Escritorio</span>','Volver al escritorio (Esc)')}
        <div class="s-tabs" role="tablist" aria-label="Menú del sintetizador">${menus.map((_,i)=>menu(i)).join('')}</div>
        <div class="s-player">
          ${boton('play',icono('play')+' Reproducir','Reproducir')}
          ${boton('stop',icono('stop')+' Parar','Parar y volver al inicio (0)')}
        </div>
        ${boton('ayuda',icono('keyboard')+'<span>Atajos</span>','Ver atajos del teclado')}
      </div>
      <div id="s-trabajo">
        <section id="s-transporte" aria-label="Reproducción">
          <div class="s-track">
            <label><span id="s-fuente">Kingdom Hearts II</span><select id="s-disco" aria-label="Acompañamiento">
              ${Object.entries(a.discos).map(([id,d])=>`<option value="${id}">${d.titulo}</option>`).join('')}<option value="lofi">Lo-fi</option><option value="ritmo">Mi ritmo</option>
            </select></label>
          </div>
          <div id="s-display">
            <canvas width="840" height="132" aria-hidden="true"></canvas>
            <div><b id="s-voz"></b><span id="s-nota"></span></div>
          </div>
          <label id="s-posicion"><span>0:00</span><input id="s-buscar" type="range" min="0" max="241" value="0" step=".1" aria-label="Posición en Passion"><span>4:01</span></label>
          <div id="s-leyenda" aria-label="Colores de las notas">${Object.entries(a.colores).map(([k,c])=>`<span data-leyenda="${k}" style="--c:${c}">${k==='teclas'?'Tú':a.pistas[k]}</span>`).join('')}</div>
          <div class="s-linea">${pasos('bpm')}<label>${icono('volume-high')}${rueda('volumen')}${valor('volumen')}</label></div>
        </section>
        <div id="s-editor">
          <section role="tabpanel" aria-labelledby="s-tab0" id="s-panel0">
            ${sonidos.map((k,i)=>`<button data-voz="${k}" title="${i<8?'Mayús + '+(i+1):a.sonidos[k]}"><span>${String(i+1).padStart(2,'0')}</span>${onda(i)}<b>${a.sonidos[k]}</b></button>`).join('')}
            <div class="s-creditos"><b id="s-muestras">Piano de cola</b><span>Salamander Grand Piano · Alexander Holm</span><span><a href="https://github.com/sfzinstruments/SalamanderGrandPiano" target="_blank" rel="noopener noreferrer">Muestras</a> · <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener noreferrer">CC BY 3.0</a></span></div>
          </section>
          <section role="tabpanel" aria-labelledby="s-tab1" id="s-panel1" hidden>
            <div class="s-fila">${a.ritmos.map(([n],i)=>`<button data-ritmo="${i}">${n}</button>`).join('')}</div>
            <div class="s-patron">
              <label>Editar <select id="s-fila" aria-label="Pista del secuenciador">${a.pads.map((n,i)=>`<option value="${i}">${n}</option>`).join('')}</select></label>
              <button id="s-usar">${icono('play')} Tocar ritmo</button>
              <label>Swing ${rueda('swing')}${valor('swing')}</label>
            </div>
            <div id="s-celdas" role="group" aria-label="16 pasos del ritmo">${Array.from({length:16},(_,i)=>`<button data-paso="${i}">${i+1}</button>`).join('')}</div>
          </section>
          <section role="tabpanel" aria-labelledby="s-tab2" id="s-panel2" hidden>
            <label id="s-melodia">Sonido del disco <select id="s-solista">${sonidos.map(k=>`<option value="${k}">${a.sonidos[k]}</option>`).join('')}</select></label>
            ${Object.entries(a.pistas).map(([k,v])=>`<div class="s-canal" data-pista="${k}"><button data-mute="${k}" aria-label="Silenciar ${v.toLowerCase()}" title="Silenciar ${v.toLowerCase()}">${icono('volume-high')} ${v}</button>${rueda(k)}${valor(k)}</div>`).join('')}
          </section>
          <section role="tabpanel" aria-labelledby="s-tab3" id="s-panel3" hidden>
            ${Object.keys(fx).map(rotulo).join('')}
            <div class="s-afinacion">${pasos('tono')}${rotulo('afinacion')}
              ${boton('reset',icono('rotate-left')+' Restablecer','Restablecer efectos y afinación')}</div>
          </section>
          <section role="tabpanel" aria-labelledby="s-tab4" id="s-panel4" hidden>
            <div class="s-expresion">
              <label>Dinámica ${rueda('dinamica')}${valor('dinamica')}</label>
              <span>Más brillo, más fuerza</span>
            </div>
            <div class="s-partitura"><canvas aria-label="Notas del piano por mano, duración e intensidad"></canvas></div>
          </section>
        </div>
      </div>
      <div id="s-banda">
        <div id="s-tamano" role="group" aria-label="Tamaño del teclado">
          <span>Teclas</span>
          <button data-tamano="25" aria-label="25 teclas" aria-pressed="false">25</button>
          <button data-tamano="61" aria-label="61 teclas" aria-pressed="true">61</button>
        </div>
        ${pasos('octava')}
        <span id="s-extension"></span>
        <label>Pads <select id="s-modo" aria-label="Función de los pads"><option value="0">Percusión</option><option value="1">Sonidos</option><option value="2">Ritmos</option><option value="3">Silenciar</option></select></label>
        <span id="s-guia">${icono('hand-pointer')} Arrastra los mandos y la rueda de tono</span>
        <span id="s-estado" role="status" aria-live="polite"></span>
      </div>
    </div>
    <div id="s-instrumento" role="group" aria-label="Teclado de cinco octavas"></div>
    <p class="s-aviso" role="alert" hidden></p>
    <div id="s-teclas-ayuda" hidden>
      <div><h2>Atajos</h2>${boton('ocultar',icono('xmark'),'Cerrar atajos')}</div>
      <p><kbd>A W S E D F T G Y H U J K O L P Ñ</kbd> Primeras notas</p>
      <p><kbd>Z X C V B N M ,</kbd> Notas agudas</p>
      <p><kbd>1 – 8</kbd> Pads según su función</p>
      <p><kbd>Mayús + 1 – 8</kbd> Cambiar sonido</p>
      <p><kbd>− / +</kbd> Cambiar octava</p>
      <p>En el piano, <kbd>← →</kbd> cambian de nota y <kbd>↑ ↓</kbd> saltan una octava. Mantén <kbd>Intro</kbd> para tocar.</p>
      <p><kbd>Tab</kbd> Recorrer controles · <kbd>← →</kbd> Ajustar</p>
      <p><kbd>Espacio</kbd> Pausa / reanudar · <kbd>0</kbd> Parar y volver al inicio</p>
      <p><kbd>Intro</kbd> Activar control · <kbd>Esc</kbd> Volver</p>
      <p>En Notas, el brillo indica la fuerza de cada pulsación. Con Dinámica al 70 % suenan los matices de la partitura. Al 0 % todas las notas se pulsan con la misma fuerza y al 100 % el contraste es mayor.</p>
      <p>Bloody Tears · Kenichi Matsubara · Castlevania II. Arreglo de piano de <a href="https://ichigos.com/sheets/c#s3040" target="_blank" rel="noopener noreferrer" style="color:var(--hielo)">Sebastien Skaf</a> para uso no comercial.</p>
      <p>Passion · Hikaru Utada · Kingdom Hearts II. Transcripción de piano de <a href="https://ichigos.com/sheets/165" target="_blank" rel="noopener noreferrer" style="color:var(--hielo)">Andy Nguyen</a> para uso no comercial.</p>
      <p>Piano de cola · Salamander Grand Piano de Alexander Holm, vía Tone.js. Grabaciones ajustadas en tono, duración y dinámica bajo <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener noreferrer" style="color:var(--hielo)">CC BY 3.0</a>.</p>
    </div>`;
  document.body.append(pantalla);
  const $ = sel => pantalla.querySelector(sel);
  const todos = sel => [...pantalla.querySelectorAll(sel)];
  const zona = $('#s-instrumento'), estado = $('#s-estado'), fila = $('#s-fila'), modo = $('#s-modo');
  let seccion = 0, origen, ultimoValor, temporal, grafico, pendiente = true, ultimaToma = 0;
  const posiciones = [], manos = new Map(), arrastres = new Map();
  const cursor=$('#s-buscar');
  let buscando=false, segundo=0;
  const tiempo=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
  function posicion(s) {
    cursor.value=s;
    cursor.previousElementSibling.textContent=tiempo(s);
    cursor.style.setProperty('--pos',100*s/cursor.max+'%');
    cursor.setAttribute('aria-valuetext',tiempo(s));
  }
  cursor.oninput=()=>{buscando=true;posicion(+cursor.value)};
  cursor.onchange=()=>{const s=+cursor.value; buscando=false; a.buscar(s)};
  cursor.onpointercancel=()=>{buscando=false};

  function status(mensaje='') {
    estado.textContent = mensaje || a.sonidos[e.sonido];
    ultimoValor = mensaje; clearTimeout(temporal);
    if (mensaje) temporal=setTimeout(()=>status(),1800);
    dispatchEvent(new Event('oled'));
  }
  function pestaña(i, foco = false) {
    if (i>=numMenus()) i=0;
    seccion = i;
    todos('[role=tab]').forEach((el,j)=>{
      el.setAttribute('aria-selected',j===i); el.tabIndex = j===i?0:-1;
      $('#s-panel'+j).hidden = i!==j;
      if (foco && j===i) el.focus();
    });
    status();
  }
  function actualizaPatron() {
    todos('[data-paso]').forEach((el,i)=>{
      el.setAttribute('aria-label',`${a.pads[fila.value]}, paso ${i+1}`);
      el.setAttribute('aria-pressed',a.patron[fila.value][i]);
    });
  }
  function formato(id) {
    const v=e[id];
    switch(id) {
      case 'tono': case 'octava': return (v>0?'+':'')+v;
      case 'bend': case 'afinacion': return (v>0?'+':'')+v+' ct';
      case 'bpm': return String(+v.toFixed(2));
      default: return v+'%';
    }
  }
  function refresca(id) {
    if (!pantalla.open) return;
    if (!id || id==='octava' || id==='tono') rotulaNotas();
    if (!id) {
      const nombres = canales();
      Object.assign(etiquetas,nombres);
      $('#s-posicion').hidden=!a.esCancion;
      $('#s-tab4').hidden=!a.esCancion;
      if (seccion>=numMenus()) pestaña(0);
      cursor.setAttribute('aria-label','Posición en '+a.nombreDisco);
      $('#s-fuente').textContent=a.esCancion?a.discos[a.disco].obra:a.disco==='ritmo'?a.nombreDisco:'Acompañamiento';
      $('#s-panel2').classList.toggle('s-piano',a.esCancion);
      $('#s-melodia').hidden=!a.esCancion;
      for (const el of todos('[data-pista]')) {
        const k=el.dataset.pista, nombre=nombres[k];
        el.hidden=!nombre;
        if (!nombre) continue;
        const boton=el.querySelector('button');
        boton.lastChild.textContent=' '+nombre;
        boton.setAttribute('aria-label',boton.title='Silenciar '+nombre.toLowerCase());
        el.querySelector('input').setAttribute('aria-label',nombre);
        el.style.setProperty('--canal',a.colores[k]||'var(--letra)');
      }
      for (const el of todos('[data-leyenda]')) {
        const k=el.dataset.leyenda;
        el.hidden=!nombres[k];
        el.textContent=k==='teclas'?'Tú':nombres[k];
      }
      $('.s-aviso').hidden=!a.aviso;
      $('.s-aviso').textContent=a.aviso;
      cursor.max=a.duracion || 1;
      cursor.nextElementSibling.textContent=tiempo(Math.round(a.duracion));
      segundo=a.segundo;
      if (!buscando) posicion(segundo);
      const accion=a.on?'Pausa':a.pausado?'Reanudar':'Reproducir';
      const play=$('#s-play');
      play.innerHTML=icono(a.on?'pause':'play')+' '+accion;
      play.setAttribute('aria-label',accion);
      play.title=accion+' (Espacio)';
      play.setAttribute('aria-keyshortcuts','Space');
      $('#s-stop').setAttribute('aria-keyshortcuts','0');
      for (const id of Object.keys(a.discos)) {
        $('#s-disco').querySelector('[value="'+id+'"]').disabled = !a.disponible(id);
      }
      $('#s-disco').value = a.disco;
      $('#s-usar').innerHTML = a.disco==='ritmo' && a.on ? icono('pause')+' Pausar ritmo' : icono('play')+(a.disco==='ritmo' && a.pausado?' Reanudar ritmo':' Tocar ritmo');
      todos('[data-ritmo]').forEach((el,i)=>el.setAttribute('aria-pressed',a.disco==='ritmo' && i===a.ritmo));
      if (!a.on) { $('#s-nota').textContent = ''; todos('.s-ahora').forEach(el=>el.classList.remove('s-ahora')); }
      actualizaPatron(); rotulaPads();
    }
    if (!id || id==='sonido') {
      $('#s-voz').textContent = a.sonidos[e.sonido];
      todos('[data-voz]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.voz===e.sonido));
    }
    for (const el of todos(id ? '[data-param="'+id+'"]' : '[data-param]')) {
      const k=el.dataset.param;
      el.value = e[k]; el.setAttribute('aria-valuetext',formato(k));
      el.style.setProperty('--pos', (e[k]-Number(el.min))/(el.max-el.min)*100+'%');
    }
    for (const el of todos(id?'[data-valor="'+id+'"]':'[data-valor]')) el.textContent = formato(el.dataset.valor);
    for (const el of todos('[data-mute]')) {
      const mute = a.silencios.has(el.dataset.mute);
      el.setAttribute('aria-pressed',mute);
      el.firstElementChild.className='fa-solid fa-volume-'+(mute?'xmark':'high');
    }
    if (modo.value==='3') rotulaPads();
    if(id && Object.hasOwn(a.pistas,id) && a.silencios.has(id)) { status(etiquetas[id]+' · silencio'); return; }
    $('#s-solista').value=e.vozDisco;
    if (id==='vozDisco') status(a.sonidos[e.vozDisco]);
    else if (id!=='bend' || e.bend) status(id && id!=='sonido' ? etiquetas[id]+' '+formato(id) : '');
  }
  function elige(voz) {
    a.ajusta('sonido',voz);
    a.tocar(voz==='bajo'?48:60);
  }
  function base(i) {
    if (i===5) a.stop();
    a.ponRitmo(i);
    if(i!==5) a.play();
  }
  function pulsaPad(i) {
    if (modo.value==='1') elige(sonidos[i]);
    else if (modo.value==='2') {
      if (i<6) base(i);
      else if (i===6) a.alternar();
      else a.stop();
    } else if (modo.value==='3') {
      const k=Object.keys(canales())[i];
      if (k) a.silencia(k);
      else if (i===6) a.alternar();
      else if (i===7) a.stop();
    }
    else {
      a.pad(i);
      if (seccion===1) { fila.value=i; actualizaPatron(); }
    }
  }
  function informaPiano() {
    $('#s-muestras').textContent=a.cargando?'Cargando piano…':a.muestras?'Piano estéreo':'Piano sintetizado';
  }
  addEventListener('muestras',informaPiano);
  addEventListener('musica',()=>refresca());
  addEventListener('disco',()=>refresca());
  addEventListener('catalogo',()=>refresca());
  addEventListener('avisoAudio',()=>refresca());
  addEventListener('ajuste',ev=>refresca(ev.detail));
  const nota = m => nombres[(m+120)%12]+(Math.floor(m/12)-1);
  // Una misma tecla puede recibir notas de varias pistas y de la mano al mismo tiempo.
  const luces = new Map();
  function ilumina(n) {
    const el = teclado.get(n);
    if (!el) return;
    const activas = [...(luces.get(n)?.values() || [])];
    const franjas = activas.map(l => l.color);
    const fuerza = a.mantenida(n) ? 1 : Math.max(0,...activas.map(l=>l.velocidad));
    if (a.mantenida(n)) franjas.push(a.colores?.teclas || '#fff478');
    el.classList.toggle('s-tocada', franjas.length>0);
    if (!franjas.length) return;
    el.style.setProperty('--luz',franjas.at(-1));
    el.style.setProperty('--fuerza',Math.min(1,.22 + fuerza*.97));
    el.style.setProperty('--barra',(2+fuerza*13)+'%');
    el.style.setProperty('--halo',(3+fuerza*19)+'px');
    const tramo=100/franjas.length;
    const colores=franjas.map((c,i)=>`${c} ${tramo*i}% ${tramo*(i+1)}%`);
    el.style.setProperty('--led',`linear-gradient(90deg,${colores.join(',')})`);
  }
  function enciende(m, d) {
    if (!d.mano) {
      // La octava desplaza solo la mano. Mantén la altura real de la pista
      // en el rango visible siempre que quepa en él.
      m-=e.octava*12;
      while (m<(amplio?36:48)) m+=12;
      while (m>(amplio?96:72)) m-=12;
    }
    if (!teclado.has(m)) return;
    if (!d.mano) {
      const pista = d.pista || 'melodia';
      if (!luces.has(m)) luces.set(m,new Map());
      const pila=luces.get(m);
      clearTimeout(pila.get(pista)?.timer);
      const timer=setTimeout(()=>{
        pila.delete(pista);
        if (!pila.size) luces.delete(m);
        ilumina(m);
      },(d.dur||.16)*1000);
      pila.set(pista,{timer,velocidad:d.velocidad ?? .75,color:a.colores?.[pista] || '#00dcff'});
    }
    ilumina(m);
  }
  function apagaDisco() {
    for (const [n,pila] of luces) {
      for (const luz of pila.values()) clearTimeout(luz.timer);
      luces.delete(n);
      ilumina(n);
    }
  }
  addEventListener('musica',()=>{ if (!a.on) apagaDisco(); });
  addEventListener('golpe',({detail:d})=>{
    if (d.segundo!==undefined) segundo=d.segundo;
    if (!pantalla.open) return;
    if (d.paso !== undefined) {
      if (!buscando && a.esCancion) posicion(segundo);
      $('.s-ahora')?.classList.remove('s-ahora');
      $(`[data-paso="${d.paso}"]`).classList.add('s-ahora');
    }
    if (d.mano && d.notas) $('#s-nota').textContent=nota(d.notas[0]+e.octava*12+e.tono);
    else if (d.notas && a.esCancion) {
      const texto=$('#s-nota');
      texto.textContent=nota(d.notas[0]+e.tono)+' · '+Math.round(d.velocidad*127);
      texto.style.color=a.colores[d.pista];
    } else if (d.pista==='melodia') $('#s-nota').textContent=nota(d.notas[0]+e.tono);
    d.notas?.forEach(n=>enciende(n,d));
    if (d.pad!==undefined) {
      const el=$(`[data-pad="${d.pad}"]`);
      if (!el) return;
      clearTimeout(el.apaga); el.classList.add('s-tocada');
      el.apaga=setTimeout(()=>el.classList.remove('s-tocada'),(d.dur||.16)*1000);
    }
  });
  addEventListener('soltar',({detail:n})=>ilumina(n));
  // Cada zona accesible se proyecta sobre el control físico correspondiente.
  function control(html,x,y,z,w,h) {
    zona.insertAdjacentHTML('beforeend',html);
    posiciones.push({el:zona.lastElementChild,x,y,z,w,h});
  }
  const mandos = ['volumen','filtro','reverb','eco'];
  // Límites del recorte de la carcasa en las coordenadas del modelo 3D.
  const hueco = Object.freeze({izq:-1.38, der:3.04, atras:-.285, frente:.933, alto:.305});
  const lecho=document.createElement('div');
  lecho.id='s-lecho';
  lecho.innerHTML='<div id="s-marco" aria-hidden="true"></div>';
  const marco=lecho.firstElementChild;
  mandos.forEach((id,i)=>control(rueda(id,'s-mando'),-2.862+i*.377,.435,-.589,.35,.42));
  control(rueda('bend','s-mando'),-1.08,.46,-.662,.45,.58);
  control(boton('oled','Menú','Siguiente menú del sintetizador'),.31,.346,-.615,1.66,.44);
  for (let i=0;i<8;i++)
    control(`<button data-pad="${i}">${i+1}</button>`,-2.862+i%4*.377,.39,-.013+Math.floor(i/4)*.414,.334,.36);
  for (let i=0;i<4;i++)
    control(`<button data-fn="${i}" aria-label="${menus[i]}">${['VOZ','RIT','MIX','FX'][i]}</button>`,-2.862+i*.377,.344,.756,.32,.18);
  zona.append(lecho);
  const teclado = new Map();
  let amplio = true, seleccion = 60;
  for (let n=36; n<=96; n++) {
    const negra=nombres[n%12].includes('♯'), letra=teclas[n-48]?.toUpperCase() || '';
    const el=document.createElement('button');
    el.type='button'; el.dataset.nota=n;
    el.className=negra?'s-negra':'s-blanca';
    el.innerHTML=`<span>${letra}</span><small></small>`;
    el.tabIndex=n===seleccion?0:-1;
    lecho.append(el);
    teclado.set(n,el);
  }
  function rotulaNotas() {
    const cambio = 12*e.octava + e.tono;
    const inicio = (amplio?36:48) + cambio, fin = (amplio?96:72) + cambio;
    const rango = nota(inicio)+' – '+nota(fin);
    $('#s-extension').textContent=rango;
    zona.setAttribute('aria-label',`Piano de ${amplio?61:25} teclas, ${rango}`);
    for (const [n,el] of teclado) {
      const nombre=nota(n+cambio), letra=el.firstChild.textContent;
      el.hidden=!amplio && (n<48 || n>72);
      el.setAttribute('aria-label',nombre+(letra?', '+letra:''));
      el.title=nombre;
      el.lastChild.textContent=n%12===0?nombre:'';
    }
    const [min,max]=a.rango.octava;
    $('[data-menos=octava]').disabled=e.octava<=min;
    $('[data-mas=octava]').disabled=e.octava>=max;
  }
  function eligeTecla(n) {
    teclado.get(seleccion).tabIndex=-1;
    seleccion=n;
    teclado.get(n).tabIndex=0;
  }
  function tamano(grande) {
    if (amplio!==grande) { libera(); apagaDisco(); }
    amplio=grande;
    pantalla.classList.toggle('s-61',amplio);
    marco.hidden=!amplio;
    if (!amplio && (seleccion<48 || seleccion>72)) eligeTecla(60);
    for (const b of todos('[data-tamano]')) b.setAttribute('aria-pressed',+b.dataset.tamano===(amplio?61:25));
    rotulaNotas(); recoloca();
  }
  for (const b of todos('[data-tamano]')) b.onclick=()=>tamano(+b.dataset.tamano===61);
  tamano(true);
  const situar = (el,x,y,w,h) => Object.assign(el.style,
    {left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
  // Divide entre Mi4 y Fa4 en vertical para no cortar un grupo de negras.
  function hilera(primera,ultima,x,y,w,h) {
    const paso=w/(ultima===64 ? 17 : primera===65 ? 19 : 36);
    let b=0;
    for (let n=primera; n<=ultima; n++) {
      const el=teclado.get(n), negra=el.classList.contains('s-negra');
      const ancho=paso*(negra?.62:1);
      situar(el,x+paso*b-(negra?ancho/2:0),y,ancho,h*(negra?.61:1));
      if (!negra) b++;
    }
  }
  function rotulaPads() {
    const transporte = [a.on?'Pausa':a.pausado?'Reanudar':'Tocar','Parar'];
    const pistas=canales();
    todos('[data-pad]').forEach((el,i)=>{
      const nombre = modo.value==='0'?a.pads[i]:modo.value==='1'?a.sonidos[sonidos[i]]:
        (modo.value==='3'?Object.values(pistas)[i]:a.ritmos[i]?.[0]) || transporte[i-6] || '—';
      el.disabled=nombre==='—';
      el.title=nombre; el.setAttribute('aria-label',`${i+1} · ${nombre}`);
      el.classList.toggle('s-silencio',modo.value==='3' && a.silencios.has(Object.keys(pistas)[i]));
      el.innerHTML=`${i+1}<small>${nombre}</small>`;
    });
  }
  rotulaPads();
  function coloca(proyecta,moviendo) {
    if (!pendiente && !moviendo) return;
    const rect=zona.getBoundingClientRect();
    function proyectado(el,x,y,z,w,h) {
      const y0=proyecta(x,y,z-h/2)[1], y1=proyecta(x,y,z+h/2)[1];
      const [cx,cy]=proyecta(x,y,z);
      const ancho=proyecta(x+w/2,y,z)[0]-proyecta(x-w/2,y,z)[0];
      situar(el,cx-rect.left-ancho/2,cy-rect.top-(y1-y0)/2,ancho,y1-y0);
    }
    for (const {el,x,y,z,w,h} of posiciones) proyectado(el,x,y,z,w,h);
    const {izq,der,atras,frente,alto}=hueco;
    const [x0,y0]=proyecta(izq,alto,atras);
    const [x1]=proyecta(der,alto,atras);
    const [x2,y2]=proyecta(izq,alto,frente);
    const [x3]=proyecta(der,alto,frente);
    const y=y0-rect.top, w=x1-x0, h=y2-y0, delante=x3-x2;
    const compacto=amplio && delante<680;
    zona.classList.toggle('s-compacto',compacto);
    if (compacto) {
      // Pantallas estrechas: pads en una sola fila por encima de las notas.
      const ancho=rect.width, alto=rect.height-y;
      const tam=Math.min(46,alto*.22), fila=ancho/12;
      situar(marco,0,y,ancho,alto);
      for (const {el} of posiciones) {
        const i=el.hasAttribute('data-pad') ? +el.dataset.pad : 8+Number(el.dataset.fn);
        if (Number.isFinite(i)) situar(el,fila*i+1,y+2,fila-2,tam-2);
      }
      const inicio=y+tam+4, fondo=alto-tam-8;
      if (ancho>=700 || fondo<90) hilera(36,96,3,inicio,ancho-6,fondo);
      else {
        const altoFila=(fondo-5)/2;
        hilera(36,64,3,inicio,ancho-6,altoFila);
        hilera(65,96,3,inicio+altoFila+5,ancho-6,altoFila);
      }
    } else if (amplio) {
      // Proyecta el marco, las teclas y sus áreas de pulsación sobre el mismo
      // plano. El borde delantero es más ancho por la perspectiva de la cámara.
      const q=w/delante;
      situar(lecho,x0-rect.left,y,w,h);
      lecho.style.transform=`matrix3d(1,0,0,0,${(x2-x0)*q/h},${q},0,${(q-1)/h},0,0,1,0,0,0,0,1)`;
      situar(marco,0,0,w,h);
      hilera(36,96,3,3,w-6,h-7);
    } else {
      let blanca=0;
      for (let n=48;n<=72;n++) {
        const el=teclado.get(n), negra=el.classList.contains('s-negra');
        const x=-1.345+(blanca+(negra?0:.5))*.29;
        proyectado(el,x,negra?.408:.326,negra?.1:.34,negra?.168:.29,negra?.68:1.16);
        if (!negra) blanca++;
      }
    }
    zona.style.setProperty('--u',((proyecta(1,.32,0)[0]-proyecta(0,.32,0)[0])/100)+'px');
    pendiente=moviendo;
    zona.classList.toggle('s-lista',!moviendo);
  }
  function recoloca() {
    pendiente=true;
    if (!window.__3d && pantalla.open) {
      const r=zona.getBoundingClientRect(), k=Math.min(r.width/6.4,r.height/2.1);
      coloca((x,y,z)=>[r.left+r.width/2+x*k,r.top+r.height/2+z*k],false);
    }
  }
  new ResizeObserver(recoloca).observe(zona);
  addEventListener('resize',recoloca);
  function libera() {
    buscando=false; manos.clear(); arrastres.clear(); a.libera();
  }
  // Un único tabulador da acceso al piano completo. Las flechas no alteran
  // la octava del instrumento y tampoco dejan notas sostenidas al salir.
  zona.addEventListener('focusin',ev=>{
    if (ev.target.hasAttribute('data-nota')) eligeTecla(+ev.target.dataset.nota);
  });
  zona.addEventListener('keydown',ev=>{
    if (!ev.target.hasAttribute('data-nota') || ev.altKey || ev.metaKey || ev.ctrlKey) return;
    const n=+ev.target.dataset.nota, min=amplio?36:48, max=amplio?96:72;
    const destino={ArrowRight:n+1,ArrowLeft:n-1,ArrowUp:n+12,ArrowDown:n-12,Home:min,End:max}[ev.key];
    if (destino!==undefined) {
      ev.preventDefault();
      teclado.get(Math.max(min,Math.min(max,destino))).focus({preventScroll:true});
    } else if (ev.key==='Enter') {
      ev.preventDefault();
      if (!ev.repeat) a.pulsar(n,ev.code||ev.key);
    }
  });
  function gesto(ev) {
    const id=ev.pointerId;
    const el=document.elementFromPoint(ev.clientX,ev.clientY)?.closest('[data-nota],[data-pad]');
    if (manos.get(id)===el) return;
    a.suelta(id); manos.set(id,el);
    if (!el) return;
    if (el.hasAttribute('data-pad')) pulsaPad(+el.dataset.pad);
    else a.pulsar(+el.dataset.nota,id);
  }
  zona.addEventListener('pointerdown',ev=>{
    if(ev.button!==0) return;
    const el=ev.target.closest('button,input');
    if(!el) return;
    const k=el.dataset.param;
    if(k) {
      ev.preventDefault(); el.focus({preventScroll:true});
      arrastres.set(ev.pointerId,{x:ev.clientX,y:ev.clientY,v:e[k],k});
    } else if (el.matches('[data-nota],[data-pad]')) {
      ev.preventDefault(); manos.set(ev.pointerId,null); gesto(ev);
    } else return;
    zona.setPointerCapture(ev.pointerId);
  });
  zona.addEventListener('pointermove',ev=>{
    const d=arrastres.get(ev.pointerId);
    if (d) a.ajusta(d.k,d.v+(d.y-ev.clientY+(d.k==='bend'?0:ev.clientX-d.x))*(d.k==='bend'?3:.75));
    else if (manos.has(ev.pointerId)) gesto(ev);
  });
  for (const ev of ['pointerup','pointercancel','lostpointercapture']) zona.addEventListener(ev,event=>{
    const id=event.pointerId;
    if (arrastres.get(id)?.k==='bend') a.ajusta('bend',0);
    arrastres.delete(id); manos.delete(id); a.suelta(id);
  });
  zona.addEventListener('wheel',ev=>{
    const k=ev.target.dataset.param;
    if (!k || k==='bend') return;
    ev.preventDefault(); a.ajusta(k,e[k]-Math.sign(ev.deltaY)*3);
  },{passive:false});
  for (const el of todos('.s-mando')) el.title=etiquetas[el.dataset.param];

  $('#s-disco').onchange=ev=>a.ponDisco(ev.target.value);
  $('#s-solista').onchange=ev=>a.ajusta('vozDisco',ev.target.value);
  $('#s-play').onclick=()=>a.alternar();
  $('#s-stop').onclick=()=>a.stop();
  $('#s-usar').onclick=()=>{
    if(a.disco==='ritmo') a.alternar();
    else { a.ponDisco('ritmo'); a.play(); }
  };
  $('#s-reset').onclick=()=>{
    for(const [k,v] of Object.entries({filtro:97,reverb:23,eco:0,chorus:0,afinacion:0,tono:0})) a.ajusta(k,v);
    status('Efectos restablecidos');
  };
  modo.onchange=()=>{rotulaPads(); status('Pads · '+modo.selectedOptions[0].textContent)};
  fila.onchange=actualizaPatron;
  $('#s-oled').onclick=()=>pestaña((seccion+1)%numMenus());
  pantalla.addEventListener('input',ev=>{
    const el=ev.target;
    if(el.dataset.param) a.ajusta(el.dataset.param,+el.value);
  });
  pantalla.addEventListener('click',ev=>{
    const el=ev.target.closest('button');
    if(!el) return;
    const d=el.dataset;
    if(d.voz) elige(d.voz);
    if(d.mute) a.silencia(d.mute);
    if(d.ritmo!=null) base(+d.ritmo);
    if(d.tab!=null || d.fn!=null) pestaña(Number(d.tab??d.fn));
    if(d.mas || d.menos) {
      const k=d.mas||d.menos; a.ajusta(k,Math.round(e[k])+(d.mas?1:-1));
    }
    if(d.paso!=null) {
      const p=a.patron[fila.value]; p[d.paso]=!p[d.paso];
      if(p[d.paso] && !a.on) a.pad(+fila.value);
      actualizaPatron();
    }
    if(ev.detail===0 && d.nota!=null) a.tocar(+d.nota);
    if(ev.detail===0 && d.pad!=null) pulsaPad(+d.pad);
  });
  const ayuda = $('#s-teclas-ayuda');
  function atajos(on) {
    ayuda.hidden=!on; $('#s-consola').inert=zona.inert=on;
    $(on?'#s-ocultar':'#s-ayuda').focus();
  }
  $('#s-ayuda').onclick=()=>atajos(true);
  $('#s-ocultar').onclick=()=>atajos(false);
  function cerrar() {
    if(!ayuda.hidden) { atajos(false); return; }
    libera(); apagaDisco(); pantalla.close(); cancelAnimationFrame(grafico);
    document.body.classList.remove('en-sinte');
    dispatchEvent(new Event('estudio')); dispatchEvent(new Event('oled'));
    origen?.focus({preventScroll:true});
  }
  $('#s-salir').onclick=cerrar;
  pantalla.oncancel=ev=>{ev.preventDefault();cerrar()};
  // Las dos manos conservan la altura escrita, incluso fuera del teclado
  // manual. La barra llega a la línea al atacar y acaba al levantar el dedo.
  const rollo = $('.s-partitura canvas');
  const columnas = new Map();
  let blancas=0;
  for (let n=24; n<=96; n++) {
    const negra = nombres[n%12].includes('♯');
    columnas.set(n,{negra,centro:negra?blancas:blancas+.5});
    if (!negra) blancas++;
  }
  function dibujaNotas() {
    const w=rollo.clientWidth, h=rollo.clientHeight;
    if (!w || !h) return;
    const px=Math.min(2,window.devicePixelRatio || 1);
    if (rollo.width!==Math.round(w*px) || rollo.height!==Math.round(h*px)) {
      rollo.width=Math.round(w*px); rollo.height=Math.round(h*px);
    }
    const ctx=rollo.getContext('2d');
    ctx.setTransform(px,0,0,px,0,0);
    ctx.clearRect(0,0,w,h);
    const tecla=w/blancas, base=h-Math.min(42,h*.21);
    const ahora=buscando ? +cursor.value : a.segundo;
    const ventana=h<155?1.9:3.1;
    const escala=base/ventana;
    const nivel=new Map();
    const caja=(x,y,ancho,alto,r)=>{ctx.beginPath();ctx.roundRect(x,y,ancho,alto,r);ctx.fill()};
    // Referencias de octava y de tiempo.
    for (const [m,{centro,negra}] of columnas) {
      ctx.fillStyle=negra?'#0002':'#91c7ff26';
      if (negra || m%12===0) ctx.fillRect((centro-(negra?.3:.5))*tecla,0,negra?.6*tecla:1,base);
    }
    ctx.fillStyle='#87abdc22';
    for (let t=Math.ceil(ahora*2)/2;t<ahora+ventana;t+=.5) ctx.fillRect(0,base-(t-ahora)*escala,w,1);
    for (const ev of a.notas) {
      const dt=ev.inicio-ahora;
      if (dt>ventana) break;
      if (dt+ev.dedo<=0 || a.silencios.has(ev.k)) continue;
      const {negra,centro}=columnas.get(ev.n);
      const fuerza=a.fuerza(ev.v), color=a.colores[ev.k];
      const ancho=tecla*(negra?.53:.79);
      const x=centro*tecla-ancho/2, y=Math.max(0,base-(dt+ev.dedo)*escala);
      const alto=Math.min(base-y,Math.max(3,base-dt*escala-y-1.6));
      ctx.globalAlpha=Math.min(1,.17+fuerza);
      ctx.fillStyle=color;
      caja(x,y,ancho,alto,Math.min(3,ancho*.35));
      ctx.fillStyle='#ffffff63';
      caja(x,y,ancho,Math.min(1.5,alto),1);
      if (dt<=0) nivel.set(ev.n,{color,fuerza});
    }
    ctx.globalAlpha=1;
    ctx.fillStyle='#72b5da';
    ctx.fillRect(0,base-1,w,1);
    for (const negra of [false,true]) {
      for (const [n,col] of columnas) {
        if (negra!==col.negra) continue;
        const x=col.centro*tecla, ancho=(negra?.59:1)*tecla;
        const alto=(h-base)*(negra?.62:1), encendida=nivel.get(n);
        ctx.fillStyle=negra?'#101b33':'#d6e5f7';
        caja(x-ancho/2+.5,base,ancho-1,alto,1.3);
        if (encendida) {
          ctx.fillStyle=ctx.shadowColor=encendida.color;
          ctx.shadowBlur=18*px*encendida.fuerza;
          ctx.globalAlpha=Math.min(1,.4+encendida.fuerza);
          caja(x-ancho/2+.5,base,ancho-1,alto,1.3);
          ctx.shadowBlur=0;ctx.globalAlpha=1;
        }
        if (n%12===0 && tecla>12 && alto>23) {
          ctx.fillStyle='#233853';ctx.font='bold 9px Inter,sans-serif';ctx.textAlign='center';
          ctx.fillText('C'+(n/12-1),x,h-3);
        }
      }
    }
  }
  function dibuja(t) {
    grafico=requestAnimationFrame(dibuja);
    if(t-ultimaToma<(seccion===4?16:45)) return;
    ultimaToma=t;
    if (seccion===4) dibujaNotas();
    const c=$('#s-display canvas'),ctx=c.getContext('2d'),niv=a.niveles();
    ctx.clearRect(0,0,c.width,c.height);
    const grad=ctx.createLinearGradient(0,0,840,0);
    grad.addColorStop(0,'#68eaff'); grad.addColorStop(1,'#b495ff'); ctx.fillStyle=grad;
    const f=sonidos.indexOf(e.sonido)+1;
    for(let i=0;i<105;i++){
      const n=Math.abs(i-52), v=(niv?.[Math.floor(n*n/54)]||0)/255;
      const h=3+Math.max((11+15*Math.cos(i*.19+f)**2)*Math.sin(i*.084*f)**2,119*v*v);
      ctx.fillRect(i*8,(132-h)/2,4.7,h);
    }
  }
  function abrir(el) {
    if(pantalla.open) return;
    origen=el||document.activeElement;
    if (UI.abierto) { UI.cerrar(); origen=document.activeElement; }
    document.body.classList.add('en-sinte');
    if (e.sonido==='cola') a.preparaPiano();
    informaPiano();
    pantalla.showModal(); zona.classList.remove('s-lista');
    pestaña(a.on && a.esCancion ? 4 : seccion,true); refresca(); recoloca();
    dispatchEvent(new Event('estudio')); grafico=requestAnimationFrame(dibuja);
  }
  document.addEventListener('click',ev=>{
    const el=ev.target.closest('[data-sinte]'); if(el) abrir(el);
  });
  addEventListener('keydown',ev=>{
    if(ev.ctrlKey||ev.altKey||ev.metaKey||!ayuda.hidden) return;
    const k=ev.key;
    if (pantalla.open) {
      if(k===' ' || k==='0') {
        ev.preventDefault();
        if(!ev.repeat) k==='0'?a.stop():a.alternar();
        return;
      }
      if(ev.target.matches('[role=tab]') && ['ArrowLeft','ArrowRight','Home','End'].includes(k)) {
        ev.preventDefault(); pestaña(k==='Home'?0:k==='End'?numMenus()-1:(seccion+(k==='ArrowLeft'?-1:1)+numMenus())%numMenus(),true);return;
      }
      if(ev.target.dataset.param==='bend' && k.startsWith('Arrow')) {
        ev.preventDefault(); a.ajusta('bend',e.bend+(k==='ArrowUp'||k==='ArrowRight'?25:-25));return;
      }
      if (ev.target.tagName==='SELECT' && !ev.shiftKey && !/^Digit[1-8]$/.test(ev.code) && k!=='-' && k!=='+') return;
      if(k==='-'||k==='+') { ev.preventDefault(); if(!ev.repeat) a.ajusta('octava',e.octava+(k==='+'?1:-1));return; }
    } else if (ev.target.matches('input,textarea,select')) return;
    if(ev.repeat) return;
    const i=teclas.indexOf(k.toLowerCase()), num=/^Digit[1-8]$/.test(ev.code)?Number(ev.code.slice(5))-1:-1;
    if (num!==-1) {
      ev.preventDefault();
      if (!pantalla.open) a.pad(num);
      else if(ev.shiftKey) elige(sonidos[num]);
      else pulsaPad(num);
    } else if (i!==-1 && k.length===1) a.pulsar(48+i,ev.code||k);
  });
  addEventListener('keyup',ev=>{
    a.suelta(ev.code||ev.key);
    if(ev.key.startsWith('Arrow') && e.bend) a.ajusta('bend',0);
  });
  addEventListener('blur',libera);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)libera()});
  return {
    abrir,cerrar,zona,coloca,hueco,
    get teclasAmpliadas(){return pantalla.open && amplio && zona.classList.contains('s-lista')},
    get abierto(){return pantalla.open},
    get pantalla(){return [menus[seccion],ultimoValor || [a.sonidos[e.sonido],a.nombreDisco,'Vol. '+e.volumen+'%', 'Reverb '+e.reverb+'%',a.nombreDisco][seccion]]}
  };
})();
