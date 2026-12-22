// Interfaccia della sezione Social: Produzione (tutti i contenuti da realizzare,
// ognuno con la sua scheda), Calendario, Feed e Risultati.
import * as L from './logica.js?v=65';
import * as S from './scheda.js?v=65';
import * as A from './analisi.js?v=65';
import * as V from './analisi-viste.js?v=65';
import { apriDati, nuovoId, DEMO } from './dati.js?v=68';
import { anteprima, posizioni, profilo, tenendoIVideo, ZONE_HTML } from './anteprime.js?v=67';
import { apriEsporta } from './esporta.js?v=66';

const HUB_URL = '../';
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const oggi = () => L.isoDi(new Date());

let dati = null;
let sessione = null;
let contenuti = [];
let copertine = new Map();
let datiProfilo = {};      // foto, numeri e storie in evidenza dei profili veri
let campagne = null;       // pubblicita' di Meta, lette dalla funzione cloud
let storico = {};          // andamento giorno per giorno, scritto dalla funzione cloud
let extra = {};            // pubblico, storie e altri profili
const ui = {
  giorniAperti: new Set(), nuovaCategoria: '', vista: 'produzione', copione: 'mancano', parte: 'piano', settimana: null, banca: false, quandoBanca: '', categoria: null, categoriaDaAggiungere: '', impostazioniLette: false, schede: new Set(), cerca: '', nuovaIdea: '', giro: false, mese: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  scelto: null,        // contenuto da piazzare sul calendario
  feed: null,          // contenuto in anteprima nel feed
  altro: false,
  canale: 'instagram',
  posizione: null,     // 'schermo' | 'feed' | 'storia'
  zone: false,         // mostra le parti coperte dai comandi
  pulito: false,       // profilo senza i segni di programmazione
  bio: false,
  ordina: 'condivisioni',
  canaleRis: 'instagram',
  periodo: 'tutto',
  analisi: 'riepilogo',  // riepilogo | quando | ingredienti | pubblico
  daSegnare: 5,
  ricetta: false,
  tutteRighe: false,
  campagna: 'tutte',
  adsLivello: 'campagne',
  adsPeriodo: 'ultimi30',
  adsDentro: null,       // { campagna } oppure { gruppo }: filtro come in Gestione inserzioni
  adsOrdine: 'spesa',
  caricato: false,
};
let scheda = null;     // { id|null, bozza, base (ultima versione dal server), aperte, copertina }
const eliminati = new Set();   // caricamenti ancora in corso non devono ricreare file
const videoProva = new Map();   // id → video scelto dal dispositivo, solo per l'anteprima (non si carica)

const trova = id => contenuti.find(c => c.id === id);
const admin = () => sessione && sessione.ruolo === 'admin';
// Calendario, Feed e Risultati mostrano solo i contenuti presi in carico.
const miei = () => contenuti.filter(c => L.mia(c) && c.esito !== 'scartata');
const perData = (a, b) => (a.data || '9999').localeCompare(b.data || '9999') || titoloDi(a).localeCompare(titoloDi(b));
const esporta = lista => apriEsporta({ lista, copertine, toast });

// ── Navigazione ────────────────────────────────────────────────────────────
window.toggleNavGroup = btn => { btn.classList.toggle('collapsed'); btn.nextElementSibling.classList.toggle('collapsed'); };
window.toggleDrawer = open => {
  $('drawer').classList.toggle('open', open);
  $('drawer-overlay').classList.toggle('open', open);
  document.body.classList.toggle('drawer-open', open);
};
window.doLogout = () => {
  sessionStorage.removeItem('gr_session'); sessionStorage.removeItem('gr_permessi');
  try { localStorage.removeItem('gr_session_persist'); } catch (e) {}
  location.href = HUB_URL;
};

let timerToast = null;
function toast(testo, errore) {
  const t = $('toast');
  t.textContent = testo;
  t.className = 'sc-toast visibile' + (errore ? ' errore' : '');
  clearTimeout(timerToast);
  timerToast = setTimeout(() => { t.className = 'sc-toast'; }, errore ? 6000 : 2600);
}
async function prova(fn, ok) {
  try { await fn(); if (ok) toast(ok); return true; }
  catch (e) { console.error(e); toast('Non salvato: ' + (e.code || e.message), true); return false; }
}
// Chi ha fatto cosa: ogni salvataggio aggiunge una riga al registro del contenuto
// (le ultime 40; due modifiche della stessa persona ravvicinate si fondono).
const ETICHETTE_CAMPO = { titolo: 'il titolo', nota: "l'idea", fattibilita: 'quando girarlo', scene: 'lo script', didascalia: 'la didascalia',
  copertinaTesto: 'il testo in copertina', testi: 'i testi', piattaforme: 'le piattaforme', programmati: 'la programmazione', riferimenti: 'i link di riferimento',
  ingredienti: 'gli ingredienti', video: 'il video', ora: "l'ora", formato: 'il formato', tipo: 'il tipo', invito: "l'invito", copione: 'il copione' };
function descriviModifica(campi) {
  const voci = [], altri = [];
  Object.keys(campi).forEach(k => {
    if (['aggiornato', 'aggiornatoDa', 'registro', 'creato', 'creatoDa'].includes(k)) return;
    if (k === 'stato') voci.push('stato: ' + L.nomeStato(campi.stato));
    else if (k === 'data') voci.push(campi.data ? 'data: ' + L.dataLunga(campi.data) : 'data tolta');
    else if (k === 'pilastro') voci.push('categoria: ' + (campi.pilastro || 'nessuna'));
    else if (k === 'esito') voci.push(campi.esito === 'scartata' ? 'scartato dalle proposte' : campi.esito === 'tenuta' ? 'preso nei suoi contenuti' : 'ripristinato');
    else if (ETICHETTE_CAMPO[k]) altri.push(ETICHETTE_CAMPO[k]);
  });
  if (altri.length) voci.push('modificato ' + altri.join(', '));
  return voci.join(' · ');
}
function conRegistro(c, campi) {
  const cosa = descriviModifica(campi);
  if (!cosa || !sessione) return {};
  const ora = Date.now(), chi = sessione.nome;
  const registro = [...(c?.registro || [])];
  const ultima = registro[registro.length - 1];
  if (ultima && ultima.chi === chi && ora - ultima.quando < 10 * 60000) {
    registro[registro.length - 1] = { chi, quando: ora, cosa: [...new Set([...ultima.cosa.split(' · '), ...cosa.split(' · ')])].join(' · ') };
  } else registro.push({ chi, quando: ora, cosa });
  return { registro: registro.slice(-40) };
}
// Per i contenuti nuovi: chi li ha creati.
const nascita = () => ({ creatoDa: sessione.nome, registro: [{ chi: sessione.nome, quando: Date.now(), cosa: 'creato' }] });
const salva = (id, campi, ok) => prova(() => dati.salva(id, { ...campi, ...conRegistro(trova(id), campi), aggiornato: Date.now(), aggiornatoDa: sessione.nome }), ok);

// ── Pezzi comuni ───────────────────────────────────────────────────────────
const badge = stato => `<span class="sc-badge st-${esc(stato)}">${esc(L.nomeStato(stato))}</span>`;
const titoloDi = c => c.titolo || 'Senza titolo';
const vuoto = testo => `<div class="sc-vuoto">${testo}</div>`;
const GLIFI = {
  instagram: '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5.5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r="1" fill="currentColor" stroke="none"/></svg>',
  facebook: '<svg viewBox="0 0 24 24" width="11" height="11" fill="currentColor" aria-hidden="true"><path d="M14 8.5V7c0-.6.4-1 1-1h2V2.5h-2.8C11.6 2.5 10 4.1 10 6.7v1.8H7.5V12H10v9.5h4V12h2.7l.5-3.5H14z"/></svg>',
  tiktok: '<svg viewBox="0 0 24 24" width="11" height="11" fill="currentColor" aria-hidden="true"><path d="M16.5 2h-3.2v12.3a2.6 2.6 0 1 1-2.6-2.6c.3 0 .6 0 .8.1V8.5a5.9 5.9 0 1 0 5 5.8V8.6a7.4 7.4 0 0 0 4.2 1.3V6.700a4.300 4.300 0 0 1-4.200-4.700z"/></svg>',
};
// Icona piena: programmato (o uscito) su quella piattaforma. Vuota: scelta ma non ancora programmata.
function piattaformeCal(c) {
  return `<span class="sc-pfi">${L.piattaformeDi(c).map(p => {
    const fatto = c.stato === 'pubblicato' || !!(c.programmati || {})[p];
    return `<i class="pf-${p} ${fatto ? 'on' : 'off'}" title="${esc(L.PIATTAFORME[p].nome)}: ${c.stato === 'pubblicato' ? 'pubblicato' : fatto ? 'programmato' : 'non ancora programmato'}">${GLIFI[p]}</i>`;
  }).join('')}</span>`;
}
const sigle = c => `<span class="sc-sigle">${L.piattaformeDi(c).map(p => `<i class="pf-${p}">${L.PIATTAFORME[p].sigla}</i>`).join('')}</span>`;

const SENZA_CATEGORIA = 'Senza categoria';
// Un colore fisso per categoria: si riconoscono senza leggere.
const etichettaCat = cat => `<em class="sc-cat cat-${L.coloreDi(cat)}">${esc(cat || SENZA_CATEGORIA)}</em>`;

function riga(c) {
  const manca = L.cosaManca(c);
  const cat = L.categoriaDi(c);
  const scelta = ui.scelto === c.id;
  return `<div class="sc-riga-blocco ${scelta ? 'scelto' : ''}" data-drag="${esc(c.id)}">
    <button class="sc-riga" data-act="apri" data-id="${esc(c.id)}">
      <span class="sc-riga-testo">
        <strong>${esc(titoloDi(c))}</strong>
        <span class="sc-riga-meta">${etichettaCat(cat)}${manca ? `<small>${esc(manca)}</small>` : ''}</span>
      </span>
      ${L.proposta(c) ? `<span class="sc-consigliata">${c.origine === 'piano' ? 'Dal piano' : 'Dalla banca'}</span>` : ''}
      ${c.stato !== 'idea' ? badge(c.stato) : ''}
    </button>
    <button class="sc-link sc-metti" data-act="scegli" data-id="${esc(c.id)}">${scelta ? 'Annulla' : c.data ? 'Cambia giorno · ' + esc(L.dataBreve(c.data)) : 'Metti in calendario'}</button>
  </div>`;
}

// Barra degli strumenti di ogni vista: a sinistra cosa guardi, a destra come.
const barra = (sinistra, destra = '') => `<div class="sc-barra">${sinistra}${destra ? `<div class="sc-barra-destra">${destra}</div>` : ''}</div>`;
const segmenti = (act, attivo, voci, nome) => `<div class="sc-segmenti" role="group" aria-label="${nome}">${voci.map(([v, t]) =>
  `<button class="${attivo === v ? 'attivo' : ''}" data-act="${act}" data-v="${v}" aria-pressed="${attivo === v}">${t}</button>`).join('')}</div>`;
const interruttore = (act, acceso, testo) => `<button class="sc-interruttore" data-act="${act}" role="switch" aria-checked="${acceso}"><i></i>${testo}</button>`;

// ── PRODUZIONE: da una parte le proposte, dall'altra i miei contenuti ──────
// Proposta impaginata come il piano settimanale originale: video di partenza,
// script, cosa serve, primi 3 secondi, passi, scritte e didascalia.
const pezzi = t => String(t || '').split('|').map(x => x.trim()).filter(Boolean);
const sezione = nome => `<h4>${nome}</h4>`;

function tabellaScript(c) {
  const scene = c.scene || [];
  if (!scene.length) return '';
  const cella = (nome, v, classe = '') => `<div class="${classe}"${v ? '' : ' data-vuota'}><small>${nome}</small>${v ? `<span>${esc(v)}</span>` : ''}</div>`;
  return sezione('Lo script, secondo per secondo' + (c.durata ? ' · ' + esc(c.durata) : '')) + `<div class="sc-tabscript">
    <div class="sc-battuta testa"><div>Tempo</div><div>Cosa si vede</div><div>Cosa si dice</div><div>Scritta</div></div>
    ${scene.map((x, i) => `<div class="sc-battuta">
      <div class="tempo">${esc(x.tempo || i + 1)}</div>${cella('Si vede', x.vede)}${cella('Si dice', x.dice, 'voce')}${cella('Scritta', x.scritta, 'scritta')}
    </div>`).join('')}</div>`;
}

const quanteVolte = c => c.ispirazione_x ? L.num(c.ispirazione_x, 1) + '×' : '';

// Il "telefono" col video da cui nasce l'idea.
function telefono(c) {
  const url = L.urlSicuro(c.ispirazione_url);
  if (!url) return '';
  return `<a class="sc-video" href="${esc(url)}" target="_blank" rel="noopener">
    <span class="sc-video-schermo">
      ${quanteVolte(c) ? `<span class="sc-video-volte"><b>${quanteVolte(c)}</b>la loro media</span>` : ''}
      <i></i>
      <span class="sc-video-chi"><strong>${esc(c.ispirazione_account)}</strong>${c.ispirazione_views ? L.num(c.ispirazione_views) + ' visualizzazioni' : ''}</span>
    </span>
    <span class="sc-video-guarda">Guarda il video originale</span>
  </a>`;
}

// La versione in una riga, per la banca idee.
function fonte(c) {
  const url = L.urlSicuro(c.ispirazione_url);
  return url ? `<a class="sc-fonte" href="${esc(url)}" target="_blank" rel="noopener">${quanteVolte(c) ? `<em>${quanteVolte(c)}</em>` : ''}
    <span>${esc(c.ispirazione_account)}${c.ispirazione_views ? ' · ' + L.num(c.ispirazione_views) + ' visualizzazioni' : ''}</span><b>Guardalo</b></a>` : '';
}

function dettaglio(c) {
  const daFare = String(c.formato || '').startsWith('Da fare');
  const primi = String(c.primi_secondi || '').split('|');
  const passi = pezzi(c.girare), scritte = pezzi(c.testo_schermo);
  const kit = [['Cosa ti serve', c.attrezzatura], ['Montaggio', c.montaggio]].filter(([, v]) => v);
  return `${c.perche ? `<p class="sc-testo">${esc(c.perche)}</p>` : ''}
    ${tabellaScript(c)}
    ${kit.length ? `<div class="sc-kit">${kit.map(([n, v]) => `<div><b>${n}</b>${esc(v)}</div>`).join('')}</div>` : ''}
    ${primi.length === 3 && primi.some(Boolean) ? sezione('I primi 3 secondi, tutti insieme') + `<div class="sc-primi">${['Immagine', 'Voce', 'Scritta'].map((n, i) => `<div><b>${n}</b>${esc(primi[i])}</div>`).join('')}</div>` : ''}
    ${passi.length ? sezione(daFare ? 'Cosa fare' : 'Come lo giri') + `<ol class="sc-passi">${passi.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}
    ${scritte.length ? sezione('Testo a schermo, in ordine') + `<div class="sc-scritte">${scritte.map(x => `<span>${esc(x)}</span>`).join('')}</div>` : ''}
    ${c.didascalia ? sezione(daFare ? 'Messaggio da mandare' : 'Didascalia pronta') + `<div class="sc-didascalia"><button class="sc-btn" data-act="copia-didascalia" data-id="${esc(c.id)}">Copia</button>${esc(c.didascalia)}</div>` : ''}
    ${c.nota ? `<p class="sc-appunto">${esc(c.nota)}</p>` : ''}`;
}

function azioniProposta(c) {
  const id = esc(c.id);
  if (c.esito === 'scartata') return `<div class="sc-azioni"><span class="sc-nota">Scartata.</span><button class="sc-link" data-act="ripristina" data-id="${id}">Ripristina</button></div>`;
  if (L.mia(c)) return `<div class="sc-azioni">${badge(c.stato)}<button class="sc-btn bordo" data-act="apri" data-id="${id}">Apri nei miei contenuti</button></div>`;
  return `<div class="sc-azioni"><button class="sc-btn" data-act="prendi" data-id="${id}">La realizzo</button><button class="sc-link" data-act="scarta-proposta" data-id="${id}">Non mi interessa</button></div>`;
}

function etichette(c) {
  const quando = c.data ? L.dataLunga(c.data) + (c.ora ? ' · ' + c.ora : '') : '';
  return (quando ? `<span class="quando">${esc(quando)}</span>` : '')
    + (L.piattaformeDi(c).includes('instagram') ? '' : sigle(c))
    + [c.formato, L.categoriaDi(c)].filter(Boolean).map(t => `<span>${esc(t)}</span>`).join('')
    + (c.fattibilita ? `<span class="fatt ${c.fattibilita.startsWith('Ora') ? '' : 'dopo'}">${esc(c.fattibilita)}</span>` : '');
}

function vistaPiano() {
  const settimane = L.settimaneRecenti(contenuti);
  const scelta = settimane.includes(ui.settimana) ? ui.settimana : settimane[0];
  const numero = c => Number(String(c.id).split('_').pop()) || 0;
  const idee = contenuti.filter(c => c.origine === 'piano' && L.settimanaDi(c) === scelta).sort((a, b) => numero(a) - numero(b));
  const banca = contenuti.filter(c => c.origine === 'banca' && c.esito !== 'scartata' && !L.mia(c));
  const quando = [...new Set(banca.map(c => c.fattibilita).filter(Boolean))];
  const filtro = quando.includes(ui.quandoBanca) ? ui.quandoBanca : '';

  return `${settimane.length > 1 ? barra(segmenti('settimana', scelta, settimane.map(w => [w, esc(L.nomeSettimana(w))]), 'Settimana')) : ''}
    ${scelta ? `<h2 class="sc-piano-titolo">${scelta === settimane[0] ? 'Cosa pubblicare' : 'Cosa era proposto'} · ${esc(L.nomeSettimana(scelta))}</h2>` : ''}
    ${idee.map((c, i) => {
      const via = c.esito === 'scartata';
      const video = via ? '' : telefono(c);
      return `<article class="sc-card sc-proposta ${via ? 'spenta' : ''} ${video ? 'con-video' : ''}">
        ${video}
        <div class="sc-proposta-corpo">
          <div class="sc-etichette"><i>${i + 1}</i>${etichette(c)}</div>
          <h3>${esc(titoloDi(c))}</h3>
          ${via ? '' : dettaglio(c)}
          ${azioniProposta(c)}
        </div>
      </article>`;
    }).join('') || vuoto('Nessuna proposta settimanale.')}
    ${banca.length ? `<details class="sc-gruppo" data-gruppo="banca" ${ui.banca ? 'open' : ''}><summary>Banca idee per l'estate <span class="sc-quanti">${banca.length}</span></summary>
      ${quando.length > 1 ? `<select class="sc-filtro" id="filtro-banca" data-filtro-banca aria-label="Quando si può girare"><option value="">Tutte</option>${quando.map(q => `<option value="${esc(q)}" ${q === filtro ? 'selected' : ''}>${esc(q)}</option>`).join('')}</select>` : ''}
      ${banca.filter(c => !filtro || c.fattibilita === filtro).map(c => `<details class="sc-card sc-proposta" data-proposta="${esc(c.id)}" ${ui.schede.has(c.id) ? 'open' : ''}>
        <summary><h3>${esc(titoloDi(c))}</h3><small>${esc([L.piattaformeDi(c).includes('instagram') ? '' : 'TikTok', c.fattibilita, L.categoriaDi(c)].filter(Boolean).join(' · '))}</small></summary>
        ${fonte(c)}${dettaglio(c)}${azioniProposta(c)}
      </details>`).join('')}
    </details>` : ''}`;
}

function cercatiMiei() {
  const q = ui.cerca.trim().toLowerCase();
  return contenuti.filter(c => c.stato !== 'pubblicato' && L.mia(c)
    && (!q || [c.titolo, c.nota, c.didascalia, L.categoriaDi(c), ...(c.scene || []).map(x => x.dice)].join(' ').toLowerCase().includes(q)));
}

function elenco() {
  const q = ui.cerca.trim();
  const cercati = cercatiMiei();
  // Filtro per categoria: null = tutte, '' = senza categoria.
  const tutti = ui.categoria === null ? cercati : cercati.filter(c => L.categoriaDi(c) === ui.categoria);
  const aperti = tutti.filter(c => c.esito !== 'scartata');
  const lavorazione = aperti.filter(c => c.stato !== 'idea').sort((a, b) => (a.data || '9999').localeCompare(b.data || '9999') || titoloDi(a).localeCompare(titoloDi(b)));
  const perRecente = (a, b) => (b.creato || 0) - (a.creato || 0);
  const conScript = aperti.filter(c => c.stato === 'idea' && L.scritte(c).length).sort(perRecente);
  const idee = aperti.filter(c => c.stato === 'idea' && !L.scritte(c).length).sort(perRecente);
  const scartate = tutti.filter(c => c.esito === 'scartata');
  const colonna = (nome, lista) => `<section class="sc-col"><h3>${nome} <span class="sc-quanti">${lista.length}</span></h3>${lista.map(riga).join('') || '<p class="sc-col-vuota">Nessun contenuto</p>'}</section>`;

  const conta = {};
  cercati.filter(c => c.esito !== 'scartata').forEach(c => { const k = L.categoriaDi(c); conta[k] = (conta[k] || 0) + 1; });
  const voci = [...new Set([...L.PILASTRI, ...Object.keys(conta), '', ui.categoria])].filter(k => k !== null && (conta[k] || k === ui.categoria));
  const tasto = (k, nome, n) => `<button type="button" class="sc-filtro-cat ${ui.categoria === k ? 'attivo' : ''}" aria-pressed="${ui.categoria === k}" data-act="filtro-cat" ${k === null ? '' : `data-cat="${esc(k)}"`}>${esc(nome)} <span>${n}</span></button>`;
  const filtri = voci.length > 1 || ui.categoria !== null
    ? `<div class="sc-filtri-cat" role="group" aria-label="Filtra per categoria">${tasto(null, 'Tutte', Object.values(conta).reduce((a, b) => a + b, 0))}${voci.map(k => tasto(k, k || SENZA_CATEGORIA, conta[k] || 0)).join('')}</div>` : '';

  return filtri + (aperti.length ? `<div class="sc-colonne">${colonna('Idee', idee)}${colonna('Con script', conScript)}${colonna('In lavorazione', lavorazione)}</div>` : '')
    + (!aperti.length ? vuoto(q || ui.categoria !== null ? 'Nessun risultato.' : 'Qui ci sono solo i tuoi contenuti. Scrivi un\'idea qui sopra, oppure scegli «La realizzo» su una proposta del piano.') : '')
    + (scartate.length ? `<details class="sc-scartate"><summary>Scartate (${scartate.length})</summary>${scartate.map(c => `<div><span>${esc(titoloDi(c))}</span><button class="sc-link" data-act="ripristina" data-id="${esc(c.id)}">Ripristina</button></div>`).join('')}</details>` : '');
}

function vistaMiei() {
  const perGiorno = {};
  miei().forEach(c => { if (c.data) (perGiorno[c.data] ||= []).push(c); });
  const daGirare = L.scenePerLuogo(contenuti).flatMap(g => g.scene).filter(x => !x.s.fatto).length;
  return `<form class="sc-card sc-cattura" id="cattura">
      <input id="cattura-testo" data-bozza-idea value="${esc(ui.nuovaIdea)}" placeholder="Ti è venuta un'idea? Scrivila qui" aria-label="Nuova idea" autocomplete="off">
      <select id="cattura-categoria" aria-label="Categoria"><option value="">Categoria</option>${L.PILASTRI.map(p => `<option ${p === ui.nuovaCategoria ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select>
      <button class="sc-btn" type="submit">Aggiungi</button>
    </form>
    ${barra((daGirare ? `<button class="sc-btn bordo" data-act="giro">Giro adesso · ${daGirare} ${daGirare === 1 ? 'scena' : 'scene'}</button>` : '')
      + '<button class="sc-btn bordo" data-act="esporta-elenco">Esporta</button>',
      `<input class="sc-filtro" id="cerca-idee" data-cerca type="search" value="${esc(ui.cerca)}" placeholder="Cerca" aria-label="Cerca tra i contenuti">`)}
    <div class="sc-cal-layout">
      <div class="sc-cal-colonna" id="cal-colonna">${intestazioneMese(perGiorno)}${legenda(perGiorno)}${calendario(perGiorno)}</div>
      <aside class="sc-vassoio" data-drop-giorno="">
        <p class="sc-nota">Trascina un contenuto su un giorno del calendario, oppure usa «Metti in calendario». Trascinalo qui sotto per toglierlo dal calendario.</p>
        <div id="elenco">${elenco()}</div>
      </aside>
    </div>`;
}

function vistaProduzione() {
  return `<div class="sc-scelta">${segmenti('parte', ui.parte, [['piano', 'Proposte'], ['miei', 'I miei contenuti']], 'Cosa guardi')}</div>`
    + V.cartaRicetta(A.ricetta(contenuti, datiProfilo.instagram, oggi()), copertine, ui.ricetta)
    + (ui.parte === 'miei' ? vistaMiei() : vistaPiano());
}

// ── GIRO ADESSO: tutte le scene da girare, per luogo, a un tocco ───────────
function disegnaGiro() {
  const gruppi = L.scenePerLuogo(contenuti);
  const tutte = gruppi.flatMap(g => g.scene);
  const girate = tutte.filter(x => x.s.fatto).length;
  const completi = miei().filter(c => c.stato === 'da_girare' && (c.scene || []).length && c.scene.every(x => x.fatto));
  $('giro-conta').innerHTML = tutte.length ? `<strong>${girate} di ${tutte.length} scene girate</strong><span><i style="width:${Math.round(girate / tutte.length * 100)}%"></i></span>` : '';
  const y = $('giro-corpo').scrollTop;
  $('giro-corpo').innerHTML = !tutte.length ? vuoto('Nessuna scena da girare. Qui compaiono le scene dei tuoi contenuti «Da girare».')
    : completi.map(c => `<div class="sc-card arancio sc-completo"><span><strong>${esc(titoloDi(c))}</strong>: tutte le scene girate.</span>
        <button class="sc-btn" data-act="apri" data-id="${esc(c.id)}">Apri</button></div>`).join('')
      + gruppi.map(g => `<h3>${esc(g.luogo)}</h3>${g.scene.map(({ c, s }) => `<button class="sc-scena ${s.fatto ? 'fatta' : ''}" data-act="spunta" data-id="${esc(c.id)}" data-sid="${esc(s.sid)}" aria-pressed="${!!s.fatto}">
          <i>${s.fatto ? ICON('CHECK', 18) : ''}</i>
          <span><strong>${esc(s.vede || s.dice || 'Scena')}</strong>${s.dice ? `<em>${esc(s.dice)}</em>` : ''}<small>${L.tagDi(s) ? `<mark class="sc-tag">${esc(L.tagDi(s))}</mark>` : ''}${esc(titoloDi(c))}${s.tempo ? ' · ' + esc(s.tempo) : ''}</small></span>
        </button>`).join('')}`).join('');
  $('giro-corpo').scrollTop = y;
}

function mostraGiro(si) {
  ui.giro = si;
  $('giro').classList.toggle('aperta', si);
  document.body.classList.toggle('sc-bloccato', si);
  if (si) disegnaGiro();
}

// In che punto è un contenuto, guardandolo dal calendario.
function fase(c) {
  if (c.stato === 'pubblicato') return { k: 'pubblicato', nome: 'Pubblicato', icona: 'CHECK' };
  if (c.stato === 'programmato') return c.data && c.data < oggi()
    ? { k: 'ritardo', nome: 'Programmato, data passata: controlla se è uscito', icona: 'WARN' }
    : { k: 'programmato', nome: 'Programmato, non ancora pubblicato', icona: 'CLOCK' };
  if (c.stato === 'pronto') return { k: 'pronto', nome: 'Realizzato, da programmare', icona: 'NOTE' };
  return { k: 'lavoro', nome: L.nomeStato(c.stato) + ', ancora da realizzare', icona: '' };
}

function legenda(perGiorno) {
  const ritardo = Object.values(perGiorno).flat().some(c => fase(c).k === 'ritardo');
  const voci = [['pronto', 'Realizzato, da programmare'], ['programmato', 'Programmato'], ['pubblicato', 'Pubblicato'], ['lavoro', 'Ancora da realizzare'], ...(ritardo ? [['ritardo', 'Da controllare']] : [])];
  return `<div class="sc-legenda">${voci.map(([k, t]) => `<span><i class="ev-${k}"></i>${t}</span>`).join('')}
    <span class="sc-legenda-pf"><b class="sc-pfi"><i class="pf-instagram on">${GLIFI.instagram}</i></b>programmato su quella piattaforma
    <b class="sc-pfi"><i class="pf-instagram off">${GLIFI.instagram}</i></b>scelta, non ancora programmata</span></div>`;
}

function intestazioneMese(perGiorno) {
  const n = Object.entries(perGiorno).filter(([d]) => d.startsWith(L.isoDi(ui.mese).slice(0, 7))).flatMap(([, v]) => v);
  const conta = k => n.filter(c => fase(c).k === k).length;
  const riepilogo = [[conta('programmato'), 'programmati'], [conta('pubblicato'), 'pubblicati'], [conta('pronto'), 'da programmare']].filter(([q]) => q)
    .map(([q, t]) => `${q} ${t}`).join(' · ');
  return barra(`<button class="sc-freccia" data-act="mese" data-d="-1" aria-label="Mese precedente">${ICON('BACK', 16)}</button>
    <strong class="sc-mese">${esc(ui.mese.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' }))}</strong>
    <button class="sc-freccia sc-avanti" data-act="mese" data-d="1" aria-label="Mese successivo">${ICON('BACK', 16)}</button>
    ${riepilogo ? `<span class="sc-mese-riepilogo">${riepilogo}</span>` : ''}`,
    `<button class="sc-btn bordo" data-act="mese-oggi">Oggi</button>`);
}

const MAX_PER_GIORNO = 3;

function eventoCal(c) {
  const f = fase(c);
  return `<button class="sc-evento ev-${f.k}" data-drag="${esc(c.id)}" data-act="apri" data-id="${esc(c.id)}" title="${esc(titoloDi(c))} · ${esc(f.nome)}">
    <span class="sc-ev-titolo">${f.icona ? ICON(f.icona, 11) : ''}${c.ora && f.k !== 'pubblicato' ? `<em>${esc(c.ora)}</em>` : ''}${esc(titoloDi(c))}</span>
    ${piattaformeCal(c)}
  </button>`;
}

function calendario(perGiorno) {
  const anno = ui.mese.getFullYear(), mese = ui.mese.getMonth();
  const o = oggi();
  const giorni = L.giorniDelMese(anno, mese);
  return `<div class="sc-card sc-cal">
      ${ui.scelto ? `<p class="sc-avviso">Tocca un giorno per metterci «${esc(titoloDi(trova(ui.scelto) || {}))}». <button class="sc-link" data-act="scegli" data-id="${esc(ui.scelto)}">Annulla</button></p>` : ''}
      <div class="sc-griglia-cal">
        ${['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'].map(g => `<div class="sc-cal-nome">${g}</div>`).join('')}
        ${giorni.map((g, i) => {
          const lista = (perGiorno[g.iso] || []).slice().sort((a, b) => (a.ora || '99').localeCompare(b.ora || '99') || titoloDi(a).localeCompare(titoloDi(b)));
          const aperto = ui.giorniAperti.has(g.iso);
          const visibili = aperto ? lista : lista.slice(0, MAX_PER_GIORNO);
          const resto = lista.length - visibili.length;
          return `<div class="sc-giorno ${g.nelMese ? '' : 'fuori'} ${g.iso === o ? 'oggi' : ''} ${g.iso < o ? 'passato' : ''} ${i % 7 > 4 ? 'festivo' : ''} ${lista.length ? 'pieno' : ''}" data-act="giorno" data-giorno="${g.iso}" data-drop-giorno="${g.iso}">
            <span class="sc-giorno-n"><span class="sc-giorno-nome">${esc(L.dataBreve(g.iso))}</span><span class="sc-giorno-num">${Number(g.iso.slice(8))}</span>
              ${lista.length > 1 ? `<span class="sc-giorno-conta">${lista.length}</span>` : ''}
              <button class="sc-giorno-piu" data-act="giorno" data-giorno="${g.iso}" aria-label="Nuovo contenuto il ${esc(L.dataBreve(g.iso))}">+</button></span>
            ${visibili.map(eventoCal).join('')}
            ${resto > 0 ? `<button class="sc-altri" data-act="giorno-apri" data-giorno="${g.iso}">+${resto} altri</button>` : (aperto && lista.length > MAX_PER_GIORNO ? `<button class="sc-altri" data-act="giorno-apri" data-giorno="${g.iso}">Mostra meno</button>` : '')}
          </div>`;
        }).join('')}
      </div>
    </div>`;
}

// ── FEED E ANTEPRIME ───────────────────────────────────────────────────────
function ordineFeed() {
  const delCanale = miei().filter(c => c.data && L.piattaformeDi(c).includes(ui.canale));
  const perData = (a, b) => (b.data + (b.ora || '')).localeCompare(a.data + (a.ora || ''));
  const futuri = delCanale.filter(c => c.stato !== 'pubblicato' && c.data >= oggi()).sort(perData);
  const online = delCanale.filter(c => c.stato === 'pubblicato').sort(perData);
  return { futuri, online: online.slice(0, 36) };
}

const NOME_POSIZIONE = { schermo: 'A schermo intero', feed: 'Nel feed', storia: 'Storia' };

function vistaFeed() {
  const canali = segmenti('canale', ui.canale, Object.entries(L.PIATTAFORME).map(([id, P]) => [id, `<i class="sc-punto pf-${id}"></i>${P.nome}`]), 'Piattaforma');
  const { futuri, online } = ordineFeed();
  const tutti = [...futuri, ...online];
  // La scheda scelta può non avere data: si vede lo stesso, anche se non sta nel profilo.
  const scelto = ui.feed && trova(ui.feed);
  const sel = (scelto && L.piattaformeDi(scelto).includes(ui.canale) && scelto) || futuri[futuri.length - 1] || tutti[0];
  const P = L.PIATTAFORME[ui.canale];
  // Senza contenuti in programma il profilo si vede lo stesso.
  if (!sel) {
    const letto = !!(datiProfilo[ui.canale] || {}).follower;
    return `${barra(canali)}<div class="sc-feed-layout">
      <div class="sc-profilo">${profilo(ui.canale, [], { profilo: datiProfilo, copertine })}</div>
      <div class="sc-card sc-check">
        <h3>Niente in programma su ${P.nome}</h3>
        <p class="sc-nota">Per vedere un'anteprima apri un tuo contenuto, passo «Pubblica»: scegli il giorno e spunta ${P.nome}.</p>
        ${letto ? '' : `<p class="sc-nota">Numeri e video del profilo vero non ci sono: ${P.nome} non è collegato.</p>`}
      </div>
    </div>`;
  }

  const tipo = L.tipoDi(sel);
  const possibili = posizioni(ui.canale, tipo);
  const posizione = possibili.includes(ui.posizione) ? ui.posizione : possibili[0];
  const futuro = sel.stato !== 'pubblicato';
  const pos = futuri.findIndex(c => c.id === sel.id);
  const lista = L.controlli(sel, copertine.has(sel.id), ui.canale);
  const daFare = lista.filter(x => !x.ok), aPosto = lista.filter(x => x.ok);
  const controllo = x => `<div class="sc-controllo ${x.ok ? 'ok' : 'no'}">${ICON(x.ok ? 'CHECK' : 'WARN', 16)}<span>${esc(x.testo)}</span></div>`;
  const bloccato = lista.some(x => x.blocca && !x.ok);
  const programmato = !!(sel.programmati || {})[ui.canale];
  const altrove = L.piattaformeDi(sel).filter(p => p !== ui.canale);

  const opzioni = { profilo: datiProfilo, copertine, scelto: sel.id, pulito: ui.pulito, bio: ui.bio, altro: ui.altro, zone: ui.zone, video: videoProva.get(sel.id) || '' };
  const aggiornato = datiProfilo.aggiornato ? new Date(datiProfilo.aggiornato).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' }) : '';

  const comandi = (possibili.length > 1 ? segmenti('posizione', posizione, possibili.map(x => [x, NOME_POSIZIONE[x]]), 'Dove lo guardi') : '')
    + interruttore('pulito', ui.pulito, 'Vista follower')
    + (posizione !== 'feed' ? interruttore('zone', ui.zone, 'Zone coperte') : '');

  return `${barra(canali, comandi)}<div class="sc-feed-layout">
    <div class="sc-profilo">
      ${profilo(ui.canale, tutti, opzioni)}
      <p class="sc-nota">${ui.pulito ? '' : 'Tratteggiati i non pubblicati: trascinane uno su un altro per scambiare le date. '}${aggiornato ? 'Profilo aggiornato al ' + aggiornato + '.' : ''}</p>
    </div>
    <div class="sc-anteprima">
      ${anteprima(sel, ui.canale, posizione, opzioni)}
      <p class="sc-nota">Ricostruzione indicativa: l'app vera può cambiare di poco tagli e posizioni.</p>
    </div>
    <div class="sc-card sc-check">
      <div class="sc-check-testa">${badge(sel.stato)}<span>${sel.data ? esc(L.dataBreve(sel.data)) + (sel.ora ? ', ' + esc(sel.ora) : '') : 'senza data'}</span>${sigle(sel)}</div>
      <h3>${esc(titoloDi(sel))}</h3>
      ${altrove.length ? `<p class="sc-nota">Va anche su ${altrove.map(p => L.PIATTAFORME[p].nome).join(' e ')}.</p>` : ''}
      ${futuro ? `${daFare.map(controllo).join('') || '<div class="sc-controllo ok">' + ICON('CHECK', 16) + '<span>Tutto a posto per ' + P.nome + '.</span></div>'}
        ${daFare.length && aPosto.length ? `<details class="sc-a-posto"><summary>${aPosto.length} controlli a posto</summary>${aPosto.map(controllo).join('')}</details>` : ''}` : ''}
      ${futuro ? `<button class="sc-btn ${programmato ? 'bordo' : ''}" data-act="programmato" data-id="${esc(sel.id)}" ${!programmato && bloccato ? 'disabled' : ''}>
          ${programmato ? 'Annulla programmato su ' : 'Segna programmato su '}${P.nome}</button>
        <p class="sc-nota">La pubblicazione si fa ancora dall'app o da Metricool: qui segni che è fatta.</p>` : ''}
      ${sel.stato === 'programmato' ? `<button class="sc-btn" data-act="pubblicato" data-id="${esc(sel.id)}">Segna come pubblicato</button>` : ''}
      <div class="sc-coppia">
        <button class="sc-btn bordo" data-act="apri" data-id="${esc(sel.id)}">Apri la scheda</button>
        <button class="sc-btn bordo" data-act="copia" data-id="${esc(sel.id)}">Copia testo</button>
      </div>
      ${tipo !== 'post' ? `<label class="sc-btn bordo">Prova con il video<input type="file" accept="video/*" data-file="video" data-id="${esc(sel.id)}" hidden></label>` : ''}
      ${futuro && pos >= 0 && futuri.length > 1 ? `<div class="sc-coppia">
        <button class="sc-btn bordo" data-act="sposta" data-id="${esc(sel.id)}" data-d="1" ${pos >= futuri.length - 1 ? 'disabled' : ''}>Anticipa</button>
        <button class="sc-btn bordo" data-act="sposta" data-id="${esc(sel.id)}" data-d="-1" ${pos === 0 ? 'disabled' : ''}>Posticipa</button>
      </div>` : ''}
    </div>
  </div>`;
}

// ── RISULTATI ──────────────────────────────────────────────────────────────
const cella = (v, m, nome, dec) => {
  // Si colora solo cio' che e' davvero fuori dal solito.
  const x = m > 0 && Number.isFinite(v) ? v / m : 0;
  return `<div class="sc-numero"><small>${nome}</small><b>${L.num(v, dec)}</b>${x >= 1.5 ? `<em class="su">${L.num(x, 1)}×</em>` : ''}</div>`;
};

const miniatura = c => copertine.has(c.id) ? `<img src="${esc(copertine.get(c.id))}" alt="">` : '<i></i>';
const voce = (c, sotto) => `<button class="sc-risultato-titolo" data-act="apri" data-id="${esc(c.id)}">${miniatura(c)}<span><strong>${esc(titoloDi(c))}</strong><small>${sotto}</small></span></button>`;

// Quattro numeri in cima.
function inBreve(r, conf) {
  const P = L.PIATTAFORME[ui.canaleRis];
  const follower = (datiProfilo[ui.canaleRis] || {}).follower;
  const campo = { instagram: 'ig', facebook: 'fb' }[ui.canaleRis];
  const giorni = Object.entries(storico.giorni || {}).filter(([, v]) => campo && Number.isFinite(v[campo])).sort(([a], [b]) => a.localeCompare(b)).slice(-30);
  const cambio = giorni.length > 1 ? giorni.at(-1)[1][campo] - giorni[0][1][campo] : null;
  const [prima, nomePrima] = conf.colonne[0];
  const riquadro = (nome, valore, sotto) => `<div class="sc-card sc-breve"><small>${nome}</small><b>${valore}</b><span>${sotto}</span></div>`;
  return `<div class="sc-breve-riga">
    ${riquadro('Follower ' + P.nome, follower ? L.num(follower) : '–', cambio === null ? 'ad oggi' : `${cambio > 0 ? '+' : ''}${L.num(cambio)} da ${esc(L.dataBreve(giorni[0][0]))}`)}
    ${riquadro(`${conf.cosa[0].toUpperCase()}${conf.cosa.slice(1)} nel periodo`, L.num(r.righe.length), 'con i numeri')}
    ${riquadro(nomePrima + ', di solito', L.num(r.mediane[prima]), 'la metà fa di più, la metà di meno')}
    ${r.migliore ? `<button class="sc-card sc-breve sc-migliore" data-act="apri" data-id="${esc(r.migliore.c.id)}">${miniatura(r.migliore.c)}<span><small>Il migliore</small><strong>${esc(titoloDi(r.migliore.c))}</strong></span></button>` : ''}
  </div>`;
}

// Un video d'esempio: copertina, i numeri che contano e cosa farci.
function esempio({ c, n }, conf, rifallo) {
  const numeri = conf.colonne.filter(([k]) => conf.qualita.includes(k) || k === conf.colonne[0][0])
    .map(([k, nome, dec]) => `<span><b>${L.num(n[k], dec)}</b> ${nome.toLowerCase()}</span>`).join('');
  const link = L.urlSicuro(ui.canaleRis === 'tiktok' ? c.permalinkTk : ui.canaleRis === 'instagram' ? c.permalink : '');
  return `<div class="sc-esempio">
    ${voce(c, c.data ? esc(L.dataBreve(c.data)) : '')}
    <div class="sc-esempio-numeri">${numeri}</div>
    <div class="sc-esempio-azioni">${link ? `<a class="sc-link" href="${esc(link)}" target="_blank" rel="noopener">Guarda il video</a>` : ''}${rifallo ? `<button class="sc-link" data-act="rifai" data-id="${esc(c.id)}">Rifallo</button>` : ''}</div>
  </div>`;
}

// Cosa fare: tre categorie, ognuna con i suoi video.
function consigli(r, conf) {
  const quali = ui.canaleRis === 'instagram' ? 'salvataggi e condivisioni' : ui.canaleRis === 'tiktok' ? 'mi piace e condivisioni' : 'reazioni e condivisioni';
  const gruppo = (tono, titolo, perche, righe, rifallo) => righe.length ? `<div class="sc-categoria">
    <div class="sc-categoria-testa"><em class="${tono}">${titolo}</em><p>${perche}</p></div>
    <div class="sc-esempi">${righe.map(x => esempio(x, conf, rifallo)).join('')}</div>
  </div>` : '';
  const blocchi = gruppo('su', 'Punta su', r.punta ? `<strong>${esc(r.punta.nome)}</strong>: ${L.num(r.punta.forza, 1)}× il tuo solito in ${quali}, su ${r.punta.quanti} ${conf.cosa}.` : '', r.esempi.punta, true)
    + gruppo('bene', 'Andati bene', `I migliori ${r.punta ? 'nelle altre serie' : 'del periodo'} in ${quali}.`, r.esempi.bene, true)
    + gruppo('giu', 'Da non rifare così', `Sotto il tuo solito in ${quali}.${r.meno ? ` La serie più debole è <strong>${esc(r.meno.nome)}</strong> (${L.num(r.meno.forza, 1)}×).` : ''} Cambia inizio o argomento.`, r.esempi.male, false);
  const revisione = ui.canaleRis === 'instagram' && contenuti.filter(c => c.origine === 'piano' && c.revisione)
    .sort((a, b) => L.settimanaDi(b).localeCompare(L.settimanaDi(a)))[0];
  return `<section class="sc-card sc-funziona">
    <h3>Cosa fare</h3>
    ${blocchi || '<p class="sc-nota">In questo periodo ci sono troppo pochi contenuti per dare un consiglio. Allarga il periodo.</p>'}
    ${revisione ? `<details class="sc-analisi"><summary>Analisi della settimana</summary><p class="sc-testo">${esc(revisione.revisione)}</p></details>` : ''}
  </section>`;
}

// Confronto tra serie: una barra per serie, 1× = il tuo solito.
function perSerie(r, conf) {
  if (r.serie.length < 2) return '';
  const max = Math.max(1, ...r.serie.map(s => s.forza));
  return `<section class="sc-card sc-serie">
    <h3>Quale serie rende di più</h3>
    ${r.serie.map(s => `<div class="sc-serie-riga">
      <span>${esc(s.nome)}<small>${s.quanti} ${conf.cosa}</small></span>
      <div class="sc-barretta"><i style="width:${Math.round(s.forza / max * 100)}%"></i><u style="left:${Math.round(100 / max)}%"></u></div>
      <b>${L.num(s.forza, 1)}×</b>
    </div>`).join('')}
    <p class="sc-nota">1× (la tacca) = il tuo solito. La serie è quella scritta nella scheda; per i contenuti più vecchi è dedotta dal testo.</p>
  </section>`;
}

// Le idee del piano che sono diventate video.
function ideeRealizzate(med) {
  const idee = L.ideePubblicate(contenuti).slice(0, 12);
  if (!idee.length) return '';
  return `<section class="sc-card sc-idee">
    <h3>Le idee proposte che hai pubblicato</h3>
    ${idee.map(({ idea, video }) => {
      const i = L.indici(video);
      const r = [i.salvataggi / med.salvataggi, i.condivisioni / med.condivisioni].filter(Number.isFinite);
      const bene = r.length && r.reduce((a, b) => a + b, 0) / r.length >= 1;
      return `<div class="sc-partenza">${voce(video, esc([video.data && L.dataBreve(video.data), L.categoriaDi(idea)].filter(Boolean).join(' · ')))}
        <span class="sc-risultato-azione"><span class="sc-esito ${bene ? 'su' : ''}">${bene ? 'Da ripetere' : 'Sotto la media'}</span></span></div>`;
    }).join('')}
  </section>`;
}

// Andamento: follower e visualizzazioni nuove giorno per giorno (ultimi 30).
function andamento() {
  const giorni = Object.entries(storico.giorni || {}).sort(([a], [b]) => a.localeCompare(b)).slice(-30);
  const follower = giorni.filter(([, v]) => Number.isFinite(v.ig)).map(([g, v]) => [g, v.ig]);
  const visite = giorni.filter(([, v]) => Number.isFinite(v.views)).map(([g, v]) => [g, v.views]);
  if (follower.length < 2) {
    return '<p class="sc-nota sc-attesa">Il grafico dei follower compare dopo due giorni di dati.</p>';
  }
  const cambio = follower.at(-1)[1] - follower[0][1];
  const settimana = visite.slice(-7).reduce((s, [, v]) => s + v, 0);
  return `<section class="sc-card sc-andamento">
    <h3>Andamento</h3>
    <div class="sc-grafici">
      <figure><figcaption><small>Follower Instagram</small><b>${L.num(follower.at(-1)[1])}</b>
        <span>${cambio > 0 ? '+' : ''}${L.num(cambio)} da ${esc(L.dataBreve(follower[0][0]))}</span></figcaption>
        ${linea(follower)}</figure>
      ${visite.length ? `<figure><figcaption><small>Visualizzazioni nuove, ultimi ${Math.min(7, visite.length)} giorni</small><b>${L.num(settimana)}</b>
        <span>sommate sui tuoi ultimi post</span></figcaption>
        ${barre(visite)}</figure>` : ''}
    </div>
    <details><summary>Vedi i numeri</summary><table><tr><th>Giorno</th><th>Follower</th><th>Visualizzazioni nuove</th></tr>
      ${giorni.slice().reverse().map(([g, v]) => `<tr><td>${esc(L.dataBreve(g))}</td><td>${L.num(v.ig)}</td><td>${L.num(v.views)}</td></tr>`).join('')}</table></details>
  </section>`;
}

const estremi = punti => `<div class="sc-asse"><span>${esc(L.dataBreve(punti[0][0]))}</span><span>${esc(L.dataBreve(punti.at(-1)[0]))}</span></div>`;
const suggerimento = (g, v, nome) => `<title>${esc(L.dataBreve(g))}: ${L.num(v)} ${nome}</title>`;

function linea(punti) {
  const valori = punti.map(p => p[1]);
  const min = Math.min(...valori), campo = Math.max(...valori) - min;
  const x = i => 4 + i * 292 / (punti.length - 1);
  const y = v => campo ? 74 - (v - min) / campo * 68 : 40;
  const passo = 292 / (punti.length - 1);
  return `<svg viewBox="0 0 300 80" role="img" aria-label="Follower da ${L.num(valori[0])} a ${L.num(valori.at(-1))}">
    <polyline points="${punti.map(([, v], i) => `${x(i)},${y(v)}`).join(' ')}" />
    <circle cx="${x(punti.length - 1)}" cy="${y(valori.at(-1))}" r="4" />
    ${punti.map(([g, v], i) => `<rect x="${x(i) - passo / 2}" y="0" width="${passo}" height="80">${suggerimento(g, v, 'follower')}</rect>`).join('')}
  </svg>${estremi(punti)}`;
}

function barre(punti) {
  const max = Math.max(1, ...punti.map(p => p[1]));
  const passo = 300 / punti.length, largo = Math.min(24, passo - 2);
  return `<svg viewBox="0 0 300 80" role="img" aria-label="Visualizzazioni nuove per giorno">
    <line x1="0" y1="79.5" x2="300" y2="79.5" />
    ${punti.map(([g, v], i) => {
      const alto = v / max * 76, r = Math.min(4, alto, largo / 2), sx = i * passo + (passo - largo) / 2;
      return `<path d="M${sx},79v${-(alto - r)}q0,${-r} ${r},${-r}h${largo - 2 * r}q${r},0 ${r},${r}v${alto - r}z" />
        <rect x="${i * passo}" y="0" width="${passo}" height="80">${suggerimento(g, v, 'visualizzazioni')}</rect>`;
    }).join('')}
  </svg>${estremi(punti)}`;
}

// Come partono i reel: visualizzazioni nelle prime 24 ore rispetto al solito.
function partenze() {
  const { lista, mediana } = L.partenze(contenuti);
  if (!lista.length) return '';
  return `<section class="sc-card sc-andamento">
    <h3>Come partono i tuoi reel su Instagram</h3>
    ${lista.map(({ c, views, inCorso }) => `<div class="sc-partenza">
      <button class="sc-risultato-titolo" data-act="apri" data-id="${esc(c.id)}">${copertine.has(c.id) ? `<img src="${esc(copertine.get(c.id))}" alt="">` : '<i></i>'}<span><strong>${esc(titoloDi(c))}</strong><small>${esc(L.dataBreve(c.data))}</small></span></button>
      <div class="sc-numero"><small>${inCorso ? 'Finora' : 'Prime 24 ore'}</small><b>${L.num(views)}</b>
        <em class="${views >= mediana ? 'su' : 'giu'}">${!inCorso && mediana ? L.num(views / mediana, 1) + '×' : ''}</em></div>
    </div>`).join('')}
    <p class="sc-nota">${mediana ? `× = quante volte il tuo solito nelle prime 24 ore (${L.num(mediana)}).` : 'Il confronto con il tuo solito compare dopo tre reel misurati.'}</p>
  </section>`;
}

function vistaRisultati() {
  const r = L.riepilogo(contenuti, ui.canaleRis, ui.periodo, oggi());
  const conf = { ...L.CANALI_RIS[ui.canaleRis], colonne: r.colonne };
  const ig = ui.canaleRis === 'instagram';
  const comandi = `<div class="sc-scelta">${segmenti('analisi', ui.analisi, [['riepilogo', 'Riepilogo'], ['quando', 'Giorno e ora'], ['ingredienti', 'Ingredienti'], ['pubblico', 'Pubblico']], 'Cosa analizzi')}</div>`
    + (ui.analisi === 'pubblico' ? '' : barra(
      segmenti('canale-ris', ui.canaleRis, Object.entries(L.PIATTAFORME).map(([id, P]) => [id, `<i class="sc-punto pf-${id}"></i>${P.nome}`]), 'Piattaforma'),
      ui.analisi === 'riepilogo' ? segmenti('periodo', ui.periodo, [['tutto', 'Tutto'], ['90', 'Ultimi 90 giorni'], ['estate', 'Estate']], 'Periodo') : ''));
  if (ui.analisi === 'pubblico') return comandi + V.vistaPubblico(extra);
  // Giorno/ora e ingredienti guardano tutto lo storico: per periodo i gruppi sarebbero troppo piccoli.
  if (ui.analisi === 'quando') return comandi + V.vistaQuando(contenuti, ui.canaleRis, datiProfilo[ui.canaleRis], oggi());
  if (ui.analisi === 'ingredienti') return comandi + V.vistaIngredienti(contenuti, ui.canaleRis, copertine, oggi(), ui.daSegnare);
  if (!r.righe.length) {
    return comandi + vuoto(`Nessun numero di ${L.PIATTAFORME[ui.canaleRis].nome} in questo periodo.`) + (ig ? andamento() : '');
  }
  const ordine = conf.colonne.some(([k]) => k === ui.ordina) ? ui.ordina : 'condivisioni';
  const lista = [...r.righe].sort((a, b) => (b.n[ordine] || 0) - (a.n[ordine] || 0));
  const visibili = ui.tutteRighe ? lista : lista.slice(0, 10);
  const breve = { views: 'Più visti', salvataggi: 'Più salvati', condivisioni: 'Più condivisi', reazioni: ui.canaleRis === 'tiktok' ? 'Più piaciuti' : 'Più reazioni', commenti: 'Più commentati', tenuta: 'Più guardati' };
  return `${comandi}${inBreve(r, conf)}${consigli(r, conf)}${perSerie(r, conf)}${ig ? andamento() + partenze() + ideeRealizzate(r.mediane) : ''}
    <h3 class="sc-ris-titolo">Classifica</h3>
    ${barra(segmenti('ordina', ordine, conf.colonne.map(([k]) => [k, breve[k]]), 'Ordina'), '<span class="sc-nota">In verde quante volte il tuo solito, da 1,5× in su.</span>')}
    <div class="sc-card sc-tabella">
      <div class="sc-risultato sc-risultato-testa" style="--colonne:${conf.colonne.length}">
        <span class="sc-risultato-titolo">Contenuto</span>
        ${conf.colonne.map(([k, nome, dec]) => `<span class="sc-numero">${nome}<small>di solito ${L.num(r.mediane[k], dec)}</small></span>`).join('')}
        <span class="sc-risultato-azione"></span>
      </div>
    ${visibili.map(({ c, n }) => `<div class="sc-risultato" style="--colonne:${conf.colonne.length}">
        ${voce(c, c.data ? esc(L.dataBreve(c.data)) : '')}
        ${conf.colonne.map(([k, nome, dec]) => cella(n[k], r.mediane[k], nome, dec)).join('')}
        <span class="sc-risultato-azione"><button class="sc-btn bordo" data-act="rifai" data-id="${esc(c.id)}">Rifallo</button></span>
      </div>`).join('')}
    </div>
    ${lista.length > 10 ? `<button class="sc-btn bordo sc-mostra" data-act="tutte-righe">${ui.tutteRighe ? 'Mostra solo i primi 10' : `Mostra tutti (${lista.length})`}</button>` : ''}`;
}

// ── CAMPAGNE PUBBLICITARIE (solo amministratori, sola lettura) ─────────────
const soldi = n => Number.isFinite(n) ? L.num(n, 2) + ' €' : '–';

const LIVELLI = [['campagne', 'Campagne'], ['gruppi', 'Gruppi di inserzioni'], ['inserzioni', 'Inserzioni']];
const budgetDi = x => x.budgetGiorno ? `${soldi(x.budgetGiorno)}<small>al giorno</small>` : x.budgetTotale ? `${soldi(x.budgetTotale)}<small>in totale</small>` : '–';

// Le righe del livello scelto, ognuna con la sua campagna (serve per giudicarla).
function righeAds(lista) {
  const d = ui.adsDentro || {};
  const dentro = lista.filter(c => !d.campagna || c.id === d.campagna);
  if (ui.adsLivello === 'campagne') return dentro.map(c => ({ x: c, c }));
  const gruppi = dentro.flatMap(c => (c.gruppi || []).map(g => ({ x: g, c, g }))).filter(r => !d.gruppo || r.g.id === d.gruppo);
  if (ui.adsLivello === 'gruppi') return gruppi;
  return gruppi.flatMap(({ c, g }) => (g.inserzioni || []).map(a => ({ x: a, c, g })));
}

function tabellaAds(lista) {
  const p = ui.adsPeriodo, livello = ui.adsLivello;
  const inserzioni = livello === 'inserzioni';
  const colonne = [   // [chiave, titolo, valore per ordinare, cella]
    ['risultati', 'Risultati', r => r.r.quanti, r => `${L.num(r.r.quanti)}<small>${r.r.nome}</small>`],
    ['costo', 'Costo per risultato', r => r.r.costo, r => `${soldi(r.r.costo)}${r.r.perMille ? '<small>ogni 1.000</small>' : ''}`],
    ...(inserzioni ? [] : [['budget', 'Budget', r => r.x.budgetGiorno || r.x.budgetTotale || 0, r => budgetDi(r.x)]]),
    ['spesa', 'Importo speso', r => r.n.spesa, r => soldi(r.n.spesa)],
    ['copertura', 'Copertura', r => r.n.copertura, r => L.num(r.n.copertura)],
    ['impressioni', 'Impression', r => r.n.impressioni, r => L.num(r.n.impressioni)],
    ['frequenza', 'Frequenza', r => r.n.frequenza, r => r.n.frequenza ? L.num(r.n.frequenza, 2) : '–'],
    ['clic', 'Clic sul link', r => r.n.clic, r => L.num(r.n.clic)],
    ['ctr', 'CTR', r => r.i.ctr, r => Number.isFinite(r.i.ctr) ? L.num(r.i.ctr, 2) + '%' : '–'],
    ['cpc', 'CPC', r => r.i.cpc, r => soldi(r.i.cpc)],
    ['cpm', 'CPM', r => r.i.cpm, r => soldi(r.i.cpm)],
  ];
  const ordine = colonne.find(k => k[0] === ui.adsOrdine) || colonne.find(k => k[0] === 'spesa');
  // I costi dal più basso, tutto il resto dal più alto.
  const verso = ['costo', 'cpc', 'cpm'].includes(ordine[0]) ? 1 : -1;
  const valore = r => Number.isFinite(ordine[2](r)) ? ordine[2](r) : verso * Infinity;
  const righe = righeAds(lista).map(r => ({ ...r, n: r.x[p], i: L.indiciAds(r.x[p]), r: L.risultatoDi(r.x[p], r.c.obiettivo) }))
    .sort((a, b) => verso * (valore(a) - valore(b)) || 0);
  const somma = righe.reduce((a, r) => { for (const k of ['spesa', 'impressioni', 'clic', 'contatti', 'messaggi', 'interazioni']) a[k] = (a[k] || 0) + (r.n[k] || 0); return a; }, {});
  const totale = { spesa: soldi(somma.spesa || 0), impressioni: L.num(somma.impressioni || 0), clic: L.num(somma.clic || 0),
    ctr: somma.impressioni ? L.num(somma.clic * 100 / somma.impressioni, 2) + '%' : '–', cpc: somma.clic ? soldi(somma.spesa / somma.clic) : '–',
    cpm: somma.impressioni ? soldi(somma.spesa * 1000 / somma.impressioni) : '–' };

  const nome = ({ x, c, g, n }) => {
    const sotto = livello === 'campagne' ? [L.OBIETTIVI[c.obiettivo], `${(c.gruppi || []).length} gruppi`]
      : livello === 'gruppi' ? [x.pubblico || c.nome] : [g.nome];
    const voto = inserzioni ? L.votoInserzione(n, c[p], c.obiettivo) : null;
    const pallino = `<i class="sc-stato-ads ${x.stato === 'attiva' ? 'acceso' : ''}"></i>${esc(x.stato)}`;
    const testo = `<strong>${esc(x.nome)}</strong><small>${esc(sotto.filter(Boolean).join(' · '))}</small><small>${pallino}${voto ? `<em class="sc-voto ${voto.voto}">${voto.testo}</em>` : ''}</small>`;
    if (!inserzioni) return `<button class="sc-nome-ads" data-act="ads-dentro" data-id="${esc(x.id)}"><span>${testo}</span></button>`;
    const img = x.anteprima?.startsWith('data:image/') ? `<img src="${esc(x.anteprima)}" alt="">` : `<i class="sc-senza">${x.video ? 'Video' : 'Foto'}</i>`;
    const link = L.urlSicuro(x.link);
    return `<div class="sc-nome-ads">${img}<span>${testo}${x.testo ? `<small class="sc-testo-ads">${esc(x.testo)}</small>` : ''}${link ? `<a class="sc-link" href="${esc(link)}" target="_blank" rel="noopener">Vedi l'anteprima</a>` : ''}</span></div>`;
  };

  const d = ui.adsDentro;
  const scelto = d && (d.gruppo ? lista.flatMap(c => c.gruppi || []).find(g => g.id === d.gruppo) : lista.find(c => c.id === d.campagna));
  return `${barra(segmenti('ads-livello', livello, LIVELLI, 'Livello'))}
    ${scelto ? `<p class="sc-filtro-ads">Solo ${d.gruppo ? 'il gruppo' : 'la campagna'} «${esc(scelto.nome)}» <button class="sc-link" data-act="ads-tutto">Togli il filtro</button></p>` : ''}
    <div class="sc-card sc-meta"><table>
      <tr><th>${LIVELLI.find(l => l[0] === livello)[1]}</th>${colonne.map(([k, t]) => `<th aria-sort="${k === ordine[0] ? (verso > 0 ? 'ascending' : 'descending') : 'none'}"><button data-act="ads-ordine" data-v="${k}">${t}</button></th>`).join('')}</tr>
      ${righe.map(r => `<tr><td>${nome(r)}</td>${colonne.map(k => `<td>${k[3](r)}</td>`).join('')}</tr>`).join('')
        || `<tr><td colspan="${colonne.length + 1}">Niente da mostrare.</td></tr>`}
      ${righe.length > 1 ? `<tr class="sc-totale"><td>Totale di ${righe.length}</td>${colonne.map(([k]) => `<td>${totale[k] || ''}</td>`).join('')}</tr>` : ''}
    </table></div>`;
}

// Cosa fare per ogni campagna, con posizioni ed età.
function schedaCampagna(c) {
  const consigli = L.consigliCampagna(c);
  const tabella = (titolo, righe) => righe?.length ? `<h4>${titolo}</h4><div class="sc-scorre"><table>
    <tr><th></th><th>Spesa</th><th>Clic</th><th>Costo per clic</th><th>Contatti</th></tr>
    ${righe.map(r => { const x = L.indiciAds(r); return `<tr><td>${esc(r.nome)}</td><td>${soldi(r.spesa)}</td><td>${L.num(r.clic)}</td><td>${soldi(x.cpc)}</td><td>${L.num(x.contatti)}</td></tr>`; }).join('')}
  </table></div>` : '';
  return `<article class="sc-card sc-campagna">
    <header><h3>${esc(c.nome)}</h3><span class="sc-esito ${c.stato === 'attiva' ? 'su' : ''}">${esc(c.stato)}</span></header>
    ${consigli.length ? `<div class="sc-ottimizza">${consigli.map(x => `<p><strong>${esc(x.titolo)}</strong><span>${esc(x.perche)}</span></p>`).join('')}</div>`
      : '<p class="sc-nota">Niente di evidente da cambiare adesso.</p>'}
    ${c.posizioni?.length || c.eta?.length ? `<details><summary>Posizioni ed età</summary>${tabella('Dove è stata vista', c.posizioni)}${tabella('Fasce di età', c.eta)}</details>` : ''}
  </article>`;
}

// Senza campagne attive: il reel andato meglio e' il primo da sponsorizzare.
function proposta() {
  const r = L.riepilogo(contenuti, 'instagram', 'tutto', oggi()).migliore;
  if (!r) return '';
  return `<div class="sc-card sc-idea-ads"><h3>Da dove ripartire</h3>
    <p class="sc-nota">Il contenuto che ha raccolto più salvataggi e condivisioni è un buon candidato da sponsorizzare, con obiettivo «Traffico» o «Contatti».</p>
    <div class="sc-partenza">${voce(r.c, r.c.data ? esc(L.dataBreve(r.c.data)) : '')}</div></div>`;
}

// Il periodo scritto per esteso. Meta, per gli ultimi 30 e 7 giorni, si ferma a ieri.
function periodoAds(viste) {
  const letto = L.isoDi(new Date(campagne.aggiornato));
  const scritto = iso => new Date(iso + 'T12:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
  if (ui.adsPeriodo === 'totale') {
    const inizio = viste.map(c => c.dal).filter(Boolean).sort()[0];
    return { titolo: 'Da quando sono partite', date: inizio ? `dal ${scritto(inizio)} al ${scritto(letto)}` : `fino al ${scritto(letto)}` };
  }
  const giorni = ui.adsPeriodo === 'ultimi30' ? 30 : 7;
  return { titolo: `Ultimi ${giorni} giorni`, date: `dal ${scritto(L.piuGiorni(letto, -giorni))} al ${scritto(L.piuGiorni(letto, -1))}` };
}

function vistaCampagne() {
  const lista = campagne?.campagne || [];
  const errore = campagne?.errore && (campagne.tentato || 0) > (campagne.aggiornato || 0)
    ? `<p class="sc-avviso">L'ultima lettura non è riuscita: ${esc(campagne.errore)}</p>` : '';
  if (!campagne?.aggiornato) return errore + vuoto('Le campagne non sono ancora state lette. Compaiono al prossimo aggiornamento automatico.');
  const attive = lista.filter(c => c.stato === 'attiva');
  const filtro = attive.length ? ui.campagna : 'tutte';
  const p = ui.adsPeriodo;
  const viste = filtro === 'attive' ? attive : lista;
  const spesa = viste.reduce((a, c) => a + c[p].spesa, 0);
  const clic = viste.reduce((a, c) => a + c[p].clic, 0);
  const somma = (lista, k) => lista.reduce((a, c) => a + (c[p][k] || 0), 0);
  const contatti = somma(viste, 'contatti'), messaggi = somma(viste, 'messaggi');
  const origine = [['moduli', 'dai moduli Meta'], ['sito', 'dal sito']].map(([k, t]) => [somma(viste, k), t]).filter(([n]) => n)
    .map(([n, t]) => `${L.num(n)} ${t}`).join(' · ');
  // Il costo di un contatto si calcola solo sulle campagne che cercano contatti.
  const perContatti = viste.filter(c => ['Contatti', 'Vendite'].includes(L.OBIETTIVI[c.obiettivo]));
  const spesaContatti = somma(perContatti, 'spesa'), loro = somma(perContatti, 'contatti');
  const riquadro = (nome, valore, sotto) => `<div class="sc-card sc-breve"><small>${nome}</small><b>${valore}</b><span>${sotto}</span></div>`;
  const quando = new Date(campagne.aggiornato).toLocaleString('it-IT', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  const periodo = periodoAds(viste);
  const spese = viste.filter(c => c[p].spesa > 0).length;
  return `${errore}${attive.length ? '' : '<p class="sc-nota sc-attesa">Nessuna campagna attiva: qui sotto quelle degli ultimi 90 giorni.</p>'}
    ${barra(segmenti('ads-periodo', p, [['ultimi7', '7 giorni'], ['ultimi30', '30 giorni'], ['totale', 'Totale']], 'Periodo'),
      attive.length ? segmenti('campagna', filtro, [['attive', `Solo attive (${attive.length})`], ['tutte', 'Tutte']], 'Quali campagne') : '')}
    <p class="sc-periodo"><strong>${periodo.titolo}</strong> ${esc(periodo.date)} · ${spese} ${spese === 1 ? 'campagna ha speso' : 'campagne hanno speso'}</p>
    <div class="sc-breve-riga sc-tre">
      ${riquadro('Spesa nel periodo', soldi(spesa), viste.length === 1 ? '1 campagna' : `${viste.length} campagne mostrate`)}
      ${riquadro('Contatti secondo Meta', L.num(contatti), [origine, loro && soldi(spesaContatti / loro) + ' l\'uno', messaggi && L.num(messaggi) + ' conversazioni a parte'].filter(Boolean).join(' · ') || 'nessuno nel periodo')}
      ${riquadro('Clic sul link', L.num(clic), clic ? soldi(spesa / clic) + ' l\'uno' : 'nessuno nel periodo')}
    </div>
    ${viste.length ? tabellaAds(viste) + `<h3 class="sc-ris-titolo">Come migliorarle</h3>${viste.map(schedaCampagna).join('')}` : vuoto('Nessuna campagna negli ultimi 90 giorni.')}
    ${attive.length ? '' : proposta()}
    <p class="sc-nota">Lette il ${esc(quando)}. La Hub legge soltanto: modifiche e budget si fanno in Gestione inserzioni. I consigli sono regole di massima.</p>`;
}

// ── Disegno ────────────────────────────────────────────────────────────────
// ── SCRIPT: il copione di ogni contenuto, da spuntare mentre si gira ───────
// Mostra i tuoi contenuti con uno script scritto, ancora non pubblicati.
// Ogni scena si spunta con un tocco (stessa spunta del «Giro adesso»).
function schedaScript(c) {
  const scene = L.scritte(c);
  const fatte = scene.filter(x => x.fatto).length;
  const mancano = scene.length - fatte;
  const id = esc(c.id);
  const testo = (n, v, classe = '') => v ? `<em class="${classe}"><b>${n}</b>${esc(v)}</em>` : '';
  return `<article class="sc-card sc-copione ${mancano ? '' : 'completo'}">
    <div class="sc-copione-testa">
      <div><h3>${esc(titoloDi(c))}</h3>
        <div class="sc-etichette">${badge(c.stato)}${c.data ? `<span class="quando">${esc(L.dataLunga(c.data))}</span>` : ''}${c.fattibilita ? `<span>${esc(c.fattibilita)}</span>` : ''}</div></div>
      <strong class="sc-copione-conta">${mancano ? `Mancano ${mancano}` : 'Tutto girato'}<small>${fatte} di ${scene.length}</small></strong>
    </div>
    <div class="sc-avanzamento"><span><i style="width:${Math.round(fatte / scene.length * 100)}%"></i></span></div>
    ${scene.map((x, i) => `<button class="sc-scena ${x.fatto ? 'fatta' : ''}" data-act="spunta" data-id="${id}" data-sid="${esc(x.sid)}" aria-pressed="${!!x.fatto}">
      <i>${x.fatto ? ICON('CHECK', 18) : ''}</i>
      <span><small class="sc-scena-n">${L.tagDi(x) ? `<mark class="sc-tag">${esc(L.tagDi(x))}</mark>` : ''}Scena ${i + 1}${x.tempo ? ' · ' + esc(x.tempo) : ''}</small>
        ${testo('Si vede', x.vede, 'vede')}${testo('Si dice', x.dice, 'voce')}${testo('Scritta', x.scritta, 'scritta')}</span>
    </button>`).join('')}
    <div class="sc-azioni"><button class="sc-btn bordo" data-act="apri" data-id="${id}">Apri il contenuto</button>
      ${!mancano && c.stato === 'da_girare' ? `<button class="sc-btn" data-act="script-girato" data-id="${id}">Segna come pronto per il montaggio</button>` : ''}</div>
  </article>`;
}

const rigaScript = c => {
  const scene = L.scritte(c), fatte = scene.filter(x => x.fatto).length;
  const sotto = [L.nomeStato(c.stato), c.data ? L.dataLunga(c.data) : ''].filter(Boolean).map(esc).join(' · ');
  return `<button class="sc-card sc-riga-script" data-act="${scene.length ? 'apri-script' : 'apri'}" data-id="${esc(c.id)}">
    <span><strong>${esc(titoloDi(c))}</strong><small>${sotto}</small>
      ${scene.length ? `<span class="sc-avanzamento"><span><i style="width:${Math.round(fatte / scene.length * 100)}%"></i></span></span>` : ''}</span>
    <b class="${scene.length && fatte === scene.length ? 'ok' : ''}">${!scene.length ? 'Scrivi lo script' : fatte === scene.length ? 'Girato' : `${fatte} di ${scene.length}`}</b>
  </button>`;
};

function vistaScript() {
  // Solo i tuoi contenuti non ancora usciti (quelli presi con «La realizzo» o creati da te).
  const tutti = miei().filter(c => c.stato !== 'pubblicato');
  const aperto = tutti.find(c => c.id === ui.scriptId && L.scritte(c).length);
  if (aperto) return `<button class="sc-link sc-indietro" data-act="chiudi-script">← Tutti gli script</button><button class="sc-btn bordo" data-act="esporta" data-id="${esc(aperto.id)}">Invia questo script</button>${schedaScript(aperto)}`;
  const conScript = tutti.filter(c => L.scritte(c).length);
  const girato = c => L.scritte(c).every(x => x.fatto);
  const ordine = c => (c.stato === 'da_girare' ? 0 : 1);
  const perOrdine = (a, b) => ordine(a) - ordine(b) || (a.data || '9999').localeCompare(b.data || '9999') || titoloDi(a).localeCompare(titoloDi(b));
  const gruppi = {
    mancano: conScript.filter(c => !girato(c)).sort(perOrdine),
    girati: conScript.filter(girato).sort(perOrdine),
    senza: tutti.filter(c => !L.scritte(c).length).sort(perOrdine),
  };
  const scene = conScript.flatMap(c => L.scritte(c));
  const fatte = scene.filter(x => x.fatto).length;
  const parte = gruppi[ui.copione] ? ui.copione : 'mancano';
  const vuote = { mancano: conScript.length ? 'Hai girato tutte le scene.' : 'Nessuno script scritto.', girati: 'Nessun contenuto ancora girato per intero.', senza: 'Tutti i contenuti hanno uno script.' };
  const titoli = { 0: 'Da girare', 1: 'Da scrivere o preparare' };
  let ultimo = -1;
  return `${scene.length ? `<div class="sc-card sc-riepilogo-script">
      <div><strong>${fatte} di ${scene.length}</strong> scene girate</div>
      <div class="sc-avanzamento"><span><i style="width:${Math.round(fatte / scene.length * 100)}%"></i></span></div>
      <small>${gruppi.mancano.length} da finire · ${gruppi.girati.length} girati · ${gruppi.senza.length} senza script</small>
    </div>` : ''}
    ${barra(segmenti('copione', parte, [['mancano', `Con script · ${gruppi.mancano.length}`], ['girati', `Girati · ${gruppi.girati.length}`], ['senza', `Senza script · ${gruppi.senza.length}`]], 'Cosa guardi'), conScript.length ? '<button class="sc-btn bordo" data-act="esporta-script">Esporta</button>' : '')}
    ${gruppi[parte].map(c => { const o = ordine(c); const t = o !== ultimo ? `<h3 class="sc-ris-titolo">${titoli[o]}</h3>` : ''; ultimo = o; return t + rigaScript(c); }).join('') || vuoto(vuote[parte])}`;
}

const VISTE = {
  produzione: ['Produzione e calendario', vistaProduzione],
  script:     ['Script', vistaScript],
  feed:       ['Feed', vistaFeed],
  risultati:  ['Risultati', vistaRisultati],
  campagne:   ['Campagne', vistaCampagne],
  impostazioni: ['Impostazioni', vistaImpostazioni],   // si apre dall'ingranaggio accanto a «Nuovo»
};

// ── IMPOSTAZIONI ───────────────────────────────────────────────────────────
function vistaImpostazioni() {
  if (!ui.impostazioniLette) return vuoto('Carico le impostazioni…');
  const quanti = {};
  contenuti.forEach(c => { const k = L.categoriaDi(c); quanti[k] = (quanti[k] || 0) + 1; });
  const P = L.PREF;
  const righe = (chiave, titolo, nota, valori) => `<div class="sc-card sc-impo">
    <h3>${titolo}</h3><p class="sc-nota">${nota} Uno per riga.</p>
    <textarea id="impo-${chiave}" data-impo="${chiave}" rows="${Math.max(valori.length + 1, 4)}" aria-label="${titolo}">${esc(valori.join('\n'))}</textarea>
  </div>`;
  return `<div class="sc-card sc-impo">
    <h3>Categorie dei contenuti</h3>
    <p class="sc-nota">Cambia un nome e premi Invio: i contenuti di quella categoria lo seguono. Tocca il pallino per cambiare colore.</p>
    ${L.PILASTRI.map((nome, i) => `<div class="sc-impo-riga">
      <button type="button" class="sc-impo-colore sc-cat cat-${L.coloreDi(nome)}" data-act="colore-categoria" data-cat="${esc(nome)}" aria-label="Cambia colore di ${esc(nome)}"></button>
      <input class="sc-filtro" id="categoria-${i}" data-categoria="${esc(nome)}" value="${esc(nome)}" maxlength="30" aria-label="Nome della categoria ${esc(nome)}" autocomplete="off">
      <small>${quanti[nome] || 0} contenuti</small>
      <button type="button" class="sc-link" data-act="elimina-categoria" data-cat="${esc(nome)}">Elimina</button>
    </div>`).join('') || '<p class="sc-nota">Nessuna categoria.</p>'}
    <form class="sc-impo-riga" id="nuova-categoria">
      <input class="sc-filtro" id="nome-categoria" value="${esc(ui.categoriaDaAggiungere)}" maxlength="30" placeholder="Nuova categoria" aria-label="Nuova categoria" autocomplete="off">
      <button class="sc-btn" type="submit">Aggiungi</button>
    </form>
  </div>
  <div class="sc-card sc-impo">
    <h3>Nuovi contenuti</h3>
    <p class="sc-nota">Con cosa nasce ogni nuovo contenuto. Quelli già creati non cambiano.</p>
    <label class="sc-impo-riga"><span>Ora di pubblicazione</span><input class="sc-filtro" type="time" id="impo-ora" data-impo="ora" value="${esc(P.ora)}"></label>
    <div class="sc-impo-riga sc-impo-caselle"><span>Dove esce</span>
      ${Object.entries(L.PIATTAFORME).map(([id, x]) => `<label><input type="checkbox" id="impo-pf-${id}" data-impo="piattaforme" value="${id}" ${P.piattaforme.includes(id) ? 'checked' : ''}> ${x.nome}</label>`).join('')}
    </div>
  </div>
  <div class="sc-card sc-impo">
    <h3>Firma e hashtag</h3>
    <p class="sc-nota">Un testo fisso (contatti, sito, hashtag) da aggiungere alla didascalia con un tocco, nel passo Contenuto.</p>
    <textarea id="impo-firma" data-impo="firma" rows="4" aria-label="Firma e hashtag">${esc(P.firma)}</textarea>
  </div>
  ${righe('fattibilita', 'Quando si può girare', 'Le scelte che trovi nel passo Idea.', L.FATTIBILITA)}
  ${righe('tag', 'Tag delle scene', 'I suggerimenti che compaiono scrivendo lo script.', L.TAG_SCENA)}`;
}

// Salva e ridisegna; con null (nome vuoto o doppio) avvisa e rimette quello di prima.
async function salvaCategorie(nuove, messaggio) {
  if (!admin() || !ui.impostazioniLette) return false;
  if (!nuove) { toast('Nome vuoto o già usato', true); disegna(); return false; }
  return prova(() => dati.salvaImpostazioni(nuove), messaggio);
}

function disegna() {
  $('sc-tabs').innerHTML = Object.entries(VISTE).filter(([id]) => id !== 'impostazioni' && (id !== 'campagne' || admin())).map(([id, [nome]]) =>
    `<button class="sc-tab ${ui.vista === id ? 'attivo' : ''}" data-act="vai" data-vista="${id}" aria-pressed="${ui.vista === id}">${nome}</button>`).join('');
  $('sc-impostazioni').classList.toggle('attivo', ui.vista === 'impostazioni');
  if (!ui.caricato) return;
  // Ridisegnando, i telefoni restano scorsi dov'erano.
  const scorsi = new Map([...document.querySelectorAll('[data-scorri]')].map(el => [el.dataset.scorri, el.scrollTop]));
  const importa = admin() ? `<button class="sc-btn bordo" data-act="importa">Importa da file</button>` : '';
  const attivo = document.activeElement?.closest('#sc-corpo') ? document.activeElement.id : '';
  tenendoIVideo($('sc-corpo'), () => {
    $('sc-corpo').innerHTML = contenuti.length || ui.vista === 'impostazioni'
      ? VISTE[ui.vista][1]()
      : vuoto(`Non c'è ancora nessun contenuto.<div class="sc-azioni centro"><button class="sc-btn" data-act="nuovo">Nuovo contenuto</button>${importa}</div>`);
  });
  document.querySelectorAll('[data-scorri]').forEach(el => { el.scrollTop = scorsi.get(el.dataset.scorri) || 0; });
  if (attivo) $(attivo)?.focus();
}

// ── Scheda contenuto ───────────────────────────────────────────────────────
const NUOVO = () => ({ titolo: '', stato: 'idea', data: '', ora: L.PREF.ora, formato: 'Reel', pilastro: '', fattibilita: '', chi: '', didascalia: '', copertinaTesto: '', video: '', nota: '', copione: '', invito: '', scene: [], metriche: {}, piattaforme: [...L.PREF.piattaforme], tipo: 'reel', testi: {}, programmati: {} });

function apriScheda(id, preset) {
  const c = id ? trova(id) : null;
  if (id && !c) return;
  const bozza = { ...NUOVO(), ...structuredClone(c || {}), ...(!c && preset ? preset : {}) };
  delete bozza.id;
  // Lo script parte sempre con la prima scena pronta da scrivere (nella base, così da sola non conta come modifica).
  if (!(bozza.scene || []).length) bozza.scene = [{ sid: L.nuovoSid(), tempo: '0-3 s', vede: '', dice: '', scritta: '', luogo: '', fatto: false }];
  scheda = { id: id || null, bozza, base: structuredClone(bozza), aperte: new Set(), passo: S.passoDi(bozza), canale: null, posizione: null, copertina: copertine.get(id) || '', timer: null };
  statoSalvataggio(id ? '' : 'Scrivi il titolo: poi si salva da solo');
  disegnaScheda();
  $('scheda-corpo').scrollTop = 0;
  $('scheda').classList.add('aperta');
  adattaAnteprima();   // prima la scheda era nascosta e non si poteva misurare lo spazio
  document.body.classList.add('sc-bloccato');
  // Il tasto "indietro" del telefono chiude la scheda invece di lasciare la pagina.
  history.pushState({ sopra: true }, '');
}

// daStoria = la chiusura arriva già dal tasto "indietro".
function chiudiScheda(daStoria) {
  if (!scheda) return;
  const s = scheda;
  if (L.linkDa(s.link)) { aggiungiRiferimento(); }   // incollato ma non ancora aggiunto
  if (!s.id && !(s.bozza.titolo || '').trim() && !L.uguale(s.bozza, s.base)
    && !confirm('Senza titolo non si salva. Chiudere lo stesso?')) {
    if (daStoria) history.pushState({ sopra: true }, '');
    return;
  }
  salvaOra();
  scheda = null;
  // Il video dell'anteprima deve smettere con la scheda
  $('scheda').querySelectorAll('video').forEach(v => { v.pause(); v.removeAttribute('src'); v.load(); });
  $('scheda-corpo').innerHTML = '';
  $('scheda').classList.remove('aperta');
  document.body.classList.remove('sc-bloccato');
  if (!daStoria && history.state?.sopra) history.back();
}

const statoSalvataggio = testo => { $('scheda-stato').textContent = testo; };

// Si salva poco dopo l'ultima modifica.
function programmaSalvataggio() {
  clearTimeout(scheda.timer);
  statoSalvataggio('Salvataggio…');
  scheda.timer = setTimeout(salvaOra, 700);
}

// Scrive solo i campi cambiati, per non cancellare il lavoro fatto da altri.
async function salvaOra() {
  const s = scheda;
  if (!s) return;
  clearTimeout(s.timer);
  const b = s.bozza;
  if (!(b.titolo || '').trim() && !s.id) return statoSalvataggio('Scrivi il titolo: poi si salva da solo');
  const campi = {};
  Object.keys(b).forEach(k => { if (!L.uguale(b[k], s.base[k]) && !(k === 'titolo' && !b[k].trim())) campi[k] = structuredClone(b[k]); });
  if (s.id && !Object.keys(campi).length) return statoSalvataggio('Salvato');
  const firma = { aggiornato: Date.now(), aggiornatoDa: sessione.nome };
  if (L.proposta(b) && !b.esito) campi.esito = b.esito = 'tenuta';
  const prima = structuredClone(s.base);
  const nuovo = !s.id;
  if (nuovo) s.id = nuovoId();
  Object.assign(s.base, structuredClone(campi));
  try {
    if (nuovo) {
      await dati.crea({ ...nascita(), ...structuredClone(b), ...firma, origine: 'manuale', creato: Date.now() }, s.id);
      if (s.copertina) await dati.copertina(s.id, s.copertina);
      s.bozza.origine = s.base.origine = 'manuale';
    } else await dati.salva(s.id, { ...campi, ...conRegistro(trova(s.id), campi), ...firma });
    if (scheda === s) statoSalvataggio('Salvato');
  } catch (e) {
    console.error(e);
    // La scrittura è stata rifiutata: il testo resta nella scheda e si riprova.
    Object.assign(s.bozza, campi);
    s.base = prima;
    if (nuovo) s.id = null;
    if (scheda === s) { statoSalvataggio('Non salvato'); ridisegnaScheda(); }
    toast('Non salvato: ' + (e.code || e.message), true);
  }
}

// Sono arrivati dati nuovi mentre la scheda è aperta: si uniscono ai miei.
function aggiornaScheda() {
  if (!scheda?.id) return;
  const remoto = trova(scheda.id);
  if (!remoto) return;
  const { id, ...dopo } = structuredClone(remoto);
  let cambiata = false;
  Object.keys(dopo).forEach(k => {
    const v = L.fondi(scheda.base[k], scheda.bozza[k], dopo[k]);
    if (!L.uguale(v, scheda.bozza[k])) { scheda.bozza[k] = structuredClone(v); cambiata = true; }
    scheda.base[k] = dopo[k];
  });
  if (cambiata) ridisegnaScheda();
}

// Come si vedrà il contenuto, accanto a video, copertina e testo.
function anteprimaScheda() {
  const b = scheda.bozza, id = scheda.id || 'bozza';
  const c = { ...b, id, titolo: titoloDi(b), data: b.data || oggi() };
  const canali = L.piattaformeDi(c);
  const canale = canali.includes(scheda.canale) ? scheda.canale : canali[0];
  const possibili = [...posizioni(canale, L.tipoDi(c)), 'profilo'];
  const posizione = possibili.includes(scheda.posizione) ? scheda.posizione : possibili[0];
  const mappa = new Map(copertine);
  if (scheda.copertina) mappa.set(id, scheda.copertina); else mappa.delete(id);
  const opzioni = { profilo: datiProfilo, copertine: mappa, scelto: id, pulito: false, bio: false, altro: ui.altro, zone: !!scheda.zone,
    video: videoProva.get(id) || b.uscita?.leggera || b.uscita?.video || '', riserva: videoProva.get(id) || b.uscita?.video || '' };
  const altri = miei().filter(x => x.id !== id && x.data && L.piattaformeDi(x).includes(canale))
    .sort((x, y) => (y.data + (y.ora || '')).localeCompare(x.data + (x.ora || '')));
  const vista = posizione === 'profilo' ? profilo(canale, [c, ...altri].slice(0, 36), opzioni) : anteprima(c, canale, posizione, opzioni);
  const lista = L.controlli(c, !!scheda.copertina, canale).filter(x => !x.ok && x.testo !== 'Manca la data');
  const zone = posizione === 'schermo' || posizione === 'storia';
  return `<div class="sc-ante-comandi" role="group" aria-label="Come si vedrà">
      <div class="sc-ante-riga">
        ${canali.length > 1 ? segmenti('ante-canale', canale, canali.map(p => [p, L.PIATTAFORME[p].nome]), 'Piattaforma') : ''}
        ${zone ? interruttore('ante-zone', !!scheda.zone, 'Zone coperte') : ''}
      </div>
      ${segmenti('ante-posizione', posizione, possibili.map(p => [p, p === 'profilo' ? 'Nel profilo' : NOME_POSIZIONE[p]]), 'Dove lo guardi')}
    </div>
    <div class="sc-ante-vista">${vista}</div>
    ${zone ? `<p class="sc-nota sc-nota-zone" ${scheda.zone ? '' : 'hidden'}>Nelle zone evidenziate i comandi dell'app coprono il video: lì non mettere scritte o volti.</p>` : ''}
    ${lista.map(x => `<div class="sc-controllo no">${ICON('WARN', 16)}<span>${esc(x.testo)}</span></div>`).join('')}
    <p class="sc-nota">Ricostruzione indicativa: l'app vera può cambiare di poco tagli e posizioni.</p>`;
}

// Le zone coperte si accendono sul posto: ridisegnare l'anteprima fa ripartire il video.
function commutaZone(si) {
  document.querySelectorAll('.tel .pieno').forEach(p => {
    p.querySelectorAll(':scope > .zona').forEach(z => z.remove());
    if (si) p.insertAdjacentHTML('beforeend', ZONE_HTML);
  });
  document.querySelectorAll('[data-act="zone"], [data-act="ante-zone"]').forEach(b => b.setAttribute('aria-checked', String(!!si)));
  document.querySelectorAll('.sc-nota-zone').forEach(n => { n.hidden = !si; });
}

let timerAnteprima = null;
function aggiornaAnteprima(attesa = 0) {
  clearTimeout(timerAnteprima);
  timerAnteprima = setTimeout(() => {
    const el = $('sc-ante');
    if (!el || !scheda) return;
    tenendoIVideo(el, () => { el.innerHTML = anteprimaScheda(); });
    adattaAnteprima();
  }, attesa);
}

// Il telefono dell'anteprima si rimpicciolisce per stare tutto nello schermo, così non serve scorrere
// per vederlo (e resta fermo mentre si scorre il modulo). Sul telefono vero resta a misura piena.
function adattaAnteprima() {
  const corpo = $('scheda-corpo'), ante = $('sc-ante');
  if (!corpo || !ante || !corpo.clientHeight) return;   // scheda nascosta: niente da misurare
  corpo.style.setProperty('--zoom-tel', '1');
  const tel = ante.querySelector('.tel');
  if (!tel || innerWidth <= 800) return;
  const h3 = null, com = ante.querySelector('.sc-ante-comandi'), vista = ante.querySelector('.sc-ante-vista');
  const naturale = tel.getBoundingClientRect().height;
  const barra = vista ? Math.max(0, vista.getBoundingClientRect().height - naturale) : 0;   // comandi del video sotto il telefono
  const altri = (h3 ? h3.getBoundingClientRect().height + 8 : 0) + (com ? com.getBoundingClientRect().height + 8 : 0) + barra;
  const f = Math.max(.5, Math.min(1, (corpo.clientHeight - altri - 16) / naturale));
  corpo.style.setProperty('--zoom-tel', f.toFixed(3));
}
window.addEventListener('resize', () => { if (scheda) adattaAnteprima(); });

function disegnaScheda() {
  const b = scheda.bozza;
  $('scheda-fasi').innerHTML = S.fasi(b, scheda.passo);
  if (document.activeElement !== $('scheda-titolo')) $('scheda-titolo').value = b.titolo || '';
  const diagnosi = V.bloccoDiagnosi(A.diagnosi({ ...b, id: scheda.id }, contenuti, oggi()));
  tenendoIVideo($('scheda-corpo'), () => {
    $('scheda-corpo').innerHTML = S.corpo(b, scheda.copertina, scheda.aperte, scheda.passo, admin(), { diagnosi, anteprima: scheda.passo === 2 ? anteprimaScheda() : '', link: scheda.link });
  });
  $('scheda-avanza').innerHTML = S.avanzamento(b);
  $('scheda-elimina').hidden = !(scheda.id && admin());
  $('scheda-scarta').hidden = !(scheda.id && ['idea', 'da_girare'].includes(b.stato) && b.esito !== 'scartata');
  adattaAnteprima();
}

// Ridisegna senza perdere il punto: scorrimento, campo attivo e cursore.
function ridisegnaScheda() {
  const corpo = $('scheda-corpo');
  const y = corpo.scrollTop;
  const el = corpo.contains(document.activeElement) ? document.activeElement : null;
  const chiave = el && ['campo', 'scena', 'k', 'testo', 'metrica', 'piattaforma', 'rif'].filter(k => el.dataset[k] !== undefined)
    .map(k => `[data-${k}="${el.dataset[k]}"]`).join('');
  const cursore = el?.selectionStart;
  disegnaScheda();
  corpo.scrollTop = y;
  const nuovo = chiave && corpo.querySelector(chiave);
  if (nuovo) {
    nuovo.focus({ preventScroll: true });
    if (cursore != null && nuovo.setSelectionRange) nuovo.setSelectionRange(cursore, cursore);
  }
}

function aggiungiRiferimento() {
  const link = L.linkDa(scheda.link);
  if (!link) return toast('Incolla un link, per esempio instagram.com/reel/…', true);
  const lista = scheda.bozza.riferimenti || [];
  scheda.link = '';
  if (!lista.includes(link)) scheda.bozza.riferimenti = [...lista, link];
  ridisegnaScheda(); programmaSalvataggio();
}

function cambiaFase(stato) {
  const b = scheda.bozza;
  b.stato = stato;
  if (stato === 'programmato') b.programmati = Object.fromEntries(L.piattaformeDi(b).map(p => [p, true]));
  scheda.passo = S.passoDi(b);
  disegnaScheda();
  $('scheda-corpo').scrollTop = 0;
  programmaSalvataggio();
}

// Riduce mantenendo le proporzioni (ogni anteprima ritaglia a modo suo) e comprime:
// il risultato sta comodamente in un documento Firestore.
function preparaCopertina(file) {
  return new Promise((ok, ko) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 720 / img.width, 1280 / img.height);
      const tela = document.createElement('canvas');
      tela.width = Math.round(img.width * k); tela.height = Math.round(img.height * k);
      tela.getContext('2d').drawImage(img, 0, 0, tela.width, tela.height);
      URL.revokeObjectURL(url);
      ok(tela.toDataURL('image/jpeg', .75));
    };
    img.onerror = () => { URL.revokeObjectURL(url); ko(new Error('immagine non leggibile')); };
    img.src = url;
  });
}

// La durata del video scelto compila da sola l'ingrediente "Durata".
const durataDi = file => new Promise(ok => {
  const v = document.createElement('video');
  const url = URL.createObjectURL(file);
  const fine = s => { URL.revokeObjectURL(url); ok(s); };
  v.preload = 'metadata';
  v.onloadedmetadata = () => fine(v.duration);
  v.onerror = () => fine(0);
  v.src = url;
});

// Copia leggera per l'anteprima (max 540 px, circa 1 Mbit/s, senza audio): si registra riproducendo il video,
// quindi dura quanto il video stesso. Se il browser non sa farlo si resta sull'originale.
// Con la pagina in secondo piano il disegno si ferma: si mette in pausa anche la registrazione,
// altrimenti la copia resta con un fermo immagine o nera.
function riduciVideo(file) {
  return new Promise((ok, ko) => {
    const tipo = ['video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(t => window.MediaRecorder?.isTypeSupported(t));
    if (!tipo || !HTMLCanvasElement.prototype.captureStream) return ko(new Error('non supportato'));
    const url = URL.createObjectURL(file);
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
    let rec, guardia, finito = false, ultimo = -1, fermo = 0;
    const visibile = () => {
      if (!rec || finito) return;
      if (document.hidden) { v.pause(); if (rec.state === 'recording') rec.pause(); return; }
      if (rec.state === 'paused') rec.resume();
      if (!v.ended) v.play().catch(fine);
    };
    function fine(e, blob) {
      if (finito) return;
      finito = true;
      clearInterval(guardia);
      document.removeEventListener('visibilitychange', visibile);
      if (rec && rec.state !== 'inactive') rec.stop();
      v.pause(); v.removeAttribute('src'); v.load();
      URL.revokeObjectURL(url);
      e ? ko(e) : ok(blob);
    }
    v.onerror = () => fine(new Error('video non leggibile'));
    // Si parte dal primo fotogramma già pronto, così la copia non inizia nera.
    v.onloadeddata = async () => {
      v.onloadeddata = null;
      try {
        if (!v.videoWidth) throw new Error('video non leggibile');
        const k = Math.min(1, 540 / Math.min(v.videoWidth, v.videoHeight));
        const tela = document.createElement('canvas');
        tela.width = Math.round(v.videoWidth * k / 2) * 2; tela.height = Math.round(v.videoHeight * k / 2) * 2;
        const g = tela.getContext('2d');
        const disegna = () => { if (finito) return; g.drawImage(v, 0, 0, tela.width, tela.height); if (!v.ended) requestAnimationFrame(disegna); };
        rec = new MediaRecorder(tela.captureStream(30), { mimeType: tipo, videoBitsPerSecond: 1000000 });
        const pezzi = [];
        rec.ondataavailable = e => e.data.size && pezzi.push(e.data);
        rec.onstop = () => fine(null, new Blob(pezzi, { type: tipo }));
        v.onended = () => rec.stop();
        disegna();
        rec.start(500);
        document.addEventListener('visibilitychange', visibile);
        // Se la riproduzione non avanza per 20 secondi si rinuncia: meglio l'originale che una copia bloccata.
        guardia = setInterval(() => {
          if (document.hidden) return;
          fermo = v.currentTime === ultimo ? fermo + 1 : 0;
          ultimo = v.currentTime;
          if (fermo >= 20) fine(new Error('riproduzione bloccata'));
        }, 1000);
        if (document.hidden) visibile(); else await v.play();
      } catch (e) { fine(e); }
    };
  });
}

// Dopo un cambio di video si tolgono i file che nessuno usa più. Il video di una
// pubblicazione programmata resta: Meta deve ancora scaricarlo.
async function pulisciVecchi(id) {
  const c = scheda?.id === id ? scheda.base : trova(id);
  if (!c && !eliminati.has(id)) return;   // nel dubbio non si cancella niente
  try {
    await dati.pulisciVideo(id, c ? [c.uscita?.video, c.uscita?.leggera, c.programmazione?.video] : []);
  } catch (e) { console.warn('vecchi file non tolti', e); }
}

async function creaAnteprimaLeggera(s, file) {
  const originale = s.bozza.uscita?.video;
  try {
    const nota = $('sc-caricamento');
    if (nota) nota.textContent = "Preparo l'anteprima leggera…";
    const blob = await riduciVideo(file);
    if (eliminati.has(s.id)) return;
    const leggera = await dati.caricaAnteprima(s.id, blob);
    // Nel frattempo il video è stato cambiato o il contenuto eliminato: la copia non serve più.
    if (eliminati.has(s.id) || s.bozza.uscita?.video !== originale) return pulisciVecchi(s.id);
    const { anteprima: vecchia, ...uscita } = s.bozza.uscita;
    s.bozza.uscita = { ...uscita, leggera };
    if (scheda === s) { ridisegnaScheda(); salvaOra(); } else salva(s.id, { uscita: s.bozza.uscita });
  } catch (e) {
    console.warn('anteprima leggera non creata', e);
    const nota = $('sc-caricamento');
    if (nota && scheda === s) nota.textContent = s.bozza.uscita?.nome || '';
  }
}

async function caricaUscita(file) {
  const s = scheda;
  if (!/^video\/(mp4|quicktime)$/.test(file.type)) return toast('Serve un video MP4 o MOV', true);
  if (file.size > 300 * 1024 * 1024) return toast('Il video supera i 300 MB', true);
  if (!(s.bozza.titolo || '').trim()) return toast('Scrivi prima il titolo', true);
  await salvaOra();
  if (!s.id) return;
  try {
    const caricato = await dati.caricaVideo(s.id, file, p => { const el = $('sc-caricamento'); if (el) el.textContent = `Caricamento ${p}%`; });
    if (eliminati.has(s.id)) return pulisciVecchi(s.id);   // eliminato mentre caricava
    s.bozza.uscita = caricato;
    // Con il video allegato il contenuto è pronto: la fase avanza da sola.
    if (['idea', 'da_girare'].includes(s.bozza.stato)) s.bozza.stato = 'pronto';
    const durata = A.fasciaDurata(await durataDi(file));
    if (durata) s.bozza.ingredienti = { ...s.bozza.ingredienti, durata };
    if (scheda === s) { ridisegnaScheda(); await salvaOra(); } else await salva(s.id, { uscita: caricato, stato: s.bozza.stato, ...(durata ? { ingredienti: s.bozza.ingredienti } : {}) });
    // Solo a salvataggio riuscito: altrimenti il contenuto punta ancora al video di prima.
    if ((scheda === s ? s.base : trova(s.id))?.uscita?.video === caricato.video) await pulisciVecchi(s.id);
    toast('Video caricato');
    creaAnteprimaLeggera(s, file);
  } catch (e) {
    console.error(e);
    toast('Video non caricato: ' + (e.code || e.message), true);
    if (scheda === s) ridisegnaScheda();
  }
}

// ── Azioni ─────────────────────────────────────────────────────────────────
async function rifai(id) {
  const c = trova(id);
  if (!c) return;
  const copia = {
    ...NUOVO(), titolo: titoloDi(c) + ' (da rifare)', formato: c.formato || 'Reel', pilastro: c.pilastro || '',
    fattibilita: c.fattibilita || '', didascalia: c.didascalia || '', copertinaTesto: c.copertinaTesto || '',
    scene: (c.scene || []).map(s => ({ ...s, fatto: false })),
    piattaforme: L.piattaformeDi(c), tipo: L.tipoDi(c), testi: { ...(c.testi || {}) },
    nota: L.urlSicuro(c.permalink) ? 'Originale: ' + c.permalink : '',
    ingredienti: A.ingredientiDi(c), riferimenti: [...(c.riferimenti || [])],
    origine: 'rifatto', creato: Date.now(), ...nascita(), aggiornato: Date.now(), aggiornatoDa: sessione.nome,
  };
  await prova(() => dati.crea(copia), 'Aggiunto alle idee');
}

function scambia(a, b) {
  const x = trova(a), y = trova(b);
  if (!x || !y || a === b) return;
  const px = { data: x.data, ora: x.ora || '' }, py = { data: y.data, ora: y.ora || '' };
  salva(a, py); salva(b, px, 'Date scambiate');
}

async function importaFile(file) {
  await prova(async () => {
    const json = JSON.parse(await file.text());
    const lista = (json.contenuti || []).filter(c => c && typeof c.id === 'string' && /^[\w-]+$/.test(c.id) && c.titolo);
    if (!lista.length) throw new Error('il file non contiene contenuti');
    // Immagini e profilo viaggiano nello stesso file: si aggiungono solo se mancano.
    const immagini = Object.entries(json.copertine || {}).filter(([id, img]) => /^[\w-]+$/.test(id) && /^data:image\//.test(img));
    const n = await dati.importa(lista, immagini, json.profilo);
    toast(n.contenuti || n.immagini ? `Importati ${n.contenuti} contenuti e ${n.immagini} immagini` : 'Erano già tutti presenti');
  });
}

const AZIONI = {
  'colore-categoria': el => salvaCategorie(L.coloraCategoria(extra.impostazioni, el.dataset.cat), 'Colore cambiato'),
  'elimina-categoria': el => {
    const nome = el.dataset.cat, n = contenuti.filter(c => L.categoriaDi(c) === nome).length;
    if (!confirm(`Eliminare la categoria «${nome}»?${n ? ` I suoi contenuti (${n}) restano, senza categoria.` : ''}`)) return;
    salvaCategorie(L.cambiaCategoria(extra.impostazioni, nome, ''), 'Categoria eliminata');
  },
  'esporta': el => esporta([trova(el.dataset.id)].filter(Boolean)),
  'esporta-scheda': () => esporta([{ ...scheda.bozza, id: scheda.id }]),
  'esporta-elenco': () => esporta(cercatiMiei().filter(c => c.esito !== 'scartata' && (ui.categoria === null || L.categoriaDi(c) === ui.categoria)).sort(perData)),
  'esporta-script': () => esporta(miei().filter(c => c.stato !== 'pubblicato' && L.scritte(c).length).sort(perData)),
  'aggiungi-firma': () => {
    const b = scheda.bozza;
    if ((b.didascalia || '').includes(L.PREF.firma)) return toast('La firma c\'è già');
    b.didascalia = [(b.didascalia || '').trim(), L.PREF.firma].filter(Boolean).join('\n\n');
    ridisegnaScheda(); programmaSalvataggio();
  },
  'filtro-cat': el => { ui.categoria = el.dataset.cat ?? null; },
  'programma-uscita': () => {
    const b = scheda.bozza;
    if (!admin()) return;
    const mancano = L.perProgrammare(b);
    if (mancano.length) return toast('Per programmare manca: ' + mancano.join(', '), true);
    const piattaforme = L.piattaformeDi(b).filter(p => p === 'instagram' || p === 'facebook');
    const quando = L.quandoMs(b);
    const nomi = piattaforme.map(p => L.PIATTAFORME[p].nome).join(' e ');
    if (!confirm(`Pubblicare in automatico su ${nomi} il ${L.dataBreve(b.data)} alle ${b.ora}?`)) return;
    b.programmazione = {
      quando, creato: Date.now(), da: sessione.nome, video: b.uscita.video,
      testi: Object.fromEntries(piattaforme.map(p => [p, L.testoPer(b, p)])),
      esiti: Object.fromEntries(piattaforme.map(p => [p, { stato: 'in_attesa' }])),
    };
    b.stato = 'programmato';
    b.programmati = Object.fromEntries(piattaforme.map(p => [p, true]));
    ridisegnaScheda();
    salvaOra();
  },
  'annulla-uscita': () => {
    scheda.bozza.programmazione = null;
    scheda.bozza.stato = 'pronto';
    scheda.bozza.programmati = {};
    ridisegnaScheda();
    salvaOra();
    toast('Programmazione annullata');
  },
  vai: el => { ui.vista = el.dataset.vista; ui.scelto = null; window.scrollTo(0, 0); },
  giro: () => { mostraGiro(true); history.pushState({ sopra: true }, ''); },
  'chiudi-giro': () => { mostraGiro(false); if (history.state?.sopra) history.back(); },
  // Si parte dalle scene appena lette, così non si sovrascrive nulla.
  spunta: el => {
    const c = trova(el.dataset.id);
    if (c) salva(c.id, { scene: c.scene.map(x => x.sid === el.dataset.sid ? { ...x, fatto: !x.fatto } : x) });
  },
  parte: el => { ui.parte = el.dataset.v; },
  copione: el => { ui.copione = el.dataset.v; },
  'apri-script': el => { ui.scriptId = el.dataset.id; window.scrollTo(0, 0); },
  'chiudi-script': () => { ui.scriptId = null; window.scrollTo(0, 0); },
  'script-girato': el => {
    const c = trova(el.dataset.id);
    if (c) { ui.scriptId = null; salva(c.id, { stato: 'pronto' }); toast('Spostato in «Pronto»'); }
  },
  settimana: el => { ui.settimana = el.dataset.v; window.scrollTo(0, 0); },
  // Da proposta a contenuto mio: con lo script già scritto si può girare.
  prendi: el => {
    const c = trova(el.dataset.id);
    if (c) salva(c.id, { esito: 'tenuta', stato: c.stato === 'idea' && L.scritte(c).length ? 'da_girare' : c.stato }, 'Aggiunto ai tuoi contenuti');
  },
  'scarta-proposta': el => salva(el.dataset.id, { esito: 'scartata' }, 'Tolta dalle proposte'),
  'copia-didascalia': el => prova(() => navigator.clipboard.writeText(trova(el.dataset.id).didascalia), 'Testo copiato'),
  ripristina: el => salva(el.dataset.id, { esito: '' }, 'Ripristinata'),
  'scarta-scheda': async () => {
    const id = scheda.id;
    chiudiScheda();
    await salva(id, { esito: 'scartata' }, 'Scartata');
  },
  'ante-canale': el => { scheda.canale = el.dataset.v; ui.altro = false; aggiornaAnteprima(); },
  'ante-posizione': el => { scheda.posizione = el.dataset.v; ui.altro = false; aggiornaAnteprima(); },
  'ante-zone': () => { scheda.zone = !scheda.zone; commutaZone(scheda.zone); },
  passo: el => { scheda.passo = Number(el.dataset.v); disegnaScheda(); $('scheda-corpo').scrollTop = 0; },
  indietro: el => cambiaFase(el.dataset.v),
  gira: el => {
    scheda.bozza.scene = scheda.bozza.scene.map((x, i) => i === Number(el.dataset.i) ? { ...x, fatto: !x.fatto } : x);
    ridisegnaScheda(); programmaSalvataggio();
  },
  avanza: () => {
    const { prossimo, mancano } = L.passaggio(scheda.bozza);
    if (mancano.length && !confirm(`Manca: ${mancano.join(', ')}. Passare lo stesso a «${L.nomeStato(prossimo)}»?`)) return;
    cambiaFase(prossimo);
  },
  'copia-copione': () => prova(() => navigator.clipboard.writeText(L.copioneTesto(scheda.bozza)), 'Script copiato'),
  ordina: el => { ui.ordina = el.dataset.v; },
  'canale-ris': el => { ui.canaleRis = el.dataset.v; ui.tutteRighe = false; },
  campagna: el => { ui.campagna = el.dataset.v; ui.adsDentro = null; },
  'ads-livello': el => { ui.adsLivello = el.dataset.v; if (el.dataset.v === 'campagne') ui.adsDentro = null; },
  'ads-periodo': el => { ui.adsPeriodo = el.dataset.v; },
  'ads-ordine': el => { ui.adsOrdine = el.dataset.v; },
  'ads-dentro': el => {   // come in Gestione inserzioni: si scende di un livello
    const campagna = ui.adsLivello === 'campagne';
    ui.adsDentro = campagna ? { campagna: el.dataset.id } : { gruppo: el.dataset.id };
    ui.adsLivello = campagna ? 'gruppi' : 'inserzioni';
  },
  'ads-tutto': () => { ui.adsDentro = null; },
  periodo: el => { ui.periodo = el.dataset.v; ui.tutteRighe = false; },
  analisi: el => { ui.analisi = el.dataset.v; window.scrollTo(0, 0); },
  'altri-da-segnare': () => { ui.daSegnare += 10; },
  'togli-profilo': el => prova(() => dati.listaConfronto((extra.lista?.nomi || []).filter(n => n !== el.dataset.v)), 'Tolto'),
  'crea-da-ricetta': async () => {
    const r = A.ricetta(contenuti, datiProfilo.instagram, oggi());
    if (!r) return;
    const id = nuovoId();
    const titolo = 'Nuovo video' + (r.campi.pilastro ? ' · ' + r.campi.pilastro : '');
    const nota = 'Dalla ricetta:\n' + r.voci.map(v => `${v.nome}: ${v.valore} (${v.perche})`).join('\n');
    const ok = await prova(() => dati.crea({ ...NUOVO(), ...r.campi, titolo, nota, origine: 'manuale', creato: Date.now(), aggiornato: Date.now(), aggiornatoDa: sessione.nome, ...nascita() }, id), 'Aggiunto ai tuoi contenuti');
    if (!ok) return;
    ui.parte = 'miei'; disegna();
    if (trova(id)) apriScheda(id);
  },
  'tutte-righe': () => { ui.tutteRighe = !ui.tutteRighe; },
  nuovo: () => { ui.parte = 'miei'; disegna(); apriScheda(null); },
  apri: el => { ui.scelto = null; apriScheda(el.dataset.id); },
  anteprima: el => {
    const c = trova(el.dataset.id);
    if (c && !L.piattaformeDi(c).includes(ui.canale)) ui.canale = L.piattaformeDi(c)[0];
    ui.feed = el.dataset.id; ui.altro = false; ui.vista = 'feed';
  },
  canale: el => { ui.canale = el.dataset.v; ui.altro = false; },
  posizione: el => { ui.posizione = el.dataset.v; ui.altro = false; },
  zone: () => { ui.zone = !ui.zone; commutaZone(ui.zone); },
  pulito: () => { ui.pulito = !ui.pulito; },
  bio: () => { ui.bio = !ui.bio; },
  altro: () => { ui.altro = !ui.altro; },
  mese: el => { ui.mese = new Date(ui.mese.getFullYear(), ui.mese.getMonth() + Number(el.dataset.d), 1); },
  'giorno-apri': el => { const d = el.dataset.giorno; ui.giorniAperti.has(d) ? ui.giorniAperti.delete(d) : ui.giorniAperti.add(d); },
  scegli: el => { ui.scelto = ui.scelto === el.dataset.id ? null : el.dataset.id; if (ui.scelto) setTimeout(() => $('cal-colonna')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0); },
  giorno: el => {
    if (!ui.scelto) { apriScheda(null, { data: el.dataset.giorno }); return; }
    const id = ui.scelto; ui.scelto = null;
    salva(id, { data: el.dataset.giorno }, 'Messo in calendario');
  },
  // Diventa "programmato" solo quando lo è su tutte le piattaforme scelte.
  programmato: el => {
    const c = trova(el.dataset.id);
    const programmati = { ...(c.programmati || {}), [ui.canale]: !(c.programmati || {})[ui.canale] };
    const mancano = L.piattaformeDi(c).filter(p => !programmati[p]);
    const stato = mancano.length ? (c.stato === 'programmato' ? 'pronto' : c.stato) : 'programmato';
    salva(c.id, { programmati, stato }, !programmati[ui.canale] ? 'Annullato'
      : mancano.length ? 'Ora manca ' + mancano.map(p => L.PIATTAFORME[p].nome).join(' e ') : 'Programmato ovunque');
  },
  pubblicato: el => salva(el.dataset.id, { stato: 'pubblicato' }, 'Segnato come pubblicato'),
  sposta: el => {
    const { futuri } = ordineFeed();
    const i = futuri.findIndex(c => c.id === el.dataset.id);
    const altro = futuri[i + Number(el.dataset.d)];
    if (altro) scambia(el.dataset.id, altro.id);
  },
  copia: el => prova(() => navigator.clipboard.writeText(L.testoPer(trova(el.dataset.id), ui.canale)), 'Testo copiato'),
  rifai: el => rifai(el.dataset.id),
  importa: () => { $('sc-menu').open = false; $('file-import').click(); },
  'mese-oggi': () => { ui.mese = new Date(new Date().getFullYear(), new Date().getMonth(), 1); },
  'chiudi-scheda': () => chiudiScheda(),
  'togli-copertina': () => { scheda.copertina = ''; ridisegnaScheda(); if (scheda.id) prova(() => dati.copertina(scheda.id, ''), 'Copertina tolta'); },
  'aggiungi-scena': () => { scheda.bozza.scene = [...(scheda.bozza.scene || []), { sid: L.nuovoSid(), tempo: '', vede: '', dice: '', scritta: '', luogo: '', fatto: false }]; ridisegnaScheda(); programmaSalvataggio(); },
  'aggiungi-riferimento': aggiungiRiferimento,
  'togli-riferimento': el => { scheda.bozza.riferimenti = scheda.bozza.riferimenti.filter((_, i) => i !== Number(el.dataset.i)); ridisegnaScheda(); programmaSalvataggio(); },
  'togli-scena': el => { scheda.bozza.scene.splice(Number(el.dataset.i), 1); if (!scheda.bozza.scene.length) scheda.bozza.scene.push({ sid: L.nuovoSid(), tempo: '0-3 s', vede: '', dice: '', scritta: '', luogo: '', fatto: false }); ridisegnaScheda(); programmaSalvataggio(); },
  'elimina-scheda': async () => {
    if (!confirm('Eliminare definitivamente questo contenuto?')) return;
    const id = scheda.id;
    clearTimeout(scheda.timer);
    scheda.base = structuredClone(scheda.bozza);
    chiudiScheda();
    eliminati.add(id);
    await prova(async () => {
      try { await dati.elimina(id); } catch (e) { eliminati.delete(id); throw e; }
    }, 'Eliminato');
  },
};
// Azioni che cambiano solo l'interfaccia: dopo vanno ridisegnate.
const RIDISEGNA = new Set(['parte', 'settimana', 'vai', 'ordina', 'canale-ris', 'periodo', 'tutte-righe', 'analisi', 'altri-da-segnare', 'campagna', 'ads-livello', 'ads-periodo', 'ads-ordine', 'ads-dentro', 'ads-tutto', 'anteprima', 'altro', 'mese', 'scegli', 'giorno-apri', 'giorno', 'canale', 'posizione', 'pulito', 'bio', 'mese-oggi', 'copione', 'apri-script', 'chiudi-script', 'filtro-cat']);

document.addEventListener('click', e => {
  if (!e.target.closest('#sc-menu')) $('sc-menu').open = false;
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled || !AZIONI[el.dataset.act]) return;
  // Nell'anteprima della scheda le miniature non portano altrove.
  if (el.closest('.sc-ante-vista')) {
    if (el.dataset.act === 'altro') { ui.altro = !ui.altro; aggiornaAnteprima(); }
    return;
  }
  AZIONI[el.dataset.act](el);
  if (RIDISEGNA.has(el.dataset.act)) disegna();
});

document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.bozzaIdea !== undefined) { ui.nuovaIdea = t.value; return; }
  if (t.id === 'nome-categoria') { ui.categoriaDaAggiungere = t.value; return; }
  if (t.dataset.cerca !== undefined) { ui.cerca = t.value; $('elenco').innerHTML = elenco(); return; }
  if (scheda && t.dataset.rif) { scheda.link = t.value; return; }
  if (!scheda || t.dataset.ingrediente) return;   // le scelte si salvano al "change"
  if (t.dataset.campo) scheda.bozza[t.dataset.campo] = t.value;
  else if (t.dataset.testo) scheda.bozza.testi = { ...scheda.bozza.testi, [t.dataset.testo]: t.value };
  else if (t.dataset.scena !== undefined) scheda.bozza.scene = scheda.bozza.scene.map((x, i) => i === Number(t.dataset.scena) ? { ...x, [t.dataset.k]: t.type === 'checkbox' ? t.checked : t.value } : x);
  else if (t.dataset.metrica) {
    const m = { ...scheda.bozza.metriche };
    if (t.value === '') delete m[t.dataset.metrica]; else m[t.dataset.metrica] = Number(t.value);
    scheda.bozza.metriche = m;
  } else return;
  $('scheda-avanza').innerHTML = S.avanzamento(scheda.bozza);
  // Solo la riga di cosa manca: ridisegnare tutto toglierebbe il cursore.
  if ($('sc-manca')) $('sc-manca').textContent = S.rigaManca(scheda.bozza);
  if ($('sc-ante')) aggiornaAnteprima(500);
  programmaSalvataggio();
});

// Il profilo da confrontare si scrive come nome, @nome o indirizzo.
async function aggiungiProfilo() {
  const nome = $('nome-profilo').value.trim().replace(/^.*instagram\.com\//i, '').replace(/^@/, '').split(/[/?]/)[0].toLowerCase();
  if (!/^[a-z0-9._]{1,30}$/.test(nome)) return toast('Scrivi il nome del profilo, senza spazi', true);
  const nomi = extra.lista?.nomi || [];
  if (nomi.includes(nome)) return toast('C\'è già', true);
  if (nomi.length >= 8) return toast('Al massimo 8 profili', true);
  await prova(() => dati.listaConfronto([...nomi, nome]), 'Aggiunto');
}

document.addEventListener('submit', async e => {
  if (e.target.id === 'aggiungi-profilo') { e.preventDefault(); return aggiungiProfilo(); }
  if (e.target.id === 'nuova-categoria') {
    e.preventDefault();
    const nome = ui.categoriaDaAggiungere.trim();
    if (!nome) return $('nome-categoria').focus();
    const nuove = L.aggiungiCategoria(extra.impostazioni, nome);
    if (nuove) ui.categoriaDaAggiungere = '';
    if (!await salvaCategorie(nuove, 'Categoria aggiunta')) ui.categoriaDaAggiungere = nome;
    disegna();
    return $('nome-categoria')?.focus();
  }
  if (e.target.id !== 'cattura') return;
  e.preventDefault();
  const titolo = ui.nuovaIdea.trim();
  if (!titolo) return $('cattura-testo').focus();
  ui.nuovaIdea = ''; ui.cerca = ''; ui.categoria = null;
  const ok = await prova(() => dati.crea({ ...NUOVO(), titolo, pilastro: ui.nuovaCategoria, origine: 'manuale', creato: Date.now(), aggiornato: Date.now(), aggiornatoDa: sessione.nome, ...nascita() }), 'Idea aggiunta');
  if (!ok) ui.nuovaIdea = titolo;
  disegna();
  $('cattura-testo')?.focus();
});

document.addEventListener('change', async e => {
  const t = e.target;
  if (t.dataset.impo) {
    const chiave = t.dataset.impo;
    if (!admin() || !ui.impostazioniLette) return;
    let valore = t.value.trim();
    if (chiave === 'piattaforme') {
      valore = [...document.querySelectorAll('[data-impo="piattaforme"]:checked')].map(x => x.value);
      if (!valore.length) { toast('Almeno una piattaforma serve', true); return disegna(); }
    }
    if (chiave === 'fattibilita' || chiave === 'tag') valore = [...new Set(valore.split('\n').map(x => x.trim()).filter(Boolean))];
    return prova(() => dati.salvaImpostazioni({ ...extra.impostazioni, [chiave]: valore }), 'Impostazioni salvate');
  }
  if (t.dataset.categoria !== undefined) {
    const vecchio = t.dataset.categoria, nuovo = t.value.trim();
    if (nuovo === vecchio) return;
    return salvaCategorie(nuovo ? L.cambiaCategoria(extra.impostazioni, vecchio, nuovo) : null, 'Categoria rinominata');
  }
  if (t.dataset.file === 'uscita' && t.files[0]) {
    const file = t.files[0];
    t.value = '';
    return caricaUscita(file);
  }
  if (t.id === 'cattura-categoria') ui.nuovaCategoria = t.value;
  if (t.dataset.filtroBanca !== undefined) { ui.quandoBanca = t.value; disegna(); }
  // Ingredienti: nella scheda entrano nella bozza, dall'elenco si salvano subito.
  if (t.dataset.ingrediente) {
    const k = t.dataset.ingrediente;
    if (t.dataset.id) {
      const c = trova(t.dataset.id);
      if (c) await salva(c.id, { ingredienti: { ...c.ingredienti, [k]: t.value } });
    } else if (scheda) {
      scheda.bozza.ingredienti = { ...scheda.bozza.ingredienti, [k]: t.value };
      programmaSalvataggio();
    }
    return;
  }
  if (t.id === 'file-import' && t.files[0]) { await importaFile(t.files[0]); t.value = ''; }
  if (t.dataset.piattaforma) {
    const scelte = [...document.querySelectorAll('[data-piattaforma]')].filter(x => x.checked).map(x => x.dataset.piattaforma);
    if (!scelte.length) { t.checked = true; return toast('Serve almeno una piattaforma', true); }
    scheda.bozza.piattaforme = scelte;
    ridisegnaScheda(); programmaSalvataggio();
  }
  if (t.dataset.file === 'video' && t.files[0]) {
    if (videoProva.has(t.dataset.id)) URL.revokeObjectURL(videoProva.get(t.dataset.id));
    videoProva.set(t.dataset.id, URL.createObjectURL(t.files[0]));
    ui.feed = t.dataset.id;
    if (ui.posizione === 'feed') ui.posizione = null;
    disegna();
  }
  if (t.dataset.file === 'copertina' && t.files[0]) {
    await prova(async () => {
      scheda.copertina = await preparaCopertina(t.files[0]);
      ridisegnaScheda();
      if (scheda.id) { await dati.copertina(scheda.id, scheda.copertina); statoSalvataggio('Salvato'); }
    });
  }
});

document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && scheda && e.target.dataset?.rif) { e.preventDefault(); return aggiungiRiferimento(); }
  if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return;
  if (scheda) chiudiScheda();
  else if (ui.giro) AZIONI['chiudi-giro']();
});
// Un tocco sullo sfondo scuro chiude la scheda (solo se premere e rilasciare avvengono entrambi fuori, così selezionare il testo non la chiude).
let premutoFuori = false;
document.addEventListener('pointerdown', e => { premutoFuori = !!scheda && e.target === $('scheda'); });
document.addEventListener('pointerup', e => { if (premutoFuori && scheda && e.target === $('scheda')) chiudiScheda(); premutoFuori = false; });
window.addEventListener('popstate', () => { if (scheda) chiudiScheda(true); else if (ui.giro) mostraGiro(false); });
// Chiudendo o cambiando app si salva subito quello che è in attesa.
window.addEventListener('pagehide', () => salvaOra());
document.addEventListener('visibilitychange', () => { if (document.hidden) salvaOra(); });
// Ricorda quali blocchi sono aperti.
document.addEventListener('toggle', e => {
  const d = e.target;
  if (d.dataset?.parte && scheda) scheda.aperte[d.open ? 'add' : 'delete'](d.dataset.parte);
  if (d.dataset?.gruppo === 'banca') ui.banca = d.open;
  if (d.dataset?.ricetta !== undefined) ui.ricetta = d.open;
  if (d.dataset?.proposta) ui.schede[d.open ? 'add' : 'delete'](d.dataset.proposta);
}, true);

// Trascinamento col mouse (non l'HTML5 drag-and-drop, che sui bottoni è inaffidabile
// e non scorre la pagina): si trascina un contenuto su un giorno del calendario o
// su un altro post del feed. Sul telefono si usa «Metti in calendario».
const BERSAGLI = '[data-drop-giorno],[data-drop-scambia]';
let trasc = null;

function rilascia(c, el) {
  ui.scelto = null;
  const d = el.dataset;
  if (d.dropGiorno !== undefined && d.dropGiorno !== c.data) salva(c.id, { data: d.dropGiorno }, d.dropGiorno ? 'Spostato' : 'Tolto dal calendario');
  else if (d.dropScambia) scambia(c.id, d.dropScambia);
}

function bersaglioSotto() {
  if (!trasc) return null;
  return document.elementFromPoint(trasc.x, trasc.y)?.closest?.(BERSAGLI) || null;
}

function aggiornaTrascinamento() {
  if (!trasc || !trasc.attivo) return;
  const margine = 90, v = Math.min(26, Math.max(0, margine - Math.min(trasc.y, innerHeight - trasc.y)) / 3);
  if (v) scrollBy(0, trasc.y < innerHeight / 2 ? -v : v);
  const b = bersaglioSotto();
  if (b !== trasc.sopra) { trasc.sopra?.classList.remove('sopra'); trasc.sopra = b; b?.classList.add('sopra'); }
  trasc.ombra.style.transform = `translate(${trasc.x + 12}px, ${trasc.y + 12}px)`;
  trasc.raf = requestAnimationFrame(aggiornaTrascinamento);
}

function finisciTrascinamento(rilascio) {
  if (!trasc) return;
  const t = trasc; trasc = null;
  cancelAnimationFrame(t.raf);
  t.sopra?.classList.remove('sopra');
  document.querySelectorAll('.sopra').forEach(el => el.classList.remove('sopra'));
  t.ombra?.remove();
  document.body.classList.remove('sc-trascina');
  if (!t.attivo) return;
  // Il rilascio non deve contare come un tocco sul contenuto.
  const ferma = e => { e.stopPropagation(); e.preventDefault(); };
  window.addEventListener('click', ferma, { capture: true, once: true });
  setTimeout(() => window.removeEventListener('click', ferma, true), 0);
  const c = trova(t.id);
  if (rilascio && c && t.sopra) rilascia(c, t.sopra);
}

document.addEventListener('pointerdown', e => {
  if (e.pointerType === 'touch' || e.button !== 0) return;
  const el = e.target.closest?.('[data-drag]');
  if (!el || e.target.closest('.sc-metti')) return;
  trasc = { id: el.dataset.drag, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, attivo: false, sopra: null, titolo: el.querySelector('strong, .sc-ev-titolo')?.textContent || 'Contenuto' };
});
document.addEventListener('pointermove', e => {
  if (!trasc) return;
  trasc.x = e.clientX; trasc.y = e.clientY;
  if (!trasc.attivo && Math.hypot(trasc.x - trasc.x0, trasc.y - trasc.y0) > 6) {
    trasc.attivo = true;
    getSelection()?.removeAllRanges();
    document.body.classList.add('sc-trascina');
    trasc.ombra = document.createElement('div');
    trasc.ombra.className = 'sc-ombra';
    trasc.ombra.textContent = trasc.titolo;
    document.body.appendChild(trasc.ombra);
    trasc.raf = requestAnimationFrame(aggiornaTrascinamento);
  }
  if (trasc.attivo) e.preventDefault();
});
document.addEventListener('pointerup', () => finisciTrascinamento(true));
document.addEventListener('pointercancel', () => finisciTrascinamento(false));
window.addEventListener('blur', () => finisciTrascinamento(false));
document.addEventListener('mouseleave', () => finisciTrascinamento(false));
document.addEventListener('keydown', e => { if (e.key === 'Escape') finisciTrascinamento(false); });
document.addEventListener('dragstart', e => { if (e.target.closest?.('[data-drag]')) e.preventDefault(); });

// ── Avvio ──────────────────────────────────────────────────────────────────
function caricato() {
  const el = $('loading-screen');
  el.style.opacity = '0';
  setTimeout(() => { el.style.display = 'none'; }, 250);
}

function leggiSessione() {
  if (DEMO) return { nome: 'Prova', ruolo: 'admin', abilitato: true };
  try {
    const s = JSON.parse(sessionStorage.getItem('gr_session'));
    if (!s || !s.nome) return null;
    const perm = JSON.parse(sessionStorage.getItem('gr_permessi') || '{}');
    // Social va abilitata esplicitamente per ogni operatore (gli admin la vedono sempre).
    s.abilitato = s.ruolo === 'admin' || perm.moduli?.social?.sezioni?.social === true;
    return s;
  } catch (e) { return null; }
}

function errore(e) {
  console.error(e);
  ui.caricato = false;
  $('sc-corpo').innerHTML = vuoto(e && e.code === 'permission-denied'
    ? 'Accesso ai dati negato: le regole Firestore per la sezione Social non sono ancora pubblicate.'
    : 'Non riesco a collegarmi ai dati. Torna alla Hub, rientra e riprova.');
  caricato();
}

async function avvia() {
  hydrateIcons();
  sessione = leggiSessione();
  if (!sessione) { $('login-screen').classList.remove('hidden'); return caricato(); }
  if (!sessione.abilitato) { $('no-access-screen').classList.remove('hidden'); return caricato(); }
  $('sc-prova').hidden = !DEMO;
  $('sc-menu').hidden = !admin();
  $('sc-impostazioni').hidden = !admin();
  disegna();
  try {
    dati = await apriDati();
    await dati.avvia(
      lista => {
        contenuti = lista.map(c => L.conId({ ...c, stato: c.stato || 'idea' }));
        ui.caricato = true;
        disegna();
        aggiornaScheda();
        if (ui.giro) disegnaGiro();
        caricato();
      },
      (mappa, p, s, c, x) => { copertine = mappa; datiProfilo = p || {}; storico = s || {}; campagne = c || null; extra = x || {};
        L.applicaImpostazioni(extra.impostazioni);
        ui.impostazioniLette = true;
        // Una categoria rinominata o eliminata non resta scelta nei filtri.
        if (ui.categoria && !L.PILASTRI.includes(ui.categoria)) ui.categoria = null;
        if (!L.PILASTRI.includes(ui.nuovaCategoria)) ui.nuovaCategoria = '';
        disegna();
      },
      errore);
  } catch (e) { errore(e); }
}

avvia();
