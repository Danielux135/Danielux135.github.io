// Demo Hub: una lista de webs y una vista previa en vivo de la elegida.
// La preview es la demo real dentro de un iframe, escalada para caber en el marco.
import { DEMO_HUB_COPY, DEMO_PROJECTS, localText } from '../../data/demo-hub/index.js';

const DEVICE_WIDTH = { mobile: 390, desktop: 1280 };
const NARROW = window.matchMedia('(max-width: 859px)');

function escapeHtml(value = '') {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function getLang() {
    const stored = localStorage.getItem('portfolioLanguage');
    if (stored) return stored;
    const lang = document.documentElement.lang;
    return lang === 'ca' ? 'val' : (lang || 'es');
}

const txt = (value) => localText(value, getLang());

function copy(key, demo) {
    let text = txt(DEMO_HUB_COPY[key]);
    if (demo) text = text.replace('{name}', demo.title).replace('{type}', txt(demo.type));
    return text;
}

// --- Dentro del iframe: quitar el "volver al portfolio" y no dejar salir de la demo ---

function normalized(text = '') {
    return text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

function isBackLink(link) {
    const text = normalized(link.textContent || '');
    const href = (link.getAttribute('href') || '').toLowerCase();
    return link.classList.contains('back')
        || text.includes('volver al portfolio')
        || text.includes('visit daniel')
        || (href.includes('index.html#webs') && text.includes('portfolio'));
}

function hidePortfolioBackButtons(doc) {
    if (!doc.getElementById('demo-hub-hide-back')) {
        const style = doc.createElement('style');
        style.id = 'demo-hub-hide-back';
        style.textContent = 'a.back,.back[href*="index.html"],.back[href*="#webs"],a[href*="index.html#webs"]{display:none!important}';
        doc.head?.appendChild(style);
    }
    doc.querySelectorAll('a').forEach((link) => { if (isBackLink(link)) link.remove(); });
}

function prepareFrame(frame) {
    let doc;
    try { doc = frame.contentDocument; } catch { return; }
    if (!doc?.documentElement) return;
    try { frame.contentWindow?.DemoI18n?.setLang?.(getLang()); } catch {}
    hidePortfolioBackButtons(doc);
    if (doc.__demoHubPrepared) return;
    doc.__demoHubPrepared = true;

    new MutationObserver(() => hidePortfolioBackButtons(doc))
        .observe(doc.documentElement, { childList: true, subtree: true });

    doc.addEventListener('click', (event) => {
        const link = event.target.closest?.('a');
        if (!link) return;
        const href = (link.getAttribute('href') || '').toLowerCase();
        if (isBackLink(link) || href === '#') {
            event.preventDefault();
            return;
        }
        if (href.startsWith('#')) {
            const target = doc.getElementById(link.getAttribute('href').slice(1));
            if (target) {
                event.preventDefault();
                target.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
            return;
        }
        // Enlaces que saldrían de la demo hacia el portfolio: dentro de la preview no hacen nada.
        const leavesDemo = href === '/' || href.startsWith('../') || href.startsWith('/')
            || href.includes('danielux135.github.io') || href.includes('index.html');
        if (leavesDemo) {
            event.preventDefault();
            event.stopPropagation();
        }
    }, true);
}

export function initDemoHub(root = document.querySelector('[data-demo-hub]')) {
    if (!root || !DEMO_PROJECTS.length || root.dataset.demoHubReady === 'true') return;
    root.dataset.demoHubReady = 'true';

    const state = {
        activeId: DEMO_PROJECTS[0].id,
        device: NARROW.matches ? 'mobile' : 'desktop',
        visible: false,
    };
    const activeDemo = () => DEMO_PROJECTS.find((demo) => demo.id === state.activeId) || DEMO_PROJECTS[0];

    root.innerHTML = `
        <div class="dh">
            <div class="dh-picker" role="group" data-picker></div>
            <div class="dh-main">
                <div class="dh-browser">
                    <div class="dh-bar">
                        <span class="dh-dots" aria-hidden="true"><span></span><span></span><span></span></span>
                        <span class="dh-url" data-url></span>
                        <div class="dh-devices" role="group" data-devices></div>
                    </div>
                    <div class="dh-stage" data-stage>
                        <div class="dh-viewport" data-viewport>
                            <iframe class="dh-frame" data-frame sandbox="allow-scripts allow-same-origin allow-forms allow-popups"></iframe>
                        </div>
                        <div class="dh-loader" data-loader aria-hidden="true">
                            <img alt="" data-loader-logo>
                            <span data-loader-text></span>
                        </div>
                    </div>
                </div>
                <div class="dh-info" data-info></div>
            </div>
            <p class="dh-sr" aria-live="polite" data-live></p>
        </div>
    `;

    const $ = (selector) => root.querySelector(selector);
    const hub = $('.dh');
    const picker = $('[data-picker]');
    const stage = $('[data-stage]');
    const viewport = $('[data-viewport]');
    const frame = $('[data-frame]');
    hub.classList.add('is-loading');

    function renderPicker() {
        picker.setAttribute('aria-label', copy('listLabel'));
        const groups = [
            { key: 'groupReal', items: DEMO_PROJECTS.filter((demo) => demo.real) },
            { key: 'groupConcept', items: DEMO_PROJECTS.filter((demo) => !demo.real) },
        ].filter((group) => group.items.length);
        picker.innerHTML = groups.map((group) => `
            <div class="dh-group">
                <h3 class="dh-group-title">${escapeHtml(copy(group.key))}</h3>
                <ul class="dh-list">
                    ${group.items.map((demo) => `
                        <li>
                            <button type="button" class="dh-item" data-demo-id="${escapeHtml(demo.id)}"
                                aria-pressed="${demo.id === state.activeId}">
                                <img class="dh-logo" src="${escapeHtml(demo.logo)}" alt="" width="40" height="40" loading="lazy">
                                <span class="dh-item-text">
                                    <strong>${escapeHtml(demo.title)}</strong>
                                    <span>${escapeHtml(txt(demo.type))}</span>
                                </span>
                            </button>
                        </li>
                    `).join('')}
                </ul>
            </div>
        `).join('');
    }

    function renderDevices() {
        const devices = $('[data-devices]');
        devices.setAttribute('aria-label', copy('deviceLabel'));
        devices.innerHTML = ['mobile', 'desktop'].map((device) => `
            <button type="button" class="dh-device" data-device="${device}" aria-pressed="${state.device === device}">
                <i class="fa-solid ${device === 'mobile' ? 'fa-mobile-screen-button' : 'fa-display'}" aria-hidden="true"></i>
                <span>${escapeHtml(copy(device))}</span>
            </button>
        `).join('');
    }

    function renderInfo() {
        const demo = activeDemo();
        hub.style.setProperty('--dh-demo-accent', demo.accent);
        $('[data-url]').textContent = `danielux.es${demo.url}`;
        frame.title = copy('frameTitle', demo);
        $('[data-loader-logo]').src = demo.logo;
        $('[data-loader-text]').textContent = copy('loading', demo);
        $('[data-info]').innerHTML = `
            <div class="dh-info-text">
                <h3 class="dh-name">${escapeHtml(demo.title)}</h3>
                <p class="dh-type">${escapeHtml(txt(demo.type))}</p>
                <p class="dh-summary">${escapeHtml(txt(demo.summary))}</p>
                <p class="dh-bestfor"><span>${escapeHtml(copy('bestFor'))}</span> ${escapeHtml(txt(demo.bestFor))}</p>
            </div>
            <div class="dh-actions">
                <a class="btn-primary" href="#contacto" data-want>${escapeHtml(copy('wantOne'))}</a>
                <a class="btn-outline" href="${escapeHtml(demo.url)}" target="_blank" rel="noopener">
                    ${escapeHtml(copy('open'))}
                    <i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i>
                </a>
            </div>
        `;
    }

    function render() {
        renderPicker();
        renderDevices();
        renderInfo();
        layout();
        try { frame.contentWindow?.DemoI18n?.setLang?.(getLang()); } catch {}
    }

    // Escala el iframe: se renderiza al ancho real del dispositivo y se reduce para caber.
    function layout() {
        const width = DEVICE_WIDTH[state.device];
        const available = stage.clientWidth;
        const height = stage.clientHeight;
        if (!available || !height) return;
        const scale = Math.min(1, available / width);
        hub.dataset.view = state.device;
        viewport.style.width = `${width}px`;
        viewport.style.height = `${Math.round(height / scale)}px`;
        viewport.style.transform = `scale(${scale})`;
        viewport.style.left = `${Math.max(0, Math.round((available - width * scale) / 2))}px`;
    }

    function revealFrame() {
        window.clearInterval(readyTimer);
        prepareFrame(frame);
        hub.classList.remove('is-loading');
    }

    // Se enseña la demo en cuanto su HTML está listo, sin esperar a fuentes, vídeos o
    // embebidos externos (el evento load puede tardar varios segundos por ellos).
    let readyTimer = 0;
    function watchReady(url) {
        window.clearInterval(readyTimer);
        const startedAt = Date.now();
        readyTimer = window.setInterval(() => {
            let ready = false;
            try {
                const doc = frame.contentDocument;
                ready = doc?.readyState !== 'loading'
                    && frame.contentWindow.location.pathname === url;
            } catch {}
            if (ready || Date.now() - startedAt > 8000) revealFrame();
        }, 120);
    }

    function loadFrame() {
        if (!state.visible) return;
        const url = activeDemo().url;
        if (frame.dataset.src === url) return;
        frame.dataset.src = url;
        hub.classList.add('is-loading');
        frame.src = url;
        watchReady(url);
    }

    function select(id, { focus = false } = {}) {
        if (!DEMO_PROJECTS.some((demo) => demo.id === id)) return;
        if (id !== state.activeId) {
            state.activeId = id;
            picker.querySelectorAll('[data-demo-id]').forEach((button) => {
                button.setAttribute('aria-pressed', String(button.dataset.demoId === id));
            });
            renderInfo();
            $('[data-live]').textContent = activeDemo().title;
            loadFrame();
        }
        if (focus) picker.querySelector(`[data-demo-id="${CSS.escape(id)}"]`)?.focus();
    }

    function setDevice(device) {
        if (!DEVICE_WIDTH[device] || device === state.device) return;
        state.device = device;
        renderDevices();
        layout();
    }

    // Lleva al formulario de contacto con el mensaje escrito, sin pisar lo que haya puesto la persona.
    function prefillContact() {
        const message = document.getElementById('message');
        if (!message) return;
        const current = message.value.trim();
        if (!current || current === message.dataset.demoHubPrefill) {
            const text = copy('message', activeDemo());
            message.value = text;
            message.dataset.demoHubPrefill = text;
            message.dispatchEvent(new Event('input', { bubbles: true }));
        }
        window.setTimeout(() => {
            const name = document.getElementById('name');
            (name && !name.value ? name : message).focus({ preventScroll: true });
        }, 700);
    }

    root.addEventListener('click', (event) => {
        const item = event.target.closest('button[data-demo-id]');
        if (item) return select(item.dataset.demoId);
        const device = event.target.closest('button[data-device]');
        if (device) {
            state.deviceChosen = true;
            return setDevice(device.dataset.device);
        }
        if (event.target.closest('[data-want]')) prefillContact();
    });

    // Flechas, Inicio y Fin recorren la lista como un selector.
    // stopPropagation: media-keys.js usa las flechas en todo el documento (sección y volumen).
    picker.addEventListener('keydown', (event) => {
        const keys = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1, Home: 'first', End: 'last' };
        const step = keys[event.key];
        if (!step || !event.target.closest('[data-demo-id]')) return;
        event.preventDefault();
        event.stopPropagation();
        const ids = [...picker.querySelectorAll('[data-demo-id]')].map((button) => button.dataset.demoId);
        const index = ids.indexOf(event.target.closest('[data-demo-id]').dataset.demoId);
        const next = step === 'first' ? 0 : step === 'last' ? ids.length - 1 : (index + step + ids.length) % ids.length;
        select(ids[next], { focus: true });
    });

    frame.addEventListener('load', () => {
        if (!frame.dataset.src) return; // el about:blank inicial también dispara load
        revealFrame();
    });

    // La demo solo se descarga cuando la sección está cerca de verse.
    if ('IntersectionObserver' in window) {
        const observer = new IntersectionObserver((entries) => {
            if (!entries.some((entry) => entry.isIntersecting)) return;
            observer.disconnect();
            state.visible = true;
            loadFrame();
        }, { rootMargin: '400px 0px' });
        observer.observe(root);
    } else {
        state.visible = true;
    }

    // Mientras nadie elija a mano, la preview sigue al tamaño de la pantalla.
    NARROW.addEventListener?.('change', (event) => {
        if (!state.deviceChosen) setDevice(event.matches ? 'mobile' : 'desktop');
    });

    if ('ResizeObserver' in window) new ResizeObserver(layout).observe(stage);
    else window.addEventListener('resize', layout, { passive: true });

    document.querySelectorAll('#langSwitcher .lang-btn').forEach((button) => {
        button.addEventListener('click', () => window.setTimeout(render, 0));
    });
    window._demoHubUpdateText = render;

    render();
    loadFrame();
}
