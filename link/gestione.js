// Gestione del mini sito link/ (gardenhub.it/link/). Scrive link_bio/contenuti, link_bio/foto e link_bio/foto_<posto>.
// La pagina pubblica usa i valori di default.js per tutto quello che qui non viene salvato.
const MODULE_ID = 'link';
const SEZIONE = 'gestione';
const LINGUE = ['it', 'en', 'de', 'fr'];
const NOMI = { it: 'Italiano', en: 'Inglese', de: 'Tedesco', fr: 'Francese' };
const FOTO_OK = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const MAX_CHARS = 800000;   // un documento Firestore arriva a 1 MB

const MOMENTI = ['d1', 'd2', 'd3', 'd4', 'd5'];
const CARD = [['alloggi', 'homes', 'alloggi'], ['pet', 'pet', 'pet'], ['animazione', 'fun', 'animazione'], ['cucina', 'food', 'cucina'],
  ['spiaggia', 'beach', 'spiaggia'], ['camping', 'camp', 'piazzole'], ['mappa', 'map', 'mappa']];
const CONTATTI = [['telefono', 'Telefono', '+39 366 8244322'], ['whatsapp', 'WhatsApp (se vuoto usa il telefono)', '+39 366 8244322'],
  ['mappa', 'Dove siamo (link Google Maps)', 'https://maps.app.goo.gl/…'], ['instagram', 'Instagram (link)', 'https://www.instagram.com/…'], ['facebook', 'Facebook (link)', 'https://www.facebook.com/…']];
const SEZIONI = [['momenti', 'Una giornata da noi'], ['scopri', 'La tua vacanza'], ['faq', 'Domande frequenti']];
const CHIAVI = ['claim', 'offK', 'offH', 'offP', ...MOMENTI.flatMap(m => [m + 'a', m + 'b']), 'homesSub', ...CARD.map(c => c[1])];

let ED = null;          // quello che si sta modificando
let FOTO = {};          // posto -> data URL personalizzata
let INDICE = {};        // posto -> data di caricamento
let letto_il = '';      // versione letta: se cambia nel frattempo non si sovrascrive
let modificato = false;

const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 2600); }
function waitFb() { return new Promise(r => window._fbReady ? r() : window.addEventListener('firebase-ready', () => r(), { once: true })); }
function gate(msg) { $('#gate-testo').textContent = msg; $('#gate').style.display = 'block'; }
function avviso(msg) { const a = $('#avviso'); a.textContent = msg; a.style.display = msg ? 'block' : 'none'; }

// Le risposte predefinite sono in HTML: qui si modificano come testo semplice.
function daHtml(h) {
  const d = document.createElement('div'); d.innerHTML = h;
  return [...d.children].map(el => el.tagName === 'UL' || el.tagName === 'OL'
    ? [...el.children].map(li => '- ' + li.textContent.trim()).join('\n')
    : el.textContent.trim()).filter(Boolean).join('\n\n');
}
const testoDef = k => Object.fromEntries(LINGUE.map(l => [l, T[l][k]]));
const faqDef = () => FAQ.it.map((_, i) => ({
  d: Object.fromEntries(LINGUE.map(l => [l, FAQ[l][i][0]])),
  r: Object.fromEntries(LINGUE.map(l => [l, daHtml(FAQ[l][i][1])]))
}));
const vuoto = () => Object.fromEntries(LINGUE.map(l => [l, '']));
const uguali = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function prepara(c) {
  return {
    testi: Object.fromEntries(CHIAVI.map(k => [k, Object.assign(testoDef(k), (c.testi || {})[k])])),
    offerta: Object.assign({ attiva: true, dal: '', al: '2027-01-06', url: '' }, c.offerta),
    contatti: Object.assign({}, c.contatti),
    extra: (c.extra || []).map(x => ({ url: x.url, t: Object.assign(vuoto(), x.t) })),
    faq: c.faq ? c.faq.map(f => ({ d: Object.assign(vuoto(), f.d), r: Object.assign(vuoto(), f.r) })) : faqDef(),
    spente: c.spente || [],
    tolte: c.tolte || [],
    link: Object.assign(Object.fromEntries(CARD.map(([id]) => [id, ''])), c.link),
    sezioni: Object.assign({}, c.sezioni)
  };
}

// ── Campi ────────────────────────────────────────────────────────────────
// Ogni campo è legato a ED con un percorso ("testi.claim.it", "faq.0.r.de").
const leggiPercorso = p => p.split('.').reduce((o, k) => o[k], ED);
function scriviPercorso(p, v) { const k = p.split('.'), u = k.pop(); k.reduce((o, x) => o[x], ED)[u] = v; }
document.addEventListener('input', e => {
  const p = e.target.dataset.p;
  if (!p || !ED) return;
  scriviPercorso(p, e.target.type === 'checkbox' ? e.target.checked : e.target.value);
  modificato = true;
});

function campo(p, etichetta, { area, tipo = 'text', ph = '' } = {}) {
  const v = esc(leggiPercorso(p));
  const id = 'f-' + p.replace(/\./g, '-');
  return `<div class="field"><label for="${id}">${etichetta}</label>${area
    ? `<textarea class="corto" id="${id}" data-p="${p}">${v}</textarea>`
    : `<input id="${id}" type="${tipo}" data-p="${p}" value="${v}" placeholder="${esc(ph)}">`}</div>`;
}
// Testo nelle quattro lingue: l'italiano in vista, le altre a tendina.
function multi(p, etichetta, opz) {
  return '<div>' + campo(p + '.it', etichetta, opz) +
    `<details class="trad"><summary>Traduzioni (se vuote si vede l'italiano)</summary>${LINGUE.slice(1).map(l => campo(p + '.' + l, NOMI[l], opz)).join('')}</details></div>`;
}
const spunta = (attiva, etichetta, onchange) => `<label class="interr"><input type="checkbox" ${attiva ? 'checked' : ''} onchange="${onchange}">${etichetta}</label>`;

function accendi(id, si) { ED.spente = ED.spente.filter(x => x !== id); if (!si) ED.spente.push(id); modificato = true; }
function sezione(id, si) { ED.sezioni[id] = si; modificato = true; }

function elimina(id) { if (!confirm('Eliminare questa card dalla pagina? Potrai ripristinarla.')) return; ED.tolte.push(id); modificato = true; disegna(); }
function recupera(id) { ED.tolte = ED.tolte.filter(x => x !== id); modificato = true; disegna(); }
function eliminate(ids, nome) {
  const tolte = ids.filter(id => ED.tolte.includes(id));
  return tolte.length ? `<div class="riga tutta"><div class="nota" style="margin:0 0 6px">Card eliminate</div><div class="az" style="margin:0">${tolte.map(id => `<button class="btn ghost" onclick="recupera('${id}')">Ripristina «${esc(nome(id))}»</button>`).join('')}</div></div>` : '';
}

function fotoHtml(slot, file, nome) {
  return `<div class="foto-item"><div class="prev" style="background-image:url('${FOTO[slot] || 'img/' + file + '.jpg'}')"></div>
    <div class="info"><div class="nome">${esc(nome)}</div><div class="stato">${FOTO[slot] ? 'Foto caricata' : 'Foto predefinita'}</div>
    <div class="btns"><button class="btn ghost" onclick="scegliFile('${slot}')">Cambia</button>${FOTO[slot] ? `<button class="btn danger" onclick="ripristinaFoto('${slot}')">Ripristina</button>` : ''}</div></div></div>`;
}

function rigaCard(id, file, nome, chiavi, conLink) {
  if (ED.tolte.includes(id)) return '';
  return `<div class="riga">${spunta(!ED.spente.includes(id), 'Visibile', `accendi('${id}', this.checked)`)}
    <div class="foto-grid" style="margin-bottom:10px">${fotoHtml(id, file, nome)}</div>
    ${chiavi.map(([k, et]) => multi('testi.' + k, et || 'Titolo')).join('')}
    ${conLink ? campo('link.' + id, 'Dove porta (vuoto = pagina del sito)', { tipo: 'url', ph: 'https://www.gardenriver.it/it/' + PAGES[id].it }) : ''}
    <div class="az"><button class="btn danger" onclick="elimina('${id}')">Elimina card</button></div></div>`;
}

function disegna() {
  // Le tendine aperte restano aperte quando si ridisegna.
  const aperte = new Set([...document.querySelectorAll('details.trad[open]')].map(d => d.previousElementSibling.querySelector('[data-p]').dataset.p));
  $('#box-offerta').innerHTML =
    spunta(ED.offerta.attiva, 'Mostra la card dell\'offerta', 'ED.offerta.attiva=this.checked;modificato=true') +
    multi('testi.offK', 'Riga piccola in alto') + multi('testi.offH', 'Scritta grande') + multi('testi.offP', 'Riga sotto') +
    `<div class="due">${campo('offerta.dal', 'Dal (facoltativo)', { tipo: 'date' })}${campo('offerta.al', 'Fino al (compreso)', { tipo: 'date' })}</div>` +
    campo('offerta.url', 'Dove porta (vuoto = pagina Prenota Prima del sito)', { tipo: 'url', ph: 'https://…' });
  $('#box-claim').innerHTML = multi('testi.claim', 'Testo sotto «Garden River»', { area: true });
  $('#foto-hero').innerHTML = [1, 2, 3, 4].map(i => fotoHtml('hero' + i, 'hero' + i, 'Foto ' + i)).join('');
  $('#box-momenti').innerHTML = MOMENTI.map(m => rigaCard(m, m, ED.testi[m + 'b'].it, [[m + 'a', 'Momento'], [m + 'b', 'Titolo']])).join('') +
    eliminate(MOMENTI, m => ED.testi[m + 'b'].it);
  $('#box-scopri').innerHTML = CARD.map(([id, k, file]) =>
    rigaCard(id, file, ED.testi[k].it, id === 'alloggi' ? [[k, 'Titolo'], ['homesSub', 'Sottotitolo']] : [[k, 'Titolo']], true)).join('') +
    eliminate(CARD.map(c => c[0]), id => ED.testi[CARD.find(c => c[0] === id)[1]].it);
  $('#box-contatti').innerHTML = CONTATTI.map(([k, et, ph]) => {
    if (ED.contatti[k] === undefined) ED.contatti[k] = '';
    return campo('contatti.' + k, et, { ph });
  }).join('');
  $('#box-extra').innerHTML = ED.extra.map((_, i) => `<div class="riga">${multi('extra.' + i + '.t', 'Testo del link')}${campo('extra.' + i + '.url', 'Indirizzo', { tipo: 'url', ph: 'https://…' })}
    <div class="az"><button class="btn danger" onclick="togli('extra',${i})">Elimina</button></div></div>`).join('');
  $('#box-faq').innerHTML = ED.faq.map((f, i) => `<div class="riga">${multi('faq.' + i + '.d', 'Domanda')}${multi('faq.' + i + '.r', 'Risposta', { area: true })}
    <div class="az"><button class="btn ghost" onclick="sposta(${i},-1)" ${i ? '' : 'disabled'}>Su</button><button class="btn ghost" onclick="sposta(${i},1)" ${i < ED.faq.length - 1 ? '' : 'disabled'}>Giù</button><button class="btn danger" onclick="togli('faq',${i})">Elimina</button></div></div>`).join('');
  $('#box-sezioni').innerHTML = SEZIONI.map(([id, n]) => spunta(ED.sezioni[id] !== false, n, `sezione('${id}', this.checked)`)).join('');
  document.querySelectorAll('details.trad').forEach(d => { if (aperte.has(d.previousElementSibling.querySelector('[data-p]').dataset.p)) d.open = true; });
}

function togli(lista, i) { if (!confirm('Eliminare questa voce?')) return; ED[lista].splice(i, 1); modificato = true; disegna(); }
function sposta(i, v) { const [x] = ED.faq.splice(i, 1); ED.faq.splice(i + v, 0, x); modificato = true; disegna(); }
function extraAggiungi() { ED.extra.push({ url: '', t: vuoto() }); modificato = true; disegna(); }
function faqAggiungi() { ED.faq.push({ d: vuoto(), r: vuoto() }); modificato = true; disegna(); }
function faqRipristina() { if (!confirm('Tornare alle domande predefinite?')) return; ED.faq = faqDef(); modificato = true; disegna(); }

// ── Foto: si salvano subito, ridimensionate ─────────────────────────────
function scegliFile(slot) {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = 'image/*';
  inp.onchange = () => { if (inp.files[0]) caricaFoto(slot, inp.files[0]); };
  inp.click();
}
function ridimensiona(file, maxLato) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const k = Math.min(1, maxLato / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      let q = 0.78, out = c.toDataURL('image/jpeg', q);
      while (out.length > MAX_CHARS && q > 0.4) { q -= 0.1; out = c.toDataURL('image/jpeg', q); }
      out.length > MAX_CHARS ? reject(new Error('troppo grande')) : resolve(out);
    };
    img.onerror = () => reject(new Error('immagine non valida'));
    img.src = url;
  });
}
async function salvaIndice(slot, valore) {
  const { db, doc, getDoc, setDoc } = window._fb;
  const rif = doc(db, 'link_bio', 'foto');
  const s = await getDoc(rif);
  const indice = s.exists() ? JSON.parse(s.data().json || '{}') : {};
  if (valore) indice[slot] = valore; else delete indice[slot];
  await setDoc(rif, { json: JSON.stringify(indice) });
  INDICE = indice;
}
async function caricaFoto(slot, file) {
  try {
    toast('Caricamento…');
    const dataUrl = await ridimensiona(file, slot.startsWith('hero') ? 1400 : 900);
    const { db, doc, setDoc } = window._fb;
    const ora = new Date().toISOString();
    await setDoc(doc(db, 'link_bio', 'foto_' + slot), { data_url: dataUrl, aggiornato_il: ora });
    await salvaIndice(slot, ora);
    FOTO[slot] = dataUrl;
    disegna();
    toast('Foto aggiornata');
  } catch (e) { console.error(e); toast('Caricamento non riuscito'); }
}
async function ripristinaFoto(slot) {
  if (!confirm('Tornare alla foto predefinita? Quella caricata viene eliminata.')) return;
  try {
    const { db, doc, deleteDoc } = window._fb;
    await salvaIndice(slot, null);
    await deleteDoc(doc(db, 'link_bio', 'foto_' + slot));
    delete FOTO[slot];
    disegna();
    toast('Foto ripristinata');
  } catch (e) { console.error(e); toast('Operazione non riuscita'); }
}

// ── Salvataggio ──────────────────────────────────────────────────────────
// Si salva solo ciò che è diverso dai predefiniti, così le modifiche al codice continuano ad arrivare.
function daSalvare() {
  const c = {
    testi: Object.fromEntries(CHIAVI.filter(k => !uguali(ED.testi[k], testoDef(k))).map(k => [k, ED.testi[k]])),
    offerta: ED.offerta,
    contatti: Object.fromEntries(Object.entries(ED.contatti).filter(([, v]) => v.trim()).map(([k, v]) => [k, v.trim()])),
    extra: ED.extra.filter(x => x.url.trim() && x.t.it.trim()).map(x => ({ url: x.url.trim(), t: x.t })),
    spente: ED.spente,
    tolte: ED.tolte,
    link: Object.fromEntries(Object.entries(ED.link).filter(([, v]) => v.trim()).map(([k, v]) => [k, v.trim()])),
    sezioni: ED.sezioni
  };
  const faq = ED.faq.filter(f => f.d.it.trim() && f.r.it.trim());
  if (!uguali(faq, faqDef())) c.faq = faq;
  return c;
}
const abilitaSalva = si => document.querySelectorAll('.b-salva').forEach(b => b.disabled = !si);
async function salva() {
  const url = [...ED.extra.map(x => x.url), ED.offerta.url, ...Object.values(ED.link), ED.contatti.mappa, ED.contatti.instagram, ED.contatti.facebook];
  if (url.some(u => u && u.trim() && !/^(https?:|tel:|mailto:)/i.test(u.trim()))) return toast('Un indirizzo non inizia con https://');
  if (ED.extra.some(x => !x.url.trim() || !x.t.it.trim())) return toast('Completa o elimina i link aggiuntivi vuoti');
  if (ED.faq.some(f => !f.d.it.trim() || !f.r.it.trim())) return toast('Completa o elimina le domande vuote');
  abilitaSalva(false);
  try {
    const { db, doc, getDoc, setDoc } = window._fb;
    const rif = doc(db, 'link_bio', 'contenuti');
    const s = await getDoc(rif);
    if ((s.exists() ? s.data().aggiornato_il : '') !== letto_il) {
      avviso('Qualcun altro ha salvato nel frattempo. Ricarica la pagina prima di salvare.');
    } else {
      const ora = new Date().toISOString();
      await setDoc(rif, { json: JSON.stringify(daSalvare()), aggiornato_il: ora });
      letto_il = ora; modificato = false;
      toast('Contenuti salvati');
    }
  } catch (e) { console.error(e); toast('Errore salvataggio'); }
  abilitaSalva(true);
}
window.addEventListener('beforeunload', e => { if (modificato) e.preventDefault(); });

async function carica() {
  ED = prepara({});
  disegna();
  await waitFb();
  const { db, doc, getDoc } = window._fb;
  try {
    const [c, f] = await Promise.all([getDoc(doc(db, 'link_bio', 'contenuti')), getDoc(doc(db, 'link_bio', 'foto'))]);
    letto_il = c.exists() ? c.data().aggiornato_il : '';
    ED = prepara(c.exists() ? JSON.parse(c.data().json) : {});
    INDICE = f.exists() ? JSON.parse(f.data().json || '{}') : {};
    await Promise.all(Object.keys(INDICE).map(async slot => {
      const s = await getDoc(doc(db, 'link_bio', 'foto_' + slot));
      const url = s.exists() ? s.data().data_url : '';
      // Finisce nell'HTML della pagina: si accetta solo un'immagine in base64, mai altro testo.
      if (FOTO_OK.test(url)) FOTO[slot] = url;
    }));
    disegna();
    abilitaSalva(true);
  } catch (e) {
    // Senza aver letto quello che c'è non si salva, per non sovrascriverlo.
    console.error('Lettura:', e);
    avviso('Non riesco a leggere i contenuti salvati: il salvataggio è disattivato. Controlla la connessione e le regole Firestore di «link_bio».');
  }
}

// ── Schede e tendine, come nella gestione Area ospite ────────────────────
function vaiTab(t) {
  document.querySelectorAll('.tabs-g button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
  document.querySelectorAll('.tabpane').forEach(p => p.classList.toggle('on', p.id === 'tab-' + t));
}
const SUGGERIMENTI = {
  'Offerta in evidenza': 'La card grande sopra il preventivo', 'Frase di benvenuto': 'Sotto il nome del villaggio', 'Foto di apertura': 'Le foto che si alternano in cima',
  'Una giornata da noi': 'Le card verticali da sfogliare', 'La tua vacanza': 'Alloggi, cane, animazione, cibo, spiaggia…',
  'Contatti e social': 'Telefono, WhatsApp, mappa e social', 'Link aggiuntivi': 'Altri collegamenti da mettere in pagina',
  'Domande frequenti': 'Le risposte in fondo alla pagina', 'Sezioni visibili': 'Accendi o spegni interi blocchi'
};
function accordion() {
  document.querySelectorAll('.tabpane').forEach(p => {
    [...p.children].filter(c => c.classList.contains('card')).forEach((c, i) => {
      const h = c.querySelector(':scope > h3'), d = document.createElement('details');
      d.className = 'card acc'; if (i === 0) d.open = true;
      const sm = document.createElement('summary'), w = document.createElement('div'), body = document.createElement('div');
      w.appendChild(h); const s = document.createElement('small'); s.textContent = SUGGERIMENTI[h.textContent] || ''; w.appendChild(s);
      sm.appendChild(w); body.className = 'acc-body';
      while (c.firstChild) body.appendChild(c.firstChild);
      d.appendChild(sm); d.appendChild(body); c.replaceWith(d);
    });
  });
}
accordion();

(function avvio() {
  hydrateIcons();
  let s = null, sez = {};
  try {
    s = JSON.parse(sessionStorage.getItem('gr_session') || 'null');
    sez = ((JSON.parse(sessionStorage.getItem('gr_permessi') || '{}').moduli || {})[MODULE_ID] || {}).sezioni || {};
  } catch (e) {}
  if (!s || !s.nome) return gate('Accedi dalla Hub Garden River per gestire il link in bio.');
  if (s.ruolo !== 'admin' && sez[SEZIONE] !== true) return gate('Il tuo profilo non ha i permessi per gestire il link in bio. Chiedi all\'amministratore di abilitarti dalla Hub.');
  $('#app').style.display = 'block';
  carica();
})();
