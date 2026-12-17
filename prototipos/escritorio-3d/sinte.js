/* El diálogo coloca controles accesibles sobre el teclado de la escena. */
window.SINTE = (() => {
  'use strict';
  const a = AUDIO, e = a.estado, sonidos = Object.keys(a.sonidos);
  const teclas = 'awsedftgyhujkolpñzxcvbnm,';
  const nombres = ['Do','Do♯','Re','Re♯','Mi','Fa','Fa♯','Sol','Sol♯','La','La♯','Si'];
  const menus = ['Sonidos','Ritmos','Mezcla','Efectos'];
  const fx = {filtro:'Filtro', reverb:'Reverb', eco:'Eco', chorus:'Chorus'};
  const etiquetas = {...fx,...a.pistas, original:'Grabación', tono:'Transporte', octava:'Octava', afinacion:'Afinación', bend:'Pitch bend', volumen:'Volumen', swing:'Swing', bpm:'Tempo'};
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
  const menu = (i) => `<button role="tab" id="s-tab${i}" aria-controls="s-panel${i}" data-tab="${i}">${icono(['wave-square','drum','sliders','wand-magic-sparkles'][i])}${menus[i]}</button>`;
  function onda(i) {
    let puntos = '';
    for (let x=0;x<=100;x++) {
      const t=x*.17;
      const y=[Math.sin(t)*Math.exp(-x*.015)+.25*Math.sin(3*t),Math.sin(t+.9*Math.sin(2*t)),
        .74*Math.sin(t+.38*Math.cos(4*t)),.87*Math.sin(t)*Math.exp(-(x%36)*.055),
        .49*Math.sin(t*2)+.32*Math.sin(t*2.35)+.16*Math.sin(t*4),
        Math.cos(.55*t)*Math.sin(2.4*t),.83*Math.tanh(2.8*Math.sin(.73*t)),
        Math.sin(t*1.6)*Math.exp(-(x%29)*.08)][i];
      puntos+=x+','+(13-y*10).toFixed(1)+' ';
    }
    return `<svg viewBox="0 0 101 26" aria-hidden="true"><polyline points="${puntos}" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>`;
  }
  pantalla.innerHTML = `
    <div id="s-consola">
      <div class="s-cab">
        ${boton('salir',icono('arrow-left')+'<span>Escritorio</span>','Volver al escritorio (Esc)')}
        <div class="s-tabs" role="tablist" aria-label="Menú del sintetizador">${menus.map((_,i)=>menu(i)).join('')}</div>
        ${boton('ayuda',icono('keyboard')+'<span>Atajos</span>','Ver atajos del teclado')}
      </div>
      <div id="s-trabajo">
        <section id="s-transporte" aria-label="Reproducción">
          <div class="s-track">
            ${boton('play',icono('play'),'Reproducir')}
            <label><span id="s-fuente">Original con voz</span><select id="s-disco" aria-label="Acompañamiento">
              <option value="original">Borrowed Colors</option><option value="borrowed">Versión sinte</option><option value="lofi">Lo-fi</option><option value="ritmo">Mi ritmo</option>
            </select></label>
          </div>
          <div id="s-display">
            <canvas width="840" height="132" aria-hidden="true"></canvas>
            <div><b id="s-voz"></b><span id="s-nota"></span></div>
          </div>
          <label id="s-posicion"><span>0:00</span><input id="s-buscar" type="range" min="0" max="269" value="0" step=".1" aria-label="Posición en Borrowed Colors"><span>4:29</span></label>
          <div class="s-linea">${pasos('bpm')}<label>${icono('volume-high')}${rueda('volumen')}${valor('volumen')}</label></div>
        </section>
        <div id="s-editor">
          <section role="tabpanel" aria-labelledby="s-tab0" id="s-panel0">
            ${sonidos.map((k,i)=>`<button data-voz="${k}" title="Mayús + ${i+1}"><span>0${i+1}</span>${onda(i)}<b>${a.sonidos[k]}</b></button>`).join('')}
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
            <div id="s-mezcla-original">
              <span>El original incluye voz y música. Para editar cada pista, cambia a la versión instrumental.</span>
              <button id="s-editar-disco">Usar sintetizador</button>
            </div>
            <label id="s-melodia">Melodía del disco <select id="s-solista">${sonidos.map(k=>`<option value="${k}">${a.sonidos[k]}</option>`).join('')}</select></label>
            ${Object.entries({original:'Grabación',...a.pistas}).map(([k,v])=>`<div class="s-canal" data-pista="${k}"><button data-mute="${k}" aria-label="Silenciar ${v.toLowerCase()}" title="Silenciar ${v.toLowerCase()}">${icono('volume-high')} ${v}</button>${rueda(k)}${valor(k)}</div>`).join('')}
          </section>
          <section role="tabpanel" aria-labelledby="s-tab3" id="s-panel3" hidden>
            ${Object.keys(fx).map(rotulo).join('')}
            <div class="s-afinacion">${pasos('tono')}${rotulo('afinacion')}
              ${boton('reset',icono('rotate-left')+' Restablecer','Restablecer efectos y afinación')}</div>
          </section>
        </div>
      </div>
      <div id="s-banda">
        ${pasos('octava')}
        <label>Pads <select id="s-modo" aria-label="Función de los pads"><option value="0">Percusión</option><option value="1">Sonidos</option><option value="2">Ritmos</option><option value="3">Silenciar</option></select></label>
        <span id="s-guia">${icono('hand-pointer')} Arrastra los mandos y la rueda de tono</span>
        <span id="s-estado" role="status" aria-live="polite"></span>
      </div>
    </div>
    <div id="s-instrumento" role="group" aria-label="Instrumento de dos octavas"></div>
    <p class="s-aviso" role="alert" hidden></p>
    <div id="s-teclas-ayuda" hidden>
      <div><h2>Atajos</h2>${boton('ocultar',icono('xmark'),'Cerrar atajos')}</div>
      <p><kbd>A W S E D F T G Y H U J K O L P Ñ</kbd> Primeras notas</p>
      <p><kbd>Z X C V B N M ,</kbd> Notas agudas</p>
      <p><kbd>1 – 8</kbd> Pads según su función</p>
      <p><kbd>Mayús + 1 – 8</kbd> Cambiar sonido</p>
      <p><kbd>− / +</kbd> Cambiar octava</p>
      <p><kbd>Tab</kbd> Recorrer controles · <kbd>← →</kbd> Ajustar</p>
      <p><kbd>Espacio</kbd> Activar control · <kbd>Esc</kbd> Volver</p>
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
    if (!id) {
      const original=a.disco==='original';
      $('#s-posicion').hidden=!a.esCancion;
      $('#s-fuente').textContent=original?'Original con voz':a.esCancion?'Borrowed Colors':'Acompañamiento';
      $('#s-panel2').classList.toggle('s-original',original);
      $('#s-mezcla-original').hidden=!original;
      $('#s-melodia').hidden=original;
      $('#s-editar-disco').disabled=!a.hayCancion;
      for (const el of todos('[data-pista]')) {
        const k=el.dataset.pista;
        el.hidden=original ? !['original','teclas','pads'].includes(k) : k==='original';
      }
      $('.s-aviso').hidden=!a.aviso;
      $('.s-aviso').textContent=a.aviso;
      if(original && modo.value==='3') {modo.value='0';rotulaPads()}
      modo.options[3].disabled=original;
      cursor.max=a.duracion || 1;
      cursor.nextElementSibling.textContent=tiempo(Math.round(a.duracion));
      if (!a.on) segundo=0;
      if (!buscando) posicion(segundo);
      $('#s-play').innerHTML = icono(a.on?'stop':'play');
      $('#s-play').setAttribute('aria-label',a.on?'Parar':'Reproducir');
      $('#s-play').title = a.on?'Parar':'Reproducir';
      $('#s-disco').options[1].disabled = !a.hayCancion;
      $('#s-disco').value = a.disco;
      $('#s-usar').innerHTML = a.disco==='ritmo' && a.on ? icono('stop')+' Parar ritmo' : icono('play')+' Tocar ritmo';
      todos('[data-ritmo]').forEach((el,i)=>el.setAttribute('aria-pressed',a.disco==='ritmo' && i===a.ritmo));
      if (!a.on) { $('#s-nota').textContent = ''; todos('.s-ahora').forEach(el=>el.classList.remove('s-ahora')); }
      actualizaPatron();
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
  function base(i) { a.ponRitmo(i); if(i!==5) a.play(); }
  function pulsaPad(i) {
    if (modo.value==='1') elige(sonidos[i]);
    else if (modo.value==='2') {
      if (i<6) base(i);
      else if (i===6) a.alternar();
      else a.stop();
    } else if (modo.value==='3') a.silencia(Object.keys(a.pistas)[i]);
    else {
      a.pad(i);
      if (seccion===1) { fila.value=i; actualizaPatron(); }
    }
  }
  addEventListener('musica',()=>{if(!a.on)segundo=0;refresca()});
  addEventListener('disco',()=>refresca());
  addEventListener('avisoAudio',()=>refresca());
  addEventListener('ajuste',ev=>refresca(ev.detail));
  const nota = m => nombres[(m+120)%12]+(Math.floor(m/12)-1);
  addEventListener('golpe',({detail:d})=>{
    if (d.segundo!==undefined) segundo=d.segundo;
    if (!pantalla.open) return;
    if (d.paso !== undefined) {
      if (!buscando && a.esCancion) posicion(segundo);
      $('.s-ahora')?.classList.remove('s-ahora');
      $(`[data-paso="${d.paso}"]`).classList.add('s-ahora');
    }
    if (d.acorde || d.mano && d.notas) $('#s-nota').textContent=d.acorde || nota(d.notas[0]+e.octava*12+e.tono);
    for (const el of d.notas?.map(n=>$(`[data-nota="${n}"]`)) || (d.pad!==undefined?[$(`[data-pad="${d.pad}"]`)]:[])) {
      if (!el) continue;
      clearTimeout(el.apaga); el.classList.add('s-tocada');
      if (!d.sostenida) el.apaga=setTimeout(()=>{if(!a.mantenida(+el.dataset.nota))el.classList.remove('s-tocada')},(d.dur||.16)*1000);
    }
  });
  addEventListener('soltar',({detail:n})=>{if(!a.mantenida(n))$(`[data-nota="${n}"]`)?.classList.remove('s-tocada')});
  // Cada zona accesible se proyecta sobre el control físico correspondiente.
  function control(html,x,y,z,w,h) {
    zona.insertAdjacentHTML('beforeend',html);
    posiciones.push({el:zona.lastElementChild,x,y,z,w,h});
  }
  const mandos = ['volumen','filtro','reverb','eco'];
  mandos.forEach((id,i)=>control(rueda(id,'s-mando'),-2.862+i*.377,.435,-.589,.35,.42));
  control(rueda('bend','s-mando'),-1.08,.46,-.62,.45,.58);
  control(boton('oled','Menú','Siguiente menú del sintetizador'),.31,.346,-.615,1.66,.44);
  for (let i=0;i<8;i++)
    control(`<button data-pad="${i}">${i+1}</button>`,-2.862+i%4*.377,.39,-.013+Math.floor(i/4)*.414,.334,.36);
  for (let i=0;i<4;i++)
    control(`<button data-fn="${i}" aria-label="${menus[i]}">${['VOZ','RIT','MIX','FX'][i]}</button>`,-2.862+i*.377,.344,.756,.32,.18);
  let blanca=0;
  for (let i=0;i<25;i++) {
    const n=48+i, negra=nombres[i%12].includes('♯');
    const x=-1.345+(blanca+(negra?0:.5))*.29, letra=teclas[i].toUpperCase();
    control(`<button data-nota="${n}" class="${negra?'s-negra':'s-blanca'}" aria-label="${nota(n)}, ${letra}"><span>${letra}</span></button>`,
      x,negra?.408:.326,negra?.1:.34,negra?.168:.29,negra?.68:1.16);
    if(!negra) blanca++;
  }
  function rotulaPads() {
    todos('[data-pad]').forEach((el,i)=>{
      const nombre = modo.value==='0'?a.pads[i]:modo.value==='1'?a.sonidos[sonidos[i]]:modo.value==='3'?Object.values(a.pistas)[i]:a.ritmos[i]?.[0]||['Tocar','Parar'][i-6];
      el.title=nombre; el.setAttribute('aria-label',`${i+1} · ${nombre}`);
      el.classList.toggle('s-silencio',modo.value==='3' && a.silencios.has(Object.keys(a.pistas)[i]));
      el.innerHTML=`${i+1}<small>${nombre}</small>`;
    });
  }
  rotulaPads();
  function coloca(proyecta,moviendo) {
    if (!pendiente && !moviendo) return;
    const rect=zona.getBoundingClientRect();
    for (const {el,x,y,z,w,h} of posiciones) {
      const y0=proyecta(x,y,z-h/2)[1], y1=proyecta(x,y,z+h/2)[1];
      const [cx,cy]=proyecta(x,y,z);
      const ancho=proyecta(x+w/2,y,z)[0]-proyecta(x-w/2,y,z)[0];
      Object.assign(el.style,{left:(cx-rect.left-ancho/2)+'px',top:(cy-rect.top-(y1-y0)/2)+'px',width:ancho+'px',height:(y1-y0)+'px'});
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
  $('#s-editar-disco').onclick=()=>{a.ponDisco('borrowed');$('#s-solista').focus()};
  $('#s-solista').onchange=ev=>a.ajusta('vozDisco',ev.target.value);
  $('#s-play').onclick=()=>a.alternar();
  $('#s-usar').onclick=()=>{
    if(a.disco==='ritmo') a.alternar();
    else { a.ponDisco('ritmo'); a.play(); }
  };
  $('#s-reset').onclick=()=>{
    for(const [k,v] of Object.entries({filtro:97,reverb:28,eco:12,chorus:8,afinacion:0,tono:0})) a.ajusta(k,v);
    status('Efectos restablecidos');
  };
  modo.onchange=()=>{rotulaPads(); status('Pads · '+modo.selectedOptions[0].textContent)};
  fila.onchange=actualizaPatron;
  $('#s-oled').onclick=()=>pestaña((seccion+1)%4);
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
    libera(); pantalla.close(); cancelAnimationFrame(grafico);
    document.body.classList.remove('en-sinte');
    dispatchEvent(new Event('estudio')); dispatchEvent(new Event('oled'));
    origen?.focus({preventScroll:true});
  }
  $('#s-salir').onclick=cerrar;
  pantalla.oncancel=ev=>{ev.preventDefault();cerrar()};
  function dibuja(t) {
    grafico=requestAnimationFrame(dibuja);
    if(t-ultimaToma<45) return;
    ultimaToma=t;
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
    pantalla.showModal(); zona.classList.remove('s-lista');
    pestaña(seccion,true); refresca(); recoloca();
    dispatchEvent(new Event('estudio')); grafico=requestAnimationFrame(dibuja);
  }
  document.addEventListener('click',ev=>{
    const el=ev.target.closest('[data-sinte]'); if(el) abrir(el);
  });
  addEventListener('keydown',ev=>{
    if(ev.ctrlKey||ev.altKey||ev.metaKey||!ayuda.hidden) return;
    const k=ev.key;
    if (pantalla.open) {
      if(ev.target.matches('[role=tab]') && ['ArrowLeft','ArrowRight','Home','End'].includes(k)) {
        ev.preventDefault(); pestaña(k==='Home'?0:k==='End'?3:(seccion+(k==='ArrowLeft'?3:1))%4,true);return;
      }
      if(ev.target.dataset.param==='bend' && k.startsWith('Arrow')) {
        ev.preventDefault(); a.ajusta('bend',e.bend+(k==='ArrowUp'||k==='ArrowRight'?25:-25));return;
      }
      if (ev.target.tagName==='SELECT' && !ev.shiftKey && !/^Digit[1-8]$/.test(ev.code)) return;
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
    abrir,cerrar,zona,coloca,
    get abierto(){return pantalla.open},
    get pantalla(){return [menus[seccion],ultimoValor || [a.sonidos[e.sonido],a.nombreDisco,'Vol. '+e.volumen+'%', 'Reverb '+e.reverb+'%'][seccion]]}
  };
})();
