// Textos de la interfaz de la Demo Hub (ES / EN / VAL).
// {name} y {type} se sustituyen por los datos de la demo activa.
const t = (es, en = es, val = es) => ({ es, en, val });

export const DEMO_HUB_COPY = {
    listLabel: t('Webs para probar', 'Sites to try', 'Webs per a provar'),
    groupReal: t('Negocios reales', 'Real businesses', 'Negocis reals'),
    groupConcept: t('Demos de concepto', 'Concept demos', 'Demos de concepte'),
    deviceLabel: t('Tamaño de la vista previa', 'Preview size', 'Mida de la previsualització'),
    mobile: t('Móvil', 'Mobile', 'Mòbil'),
    desktop: t('Ordenador', 'Desktop', 'Ordinador'),
    open: t('Abrir en otra pestaña', 'Open in new tab', 'Obrir en una altra pestanya'),
    wantOne: t('Quiero una web así', 'I want a site like this', 'Vull una web així'),
    bestFor: t('Ideal para', 'Best for', 'Ideal per a'),
    loading: t('Cargando {name}…', 'Loading {name}…', 'Carregant {name}…'),
    frameTitle: t('Vista previa de {name}', 'Preview of {name}', 'Previsualització de {name}'),
    message: t(
        'Hola, Daniel. Me interesa una web como {name} ({type}).',
        'Hi Daniel, I’d like a website like {name} ({type}).',
        'Hola, Daniel. M’interessa una web com {name} ({type}).',
    ),
};
