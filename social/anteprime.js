// Profili e anteprime disegnati come le app. Solo HTML da dati: nessun accesso a
// Firestore. Foto profilo, numeri e copertine arrivano da `o.profilo` e `o.copertine`.
import * as L from './logica.js?v=65';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ── Icone ──────────────────────────────────────────────────────────────────
const linea = (d, spesso = 1.8) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${spesso}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const piena = d => `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${d}</svg>`;
const CUORE = 'M12 20.6S3 15.2 3 8.9C3 6.1 5.100 4 7.700 4c1.900 0 3.400 1 4.300 2.500C12.900 5 14.400 4 16.300 4 18.900 4 21 6.100 21 8.900c0 6.300-9 11.700-9 11.700z';
const FUMETTO = 'M20.700 17A9.800 9.800 0 1 0 17 20.700L22 22z';
const AEREO = '<path d="M22 3 9.200 10.100M11.700 20.300 22 3H2l7.200 7.100z"/>';
const SEGNALIBRO = '<path d="M19.500 21 12 14.500 4.500 21V3h15z"/>';
const I = {
  cuore: linea(`<path d="${CUORE}"/>`), cuorePieno: piena(`<path d="${CUORE}"/>`),
  commento: linea(`<path d="${FUMETTO}"/>`), commentoPieno: piena(`<path d="${FUMETTO}"/>`),
  invia: linea(AEREO), salva: linea(SEGNALIBRO), salvaPieno: piena(SEGNALIBRO),
  riposta: linea('<path d="M17 3l3.500 3.500L17 10M20 6.500H8a4 4 0 0 0-4 4V12M7 21l-3.500-3.500L7 14M4 17.500h12a4 4 0 0 0 4-4V12"/>'),
  griglia: piena('<path d="M3 3h5v5H3zM9.500 3h5v5h-5zM16 3h5v5h-5zM3 9.500h5v5H3zM9.500 9.500h5v5h-5zM16 9.500h5v5h-5zM3 16h5v5H3zM9.500 16h5v5h-5zM16 16h5v5h-5z"/>'),
  reel: linea('<rect x="2.500" y="2.500" width="19" height="19" rx="5.500"/><path d="M10 8.500v7l6-3.500z"/>'),
  taggati: linea('<path d="M10 3.500 12 2l2 1.500h4.500a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-14a2 2 0 0 1 2-2z"/><circle cx="12" cy="10.500" r="3"/><path d="M6.500 21c.500-3.500 2.800-5 5.500-5s5 1.500 5.500 5"/>'),
  casa: linea('<path d="M3 10.500 12 3l9 7.500V21h-6v-6H9v6H3z"/>'),
  cerca: linea('<circle cx="10.500" cy="10.500" r="7.500"/><path d="m16 16 5.500 5.500"/>'),
  piu: linea('<path d="M12 5v14M5 12h14"/>'),
  menu: linea('<path d="M3 6h18M3 12h18M3 18h18"/>'),
  indietro: linea('<path d="m15 4-8 8 8 8"/>', 2.2),
  giu: linea('<path d="m6 9 6 6 6-6"/>', 2.2),
  avanti: linea('<path d="m14 5 7 7-7 7v-4.500C8 14.500 5 16 3 19c0-6 3.500-9.500 11-10z"/>'),
  punti: piena('<circle cx="5" cy="12" r="1.700"/><circle cx="12" cy="12" r="1.700"/><circle cx="19" cy="12" r="1.700"/>'),
  chiudi: linea('<path d="M5 5l14 14M19 5 5 19"/>'),
  catena: linea('<path d="M10 14a4 4 0 0 0 6 .500l3-3a4 4 0 0 0-5.700-5.700L12 7M14 10a4 4 0 0 0-6-.500l-3 3a4 4 0 0 0 5.700 5.700L12 17"/>'),
  camera: linea('<path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="4"/>'),
  muto: piena('<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="m15.500 9.500 5 5m0-5-5 5" stroke="currentColor" stroke-width="1.800"/>'),
  nota: linea('<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>'),
  spillo: linea('<path d="M12 22s7-6.500 7-12a7 7 0 1 0-14 0c0 5.500 7 12 7 12z"/><circle cx="12" cy="10" r="2.500"/>'),
  carosello: piena('<path d="M7 3h12a2 2 0 0 1 2 2v12h-2V5H7zM3 9a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'),
  segnoReel: piena('<path d="M6 3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zm4 5.500v7l6-3.500z" fill-rule="evenodd"/>'),
  play: linea('<path d="M7 4v16l13-8z"/>', 2),
  pollice: linea('<path d="M7 10.500V21H3V10.500zM7 10.500 11.500 3c1.800 0 2.800 1.300 2.500 3l-.700 3.500H19a2 2 0 0 1 2 2.400l-1.500 7.500a2 2 0 0 1-2 1.600H7"/>'),
  polliceCerchio: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#1877F2"/><path fill="#fff" d="M6 11h2.500v7H6zm3.500 7v-7l3-5c1.200 0 1.800.900 1.600 2l-.400 2.200h3.500c.900 0 1.500.800 1.300 1.700l-1.100 5c-.100.700-.700 1.100-1.400 1.100z"/></svg>',
  mondo: piena('<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-1 17.900A8 8 0 0 1 4.300 10L9 14.500V16a2 2 0 0 0 2 2zm6.900-2.500A2 2 0 0 0 16 16h-1v-3H9v-2h2V9h2a2 2 0 0 0 2-2v-.400a8 8 0 0 1 2.900 10.800z"/>'),
  stella: linea('<path d="m12 3 2.700 5.800 6.300.800-4.700 4.300 1.300 6.300L12 17l-5.600 3.200 1.300-6.300L3 9.600l6.300-.800z"/>'),
  amici: linea('<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6M17 5a3.500 3.500 0 0 1 0 6.500M19 15c2 .800 3 3 3 6"/>'),
  inbox: linea('<path d="M3 5h18v12h-6l-3 3-3-3H3z"/><path d="M8 10h8"/>'),
  persona: linea('<circle cx="12" cy="8" r="4.500"/><path d="M4 21c0-4.500 3.500-6.500 8-6.500s8 2 8 6.500"/>'),
};

// ── Dati del profilo ───────────────────────────────────────────────────────
const BASE = {
  instagram: { username: 'gardenrivercentrovacanze', nome: 'Centro Vacanze Garden River' },
  facebook: { nome: 'Centro Vacanze Garden River' },
  tiktok: { username: 'gardenrivercentrovacanze', nome: 'Garden River' },
};
const dati = (o, canale) => {
  const p = (o.profilo || {})[canale] || {};
  const ig = (o.profilo || {}).instagram || {};
  return { ...BASE[canale], avatar: ig.avatar, ...p };
};
const nomeDi = (o, canale) => canale === 'facebook' ? dati(o, canale).nome : dati(o, canale).username;

const avatar = (o, canale, classe = '') => {
  const src = dati(o, canale).avatar;
  return src ? `<img class="av ${classe}" src="${esc(src)}" alt="">` : `<span class="av vuoto ${classe}">GR</span>`;
};
const numero = n => Number.isFinite(n) ? n.toLocaleString('it-IT', { useGrouping: n >= 10000 }) : '–';
const breve = n => !Number.isFinite(n) ? '–' : n >= 10000 ? (n / 1000).toLocaleString('it-IT', { maximumFractionDigits: 1 }) + 'K' : String(n);

// Conteggi veri solo per ciò che è online: sul resto non si inventa niente.
// Ogni piattaforma ha i suoi numeri: non si mostrano quelli di un'altra.
const metrica = (c, k, canale = 'instagram') => {
  const m = ({ instagram: c.metriche, facebook: c.metricheFb, tiktok: c.metricheTk })[canale] || {};
  return c.stato === 'pubblicato' && m[k] > 0 ? breve(m[k]) : '';
};

const dataEstesa = c => c.data ? L.daIso(c.data).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' }) : 'Adesso';
function quantoFa(c) {
  if (c.stato !== 'pubblicato') return c.data ? `${L.dataBreve(c.data)}${c.ora ? ' alle ' + c.ora : ''}` : 'Adesso';
  const giorni = Math.round((L.daIso(L.isoDi(new Date())) - L.daIso(c.data || L.isoDi(new Date()))) / 86400000);
  return giorni < 1 ? 'Oggi' : giorni < 7 ? `${giorni} g` : dataEstesa(c);
}

export function posizioni(canale, tipo) {
  if (tipo === 'storia') return ['storia'];
  if (tipo === 'post') return ['feed'];
  return canale === 'tiktok' ? ['schermo'] : ['schermo', 'feed'];
}

function media(c, o, id, conVideo) {
  const img = o.copertine.get(id);
  // La copertina fa da fermo immagine finché il video carica: mai uno schermo nero.
  if (conVideo && o.video) return `<video class="foto" src="${esc(o.video)}" ${img ? `poster="${esc(img)}"` : ''} ${o.riserva && o.riserva !== o.video ? `data-riserva="${esc(o.riserva)}"` : ''} autoplay muted loop playsinline preload="auto"></video>`;
  return img ? `<img class="foto" src="${esc(img)}" alt="">`
    : `<span class="foto senza">${esc(c.copertinaTesto || c.titolo || 'Senza titolo')}</span>`;
}

// Testo tagliato come nel feed: prima riga, al massimo `taglio` caratteri, poi "altro".
function testo(c, canale, taglio, aperto, prefisso = '') {
  const intero = L.testoPer(c, canale);
  const corto = intero.split('\n')[0].slice(0, taglio);
  const altro = canale === 'facebook' ? 'Altro' : 'altro';
  const tagliato = intero.length > corto.length;
  return `${prefisso}<span class="pre">${esc(aperto ? intero : corto)}</span>${tagliato
    ? `<button class="altro" data-act="altro">${aperto ? ' meno' : '... ' + altro}</button>` : ''}`;
}

export const ZONE_HTML = '<i class="zona su"></i><i class="zona giu"></i><i class="zona sx"></i><i class="zona dx"></i>';
const zone = o => o.zone ? ZONE_HTML : '';

// Cornice di telefono: testata e barra in basso restano ferme, il centro scorre.
const telefono = (classe, testa, corpo, barra, chiave) => `<div class="tel ${classe}">
  ${testa}<div class="tel-corpo" ${chiave ? `data-scorri="${chiave}"` : ''}>${corpo}</div>${barra}
</div>`;

const barraIg = o => `<div class="tel-barra">${I.casa}${I.cerca}${I.reel}${I.invia}${avatar(o, 'instagram', 'mini')}</div>`;
const barraTt = `<div class="tel-barra tt-barra"><span>${I.casa}Home</span><span>${I.amici}Amici</span><span class="tt-piu">${I.piu}</span><span>${I.inbox}Inbox</span><span>${I.persona}Profilo</span></div>`;

// ── Profili ────────────────────────────────────────────────────────────────
// Sui contenuti non ancora online restano i segni per pianificare (bordo e data),
// tolti con "Come lo vedono i follower".
function attributi(c, o) {
  const futuro = c.stato !== 'pubblicato';
  return `data-act="anteprima" data-id="${esc(c.id)}" ${futuro ? `draggable="true" data-drag="${esc(c.id)}" data-drop-scambia="${esc(c.id)}"` : ''}`;
}
const classi = (c, o) => o.pulito ? '' : `${c.stato !== 'pubblicato' ? 'futuro' : ''} ${c.id === o.scelto ? 'scelto' : ''}`;
const etichetta = (c, o) => !o.pulito && c.stato !== 'pubblicato' ? `<span class="quando">${esc(L.dataBreve(c.data))}</span>` : '';

const griglia = (lista, o, canale) => `<div class="griglia">${lista.map(c => `<button class="tile ${classi(c, o)}" ${attributi(c, o)} aria-label="${esc(c.titolo)}">
  ${media(c, o, c.id, false)}
  ${canale === 'instagram' && c.carosello ? `<span class="segno">${I.carosello}</span>`
    : canale === 'instagram' && L.tipoDi(c) === 'reel' ? `<span class="segno">${I.segnoReel}</span>` : ''}
  ${canale === 'tiktok' ? `<span class="visto">${I.play}${metrica(c, 'views', 'tiktok') || 0}</span>` : ''}
  ${etichetta(c, o)}</button>`).join('')}</div>`;

const cerchi = (storie, o) => storie.map(c => `<button class="evidenza ${classi(c, o)}" ${attributi(c, o)}>
  <span class="cerchio">${media(c, o, c.id, false)}</span><small>${esc(L.dataBreve(c.data))}</small></button>`).join('');

function profiloInstagram(lista, o) {
  const p = dati(o, 'instagram');
  const storie = lista.filter(c => L.tipoDi(c) === 'storia' && c.stato !== 'pubblicato');
  const post = lista.filter(c => L.tipoDi(c) !== 'storia');
  const righe = (p.bio || '').split('\n');
  const testa = `<div class="tel-testa ig-testa"><span></span><b>${esc(p.username)}${I.giu}</b><span class="destra">${I.piu}${I.menu}</span></div>`;
  const corpo = `
    <div class="ig-intro">
      <span class="ig-foto ${storie.length && !o.pulito ? 'anello' : ''}">${avatar(o, 'instagram', 'grande')}</span>
      <div class="ig-numeri"><strong>${esc(p.username)}</strong><div>
        <span><b>${numero(p.post)}</b>post</span><span><b>${numero(p.follower)}</b>follower</span><span><b>${numero(p.seguiti)}</b>seguiti</span>
      </div></div>
    </div>
    <div class="ig-bio">
      <b>${esc(p.nome)}</b>
      ${p.bio ? `<div class="pre">${esc(o.bio ? p.bio : righe.slice(0, 4).join('\n'))}${righe.length > 4 ? `<button class="altro" data-act="bio">${o.bio ? ' meno' : '... altro'}</button>` : ''}</div>` : ''}
      ${p.indirizzo ? `<div class="grigio">${esc(p.indirizzo)}</div>` : ''}
      ${p.link ? `<div class="ig-link">${I.catena}<b>${esc(p.link)}</b></div>` : ''}
    </div>
    <div class="ig-bottoni"><span>Modifica profilo</span><span>Visualizza archivio</span><span class="intero">Strumenti pubblicitari</span></div>
    ${Number.isFinite(p.visualizzazioni30) ? `<div class="ig-insight">Visualizzazioni negli ultimi 30 giorni: ${breve(p.visualizzazioni30)}.<b>Visualizza insight</b></div>` : ''}
    <div class="ig-evidenze">
      ${o.pulito ? '' : cerchi(storie, o)}
      ${(p.evidenza || []).map(h => `<span class="evidenza"><span class="cerchio"><img class="foto" src="${esc(h.img)}" alt=""></span><small>${esc(h.nome)}</small></span>`).join('')}
    </div>
    <div class="ig-schede"><span class="attiva">${I.griglia}</span><span>${I.reel}</span><span>${I.salva}</span><span>${I.riposta}</span><span>${I.taggati}</span></div>
    ${griglia(post, o, 'instagram')}`;
  return telefono('ig', testa, corpo, barraIg(o), 'profilo-instagram');
}

// Un post della pagina Facebook: serve sia al diario sia all'anteprima.
function postFacebook(c, o, extra = '') {
  const taglio = L.PIATTAFORME.facebook.taglio;
  const storia = L.tipoDi(c) === 'storia';
  const [mi, commenti, condivisioni] = ['likes', 'comments', 'shares'].map(k => metrica(c, k, 'facebook'));
  return `<article class="fb-post ${extra}">
    <div class="fb-testa">${avatar(o, 'facebook')}<div><b>${esc(nomeDi(o, 'facebook'))}</b><small>${esc(quantoFa(c))} · ${I.mondo}</small></div>${I.punti}</div>
    ${!storia && L.testoPer(c, 'facebook') ? `<div class="fb-testo">${testo(c, 'facebook', taglio, o.altro && c.id === o.scelto)}</div>` : ''}
    <div class="fb-media ${L.tipoDi(c) === 'reel' ? 'quadro' : ''}">${media(c, o, c.id, c.id === o.scelto && L.tipoDi(c) === 'reel')}
      ${L.tipoDi(c) === 'reel' && !(o.video && c.id === o.scelto) ? `<span class="grande-play">${I.play}</span>` : ''}</div>
    ${mi || commenti || condivisioni ? `<div class="fb-conti"><span>${mi ? I.polliceCerchio + mi : ''}</span><span>${[commenti && `Commenti: ${commenti}`, condivisioni && `Condivisioni: ${condivisioni}`].filter(Boolean).join(' · ')}</span></div>` : ''}
    <div class="fb-azioni"><span>${I.pollice}Mi piace</span><span>${I.commento}Commenta</span><span>${I.avanti}Condividi</span></div>
  </article>`;
}

function profiloFacebook(lista, o) {
  const p = dati(o, 'facebook');
  const post = lista.filter(c => L.tipoDi(c) !== 'storia').slice(0, 12);
  const righe = (p.bio || '').split('\n');
  const testa = `<div class="tel-testa fb-barra">${I.indietro}<b>${esc(p.nome)}</b><span class="destra">${I.cerca}</span></div>`;
  const corpo = `
    <div class="fb-copertina">${p.copertina ? `<img class="foto" src="${esc(p.copertina)}" alt="">` : ''}</div>
    <div class="fb-chi">${avatar(o, 'facebook', 'enorme')}<b>${esc(p.nome)}</b></div>
    <div class="fb-dati">
      <div class="grigio">Follower: <b>${numero(p.follower)}</b></div>
      ${p.bio ? `<div class="pre">${esc(o.bio ? p.bio : righe.slice(0, 2).join('\n'))}${righe.length > 2 ? `<button class="altro" data-act="bio">${o.bio ? ' meno' : '... Vedi altro'}</button>` : ''}</div>` : ''}
      ${p.categoria ? `<div class="fb-categoria">${esc(p.categoria)}</div>` : ''}
      <div class="fb-segui">Segui</div>
    </div>
    <div class="fb-schede"><span class="attiva">Tutti</span><span>Foto</span><span>Reels</span><span>Menzioni</span></div>
    ${post.map(c => `<div class="fb-voce ${classi(c, o)}" ${attributi(c, o)}>${postFacebook(c, o)}</div>`).join('')
      || '<p class="nessuno">Nessun post per Facebook.</p>'}`;
  return telefono('fb', testa, corpo, '', 'profilo-facebook');
}

function profiloTiktok(lista, o) {
  const p = dati(o, 'tiktok');
  const testa = `<div class="tel-testa tt-testa"><span></span><b>${esc(p.nome)}</b><span class="destra">${I.menu}</span></div>`;
  const corpo = `
    <div class="tt-intro">${avatar(o, 'tiktok', 'enorme')}<div>@${esc(p.username)}</div>
      <div class="tt-numeri"><span><b>${numero(p.seguiti)}</b>Seguiti</span><span><b>${numero(p.follower)}</b>Follower</span><span><b>${numero(p.miPiace)}</b>Mi piace</span></div>
      <div class="tt-bottoni"><span>Modifica profilo</span><span>Condividi profilo</span></div>
      ${p.bio ? `<div class="pre">${esc(p.bio)}</div>` : ''}
    </div>
    <div class="ig-schede"><span class="attiva">${I.griglia}</span><span>${I.salva}</span><span>${I.cuore}</span></div>
    ${griglia(lista, o, 'tiktok')}
    ${lista.length ? '' : '<p class="nessuno">Nessun video per TikTok.</p>'}`;
  return telefono('tt', testa, corpo, barraTt, 'profilo-tiktok');
}

export const profilo = (canale, lista, o) => ({ instagram: profiloInstagram, facebook: profiloFacebook, tiktok: profiloTiktok })[canale](lista, o);

// ── Anteprime di un contenuto ──────────────────────────────────────────────
const lato = (icona, conto = '') => `<span>${icona}${conto ? `<small>${conto}</small>` : ''}</span>`;

function schermoInstagram(c, o) {
  const p = dati(o, 'instagram');
  return telefono('ig scuro', '', `<div class="pieno">
    ${media(c, o, c.id, true)}
    <div class="sopra"><b class="titolo-reels">Reels</b>${I.camera}</div>
    <div class="lato">
      ${lato(I.cuore, metrica(c, 'likes'))}${lato(I.commento, metrica(c, 'comments'))}${lato(I.riposta)}
      ${lato(I.invia, metrica(c, 'shares'))}${lato(I.salva)}${lato(I.punti)}${avatar(o, 'instagram', 'disco quadrato')}
    </div>
    <div class="sotto">
      <div class="riga-chi">${avatar(o, 'instagram')}<b>${esc(p.username)}</b><span class="segui">Segui</span></div>
      <div class="didascalia">${testo(c, 'instagram', L.PIATTAFORME.instagram.taglioReel, o.altro)}</div>
      <div class="pillole"><span>${I.nota}${esc(p.username)} · Audio originale</span></div>
    </div>
    ${zone(o)}
  </div>`, barraIg(o));
}

function schermoFacebook(c, o) {
  return telefono('fb scuro', '', `<div class="pieno">
    ${media(c, o, c.id, true)}
    <div class="sopra"><b class="titolo-reels">Reels</b><span class="destra">${I.cerca}${I.persona}</span></div>
    <div class="lato">${lato(I.pollice, metrica(c, 'likes', 'facebook'))}${lato(I.commento, metrica(c, 'comments', 'facebook'))}${lato(I.avanti, metrica(c, 'shares', 'facebook'))}${lato(I.punti)}</div>
    <div class="sotto">
      <div class="riga-chi">${avatar(o, 'facebook')}<b>${esc(nomeDi(o, 'facebook'))}</b><span class="segui">Segui</span></div>
      <div class="didascalia">${testo(c, 'facebook', L.PIATTAFORME.facebook.taglioReel, o.altro)}</div>
      <div class="pillole"><span>${I.nota}Audio originale</span></div>
    </div>
    ${zone(o)}
  </div>`, '');
}

function schermoTiktok(c, o) {
  const p = dati(o, 'tiktok');
  return telefono('tt scuro', '', `<div class="pieno">
    ${media(c, o, c.id, true)}
    <div class="sopra tt-sopra"><span></span><span><i>Seguiti</i><b>Per te</b></span>${I.cerca}</div>
    <div class="lato">
      <span class="tt-chi">${avatar(o, 'tiktok')}<em>+</em></span>
      ${lato(I.cuorePieno, metrica(c, 'likes', 'tiktok') || '0')}${lato(I.commentoPieno, metrica(c, 'comments', 'tiktok') || '0')}
      ${lato(I.salvaPieno, '0')}${lato(I.avanti, metrica(c, 'shares', 'tiktok') || 'Condividi')}${avatar(o, 'tiktok', 'disco')}
    </div>
    <div class="sotto">
      <div class="riga-chi"><b>${esc(p.nome)}</b></div>
      <div class="didascalia">${testo(c, 'tiktok', L.PIATTAFORME.tiktok.taglioReel, o.altro)}</div>
      <div class="audio">${I.nota}suono originale · ${esc(p.username)}</div>
    </div>
    ${zone(o)}
  </div>`, barraTt);
}

function storia(c, canale, o) {
  const quanti = 3;
  return telefono(`${canale === 'facebook' ? 'fb' : 'ig'} scuro`, '', `<div class="pieno storia">
    ${media(c, o, c.id, true)}
    <div class="barre">${'<i></i>'.repeat(quanti)}</div>
    <div class="storia-testa">${avatar(o, canale)}<b>${esc(nomeDi(o, canale))}</b><small>1 h</small><span class="destra">${I.punti}${I.chiudi}</span></div>
    ${zone(o)}
  </div>`, `<div class="storia-piede"><span>${canale === 'facebook' ? 'Rispondi...' : 'Invia un messaggio'}</span>${canale === 'facebook' ? I.pollice : I.cuore}${canale === 'facebook' ? '' : I.invia}</div>`);
}

function feedInstagram(c, o) {
  const p = dati(o, 'instagram');
  const reel = L.tipoDi(c) === 'reel';
  const conti = k => metrica(c, k) ? `<small>${metrica(c, k)}</small>` : '';
  const mi = metrica(c, 'likes');
  const testa = `<div class="tel-testa ig-testa">${I.indietro}<b>Post</b><span></span></div>`;
  const corpo = `
    <div class="ig-chi">${avatar(o, 'instagram')}<div><b>${esc(p.username)}</b><small>${esc(p.luogo || p.nome)}</small></div>${I.punti}</div>
    <div class="ig-media ${reel ? 'quadro' : ''}">${media(c, o, c.id, reel)}
      ${reel && !o.video ? `<span class="grande-play">${I.play}</span><span class="tondo">${I.muto}</span>` : ''}
      ${c.carosello ? '<span class="pallini"><i></i><i></i><i></i><i></i></span>' : ''}</div>
    <div class="ig-azioni"><span>${I.cuore}${conti('likes')}</span><span>${I.commento}${conti('comments')}</span><span>${I.riposta}</span><span>${I.invia}${conti('shares')}</span><span class="destra">${I.salva}</span></div>
    ${mi ? `<div class="ig-piace">Piace a <b>${mi} persone</b></div>` : ''}
    <div class="ig-testo">${testo(c, 'instagram', L.PIATTAFORME.instagram.taglio, o.altro, `<b>${esc(p.username)}</b> `)}</div>
    <div class="ig-data">${esc(dataEstesa(c))}</div>`;
  return telefono('ig', testa, corpo, barraIg(o));
}

function feedFacebook(c, o) {
  const testa = `<div class="tel-testa fb-barra">${I.indietro}<b>Post</b><span class="destra">${I.cerca}</span></div>`;
  return telefono('fb', testa, postFacebook(c, o), '');
}

// TikTok non ha un feed a riquadri: i post con foto si vedono a schermo intero.
// I comandi nativi del video finirebbero sotto le scritte e i tasti del finto
// telefono: stanno in una barra a parte, sotto.
export function anteprima(c, canale, posizione, o) {
  const schermo = vista(c, canale, posizione, o);
  return schermo.includes('<video') ? `<div class="video-con-comandi">${schermo}${comandiVideo}</div>` : schermo;
}

const SUONO = '<path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor"/>';
const ICONE = {
  riproduci: piena('<path d="M8 5.5v13l10.5-6.5z"/>'),
  pausa: piena('<path d="M7 5h3.5v14H7zM13.500 5H17v14h-3.500z"/>'),
  suono: linea(SUONO + '<path d="M15.500 9a4 4 0 0 1 0 6M18.500 6.500a7.500 7.500 0 0 1 0 11"/>'),
  muto: linea(SUONO + '<path d="m16 9.500 5 5M21 9.500l-5 5"/>'),
};

// Una riga sola. Il volume è quello del dispositivo: qui basta acceso o spento.
const comandiVideo = `<div class="video-comandi">
  <button type="button" data-video="play" aria-label="Metti in pausa">${ICONE.pausa}</button>
  <input type="range" data-video="tempo" min="0" max="1000" value="0" aria-label="Punto del video">
  <span data-video="durata">0:00</span>
  <button type="button" data-video="audio" aria-label="Attiva l'audio">${ICONE.muto}</button>
</div>`;

const minuti = s => Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '0:00';
const videoDi = el => el.closest('.video-con-comandi')?.querySelector('video');

// Ridisegnando si riusa lo stesso <video>: ricrearlo lo farebbe ricaricare da capo
// (schermo nero a ogni modifica). Spostato nello stesso istante, continua a suonare.
// Quelli che non servono più si svuotano, o continuano a scaricare in memoria.
export function tenendoIVideo(radice, disegno) {
  const prima = [...radice.querySelectorAll('video')];
  disegno();
  radice.querySelectorAll('video').forEach(nuovo => {
    const src = nuovo.getAttribute('src');
    const i = prima.findIndex(v => (v.dataset.origine || v.getAttribute('src')) === src);
    if (i < 0) return;
    const [vecchio] = prima.splice(i, 1);
    const poster = nuovo.getAttribute('poster');
    if (poster && vecchio.getAttribute('poster') !== poster) vecchio.setAttribute('poster', poster);
    nuovo.removeAttribute('src'); nuovo.load();
    nuovo.replaceWith(vecchio);
    allinea(vecchio);
  });
  prima.forEach(v => { v.pause(); v.removeAttribute('src'); v.load(); });
}

// Sopra il video: la rotellina mentre carica, l'avviso se il browser non lo legge.
function stato(v) {
  const rotto = !!v.error || (v.readyState >= 1 && !v.videoWidth);
  // La copia leggera non va: si passa all'originale.
  if (rotto && v.dataset.riserva) {
    v.dataset.origine = v.getAttribute('src');
    v.src = v.dataset.riserva;
    delete v.dataset.riserva;
    v.play().catch(() => {});
    return;
  }
  v.parentElement?.classList.toggle('video-rotto', rotto);
  v.parentElement?.classList.toggle('video-attesa', !rotto && v.readyState < 3);
}

// La barra segue il video: cosa mostra dipende solo dallo stato di quest'ultimo.
function allinea(v) {
  stato(v);
  const barra = v.closest('.video-con-comandi')?.querySelector('.video-comandi');
  if (!barra) return;
  const q = n => barra.querySelector(`[data-video="${n}"]`);
  // L'icona si cambia solo quando serve: ridisegnarla a ogni istante farebbe perdere il tocco.
  const tasto = (n, icona, nome) => {
    const el = q(n);
    if (el.dataset.icona === icona) return;
    el.dataset.icona = icona;
    el.innerHTML = ICONE[icona];
    el.setAttribute('aria-label', nome);
  };
  tasto('play', v.paused ? 'riproduci' : 'pausa', v.paused ? 'Riproduci' : 'Metti in pausa');
  tasto('audio', v.muted ? 'muto' : 'suono', v.muted ? "Attiva l'audio" : "Togli l'audio");
  const parte = v.duration > 0 ? v.currentTime / v.duration : 0;
  q('tempo').value = Math.round(parte * 1000);
  q('tempo').style.setProperty('--p', parte * 100 + '%');
  q('durata').textContent = `${minuti(v.currentTime)} / ${minuti(v.duration)}`;
}

if (typeof document !== 'undefined') {
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-video], .video-con-comandi video');
    const v = el && videoDi(el);
    if (!v) return;
    if (el === v || el.dataset.video === 'play') v.paused ? v.play().catch(() => {}) : v.pause();
    else if (el.dataset.video === 'audio') v.muted = !v.muted;
  });
  document.addEventListener('input', e => {
    const cosa = e.target.dataset?.video;
    const v = cosa && videoDi(e.target);
    if (!v) return;
    if (cosa === 'tempo' && v.duration > 0) {
      v.currentTime = e.target.value / 1000 * v.duration;
      e.target.style.setProperty('--p', e.target.value / 10 + '%');
    }
  });
  // Gli eventi dei video non risalgono: si ascoltano in cattura.
  ['loadstart', 'loadedmetadata', 'loadeddata', 'canplay', 'playing', 'waiting', 'error', 'timeupdate', 'play', 'pause', 'volumechange', 'seeked'].forEach(tipo =>
    document.addEventListener(tipo, e => { if (e.target.tagName === 'VIDEO') allinea(e.target); }, true));
}

function vista(c, canale, posizione, o) {
  if (posizione === 'storia') return storia(c, canale, o);
  if (canale === 'tiktok') return schermoTiktok(c, o);
  if (posizione === 'feed') return canale === 'facebook' ? feedFacebook(c, o) : feedInstagram(c, o);
  return canale === 'facebook' ? schermoFacebook(c, o) : schermoInstagram(c, o);
}
