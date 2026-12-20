// Funzioni pure della sezione Social: date, controlli prima di pubblicare, mediane.
// Nessun accesso a DOM o Firestore.

export const STATI = [
  { id: 'idea',        nome: 'Idea' },
  { id: 'da_girare',   nome: 'Da girare' },
  { id: 'pronto',      nome: 'Pronto' },
  { id: 'programmato', nome: 'Programmato' },
  { id: 'pubblicato',  nome: 'Pubblicato' },
];
export const nomeStato = id => (STATI.find(s => s.id === id) || STATI[0]).nome;

// Categorie di partenza (il campo «Tema» di Notion); poi si cambiano da Impostazioni.
const PREDEFINITE = ['Festività', 'Promozioni', 'Pet', 'Alloggi', 'Servizi', 'Struttura', 'Food', 'Territorio', 'Animazione'];
export const PILASTRI = [...PREDEFINITE];
export const NUMERO_COLORI = 9;   // le classi .sc-cat.cat-N di social.css
// Nomi vecchi (proposte della routine e contenuti già salvati) → categoria nuova, così i risultati non si spezzano.
export const CATEGORIE_VECCHIE = { 'Prenotazioni e offerte': 'Promozioni', 'Momenti in famiglia': 'Animazione' };

// Impostazioni: { categorie: [{ nome, colore }], rinomi: { vecchio: nuovo, '' se eliminata } }.
// Rinominare o eliminare non riscrive i contenuti: si traduce il nome quando si legge.
const predefinite = () => PREDEFINITE.map((nome, colore) => ({ nome, colore }));
const leggi = imp => ({ categorie: (imp && imp.categorie) || predefinite(), rinomi: (imp && imp.rinomi) || {} });
let attuali = leggi();
export function applicaImpostazioni(imp) {
  attuali = leggi(imp);
  const v = imp || {};
  FATTIBILITA.splice(0, FATTIBILITA.length, ...(v.fattibilita || FATTIBILITA_BASE));
  TAG_SCENA.splice(0, TAG_SCENA.length, ...(v.tag || TAG_BASE));
  PREF = { ora: v.ora || PREF_BASE.ora, piattaforme: v.piattaforme?.length ? v.piattaforme : PREF_BASE.piattaforme, firma: v.firma || '' };
  PILASTRI.splice(0, PILASTRI.length, ...attuali.categorie.map(x => x.nome));
}
export const coloreDi = nome => (attuali.categorie.find(x => x.nome === nome) || { colore: -1 }).colore;
const nomeAttuale = n => Object.hasOwn(attuali.rinomi, n) ? attuali.rinomi[n] : n;
export const categoriaDi = c => nomeAttuale(CATEGORIE_VECCHIE[c.pilastro] || c.pilastro || '');

// Le modifiche restituiscono impostazioni nuove, oppure null se il nome non va.
const stesso = (a, b) => a.toLocaleLowerCase('it') === b.toLocaleLowerCase('it');
export function aggiungiCategoria(imp, nome) {
  const { categorie, rinomi } = leggi(imp);
  nome = nome.trim();
  if (!nome || categorie.some(x => stesso(x.nome, nome))) return null;
  const usi = Array.from({ length: NUMERO_COLORI }, (_, i) => categorie.filter(x => x.colore === i).length);
  const r = { ...rinomi };
  delete r[nome];
  return { ...imp, categorie: [...categorie, { nome, colore: usi.indexOf(Math.min(...usi)) }], rinomi: r };
}
// nuovo = '' elimina la categoria.
export function cambiaCategoria(imp, vecchio, nuovo) {
  const { categorie, rinomi } = leggi(imp);
  nuovo = nuovo.trim();
  if (nuovo === vecchio || categorie.some(x => x.nome !== vecchio && stesso(x.nome, nuovo))) return null;
  const r = { ...rinomi };
  delete r[nuovo];
  Object.keys(r).forEach(k => { if (r[k] === vecchio) r[k] = nuovo; });
  r[vecchio] = nuovo;
  return {
    ...imp,
    categorie: nuovo ? categorie.map(x => x.nome === vecchio ? { ...x, nome: nuovo } : x) : categorie.filter(x => x.nome !== vecchio),
    rinomi: r,
  };
}
export function coloraCategoria(imp, nome) {
  const { categorie, rinomi } = leggi(imp);
  return { ...imp, categorie: categorie.map(x => x.nome === nome ? { ...x, colore: (x.colore + 1) % NUMERO_COLORI } : x), rinomi };
}
const FATTIBILITA_BASE = ['Ora · staff nel villaggio vuoto', "Ora · archivio dell'estate", 'Ora · sul territorio', "All'apertura", 'In piena estate'];
export const FATTIBILITA = [...FATTIBILITA_BASE];
// Valori con cui nasce un contenuto e il testo fisso da aggiungere alla didascalia.
const PREF_BASE = { ora: '20:00', piattaforme: ['instagram'], firma: '' };
export let PREF = { ...PREF_BASE };

// Piattaforme e formati. I limiti di testo e i tagli sono indicativi: ogni app li
// cambia nel tempo e secondo lo schermo.
//   taglio     = caratteri visibili nel feed prima di "altro"
//   taglioReel = caratteri visibili sopra il video a schermo intero
export const PIATTAFORME = {
  instagram: { nome: 'Instagram', sigla: 'IG', formati: ['reel', 'post', 'storia'], maxTesto: 2200, maxHashtag: 5, taglio: 125, taglioReel: 45 },
  facebook:  { nome: 'Facebook',  sigla: 'FB', formati: ['reel', 'post', 'storia'], maxTesto: 63206, taglio: 180, taglioReel: 70 },
  tiktok:    { nome: 'TikTok',    sigla: 'TT', formati: ['reel', 'post'],           maxTesto: 2200, taglio: 80,  taglioReel: 80 },
};
export const FORMATI = { reel: 'Video verticale (reel)', post: 'Post con foto', storia: 'Storia' };

export const piattaformeDi = c => {
  const p = (c.piattaforme || []).filter(x => PIATTAFORME[x]);
  return p.length ? p : ['instagram'];
};
export const tipoDi = c => FORMATI[c.tipo] ? c.tipo : 'reel';
// Instagram usa la didascalia; le altre possono avere un testo proprio.
export const testoPer = (c, p) => (p !== 'instagram' && ((c.testi || {})[p] || '').trim()) ? c.testi[p] : (c.didascalia || '');

const due = n => String(n).padStart(2, '0');
export const isoDi = d => `${d.getFullYear()}-${due(d.getMonth() + 1)}-${due(d.getDate())}`;
export const daIso = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const piuGiorni = (iso, n) => { const d = daIso(iso); d.setDate(d.getDate() + n); return isoDi(d); };
export const lunediDi = iso => piuGiorni(iso, -((daIso(iso).getDay() + 6) % 7));
export const dataBreve = iso => daIso(iso).toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' });
export const dataLunga = iso => daIso(iso).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });

// 6 settimane al massimo, da lunedì, che coprono il mese.
export function giorniDelMese(anno, mese) {
  const primo = isoDi(new Date(anno, mese, 1));
  const ultimo = isoDi(new Date(anno, mese + 1, 0));
  const out = [];
  for (let g = lunediDi(primo); g <= ultimo || out.length % 7; g = piuGiorni(g, 1)) {
    out.push({ iso: g, nelMese: g >= primo && g <= ultimo });
  }
  return out;
}

const SEGNAPOSTO = /\[[^\]]*\]/g;
const INVITO = /link in bio|\bdm\b|commenti|commenta|scriv|salva|manda|prenot|preventivo/i;

export function segnaposti(c) {
  const testi = [...piattaformeDi(c).map(p => testoPer(c, p)), c.copertinaTesto, ...(c.scene || []).flatMap(s => [s.dice, s.scritta])];
  return [...new Set(testi.join('\n').match(SEGNAPOSTO) || [])];
}

// Controlli per una piattaforma. Ogni voce: { ok, testo, blocca }.
// blocca = impedisce di segnare "programmato" su quella piattaforma.
export function controlli(c, haCopertina, p = piattaformeDi(c)[0]) {
  const P = PIATTAFORME[p];
  const tipo = tipoDi(c);
  const out = [];
  const voce = (ok, si, no, blocca) => out.push({ ok: !!ok, testo: ok ? si : no, blocca: !!blocca });
  if (!P.formati.includes(tipo)) voce(false, '', `${P.nome} non ha il formato «${FORMATI[tipo]}»`, true);
  voce(c.data, 'Data scelta', 'Manca la data', true);
  const sp = [...new Set([testoPer(c, p), c.copertinaTesto].join('\n').match(SEGNAPOSTO) || [])];
  voce(!sp.length, 'Nessun campo tra parentesi', `Da completare: ${sp.join(' ')}`, true);
  voce(haCopertina, 'Immagine di copertina caricata', 'Manca l’immagine di copertina');
  if (tipo === 'storia') return out;   // le storie non hanno didascalia

  const testo = testoPer(c, p).trim();
  const prima = testo.split('\n')[0] || '';
  voce(testo, 'Didascalia scritta', 'Manca la didascalia', true);
  if (!testo) return out;
  voce(testo.length <= P.maxTesto, `${testo.length} caratteri`, `Troppo lunga: ${testo.length} caratteri su ${P.maxTesto}`, true);
  voce(prima.length <= P.taglio, 'La prima riga si legge prima di "altro"', 'La prima riga è troppo lunga: finisce dietro "altro"');
  voce(INVITO.test(testo), 'C’è un invito a fare qualcosa', 'Manca un invito (link, messaggio, commento…)');
  if (P.maxHashtag) {
    const n = (testo.match(/(^|\s)#[\p{L}\p{N}_]+/gu) || []).length;
    voce(n <= P.maxHashtag, `Hashtag: ${n}`, `${n} hashtag: ${P.nome} ne conta al massimo ${P.maxHashtag}`);
  }
  if (p === 'facebook' && /link in bio/i.test(testo)) voce(false, '', 'Su Facebook «link in bio» non serve: scrivi il link nel testo');
  return out;
}

// Una riga sola su cosa resta da fare.
export function cosaManca(c) {
  if (c.stato === 'idea') return scritte(c).length ? '' : 'Da scrivere';
  if (c.stato === 'da_girare') {
    const n = (c.scene || []).filter(s => !s.fatto).length;
    return !n ? 'Girato: manca il montaggio' : n === 1 ? '1 scena da girare' : `${n} scene da girare`;
  }
  if (c.stato === 'pronto') return 'Da programmare';
  return '';
}

export function mediana(valori) {
  const v = valori.filter(x => Number.isFinite(x)).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

export function indici(c) {
  const m = c.metriche || {};
  if (!(m.views > 0)) return null;
  return {
    views: m.views,
    salvataggi: Number.isFinite(m.saves) ? m.saves * 1000 / m.views : NaN,
    condivisioni: Number.isFinite(m.shares) ? m.shares * 1000 / m.views : NaN,
    // Solo dove Meta li concede: secondi guardati in media, persone raggiunte,
    // quota di chi scorre via subito.
    tenuta: Number.isFinite(m.tenuta) ? m.tenuta : NaN,
    raggiunti: Number.isFinite(m.reach) ? m.reach : NaN,
    salto: Number.isFinite(m.salto) ? m.salto : NaN,
  };
}

export function mediane(contenuti) {
  const tutti = contenuti.filter(c => c.stato === 'pubblicato').map(indici).filter(Boolean);
  return {
    quanti: tutti.length,
    views: mediana(tutti.map(i => i.views)),
    salvataggi: mediana(tutti.map(i => i.salvataggi)),
    condivisioni: mediana(tutti.map(i => i.condivisioni)),
  };
}

export const num = (n, dec = 0) => Number.isFinite(n)
  ? n.toLocaleString('it-IT', { minimumFractionDigits: dec, maximumFractionDigits: dec, useGrouping: true })
  : '–';

export const urlSicuro = u => /^https?:\/\//i.test((u || '').trim()) ? u.trim() : '';

// ── Processo: ideazione → script → riprese → montaggio → programmazione ────

// Proposte: quelle del piano settimanale e della banca idee. Stanno nel piano
// finché non le prendi; solo allora diventano contenuti tuoi.
export const proposta = c => c.origine === 'piano' || c.origine === 'banca';
export const mia = c => !proposta(c) || c.esito === 'tenuta' || ['pronto', 'programmato', 'pubblicato'].includes(c.stato);

// La settimana sta nel campo o nell'id "piano_AAAA-MM-GG_n".
export const settimanaDi = c => c.settimana || ((String(c.id).match(/^piano_(\d{4}-\d{2}-\d{2})_/) || [])[1] || '');
// Si vedono l'ultima settimana e le due prima.
export const settimaneRecenti = contenuti => [...new Set(contenuti.filter(c => c.origine === 'piano').map(settimanaDi).filter(Boolean))].sort().reverse().slice(0, 3);
export function nomeSettimana(lunedi) {
  const a = daIso(lunedi), b = daIso(piuGiorni(lunedi, 6));
  const mese = d => d.toLocaleDateString('it-IT', { month: 'short' });
  return a.getMonth() === b.getMonth() ? `${a.getDate()}–${b.getDate()} ${mese(b)}` : `${a.getDate()} ${mese(a)} – ${b.getDate()} ${mese(b)}`;
}

// Etichette suggerite per le scene (se ne può scrivere anche una propria).
const TAG_BASE = ['HOOK', 'SVILUPPO', 'DETTAGLIO', 'TRANSIZIONE', 'PROVA', 'CTA', 'CHIUSURA'];
export const TAG_SCENA = [...TAG_BASE];
export const tagDi = s => String(s.tag || '').trim().toUpperCase();

// Scene in cui c'è già scritto qualcosa.
export const scritte = c => (c.scene || []).filter(s => (s.vede || s.dice || s.scritta || '').trim());

// Fase successiva, nome del tasto e cosa conviene avere. Niente è bloccante:
// si può andare avanti lo stesso, dopo conferma.
export function passaggio(c) {
  const testo = piattaformeDi(c).every(p => testoPer(c, p).trim()) || tipoDi(c) === 'storia';
  const dopo = (prossimo, azione, voci = []) => ({ prossimo, azione, mancano: voci.filter(([ok]) => !ok).map(([, t]) => t) });
  switch (c.stato) {
    case 'idea': return dopo('da_girare', 'Script pronto', [[scritte(c).length, 'almeno una scena scritta']]);
    case 'da_girare': return dopo('pronto', 'Contenuto pronto', [[(c.scene || []).every(s => s.fatto), 'alcune scene da girare']]);
    case 'pronto': return dopo('programmato', 'Segna programmato', [[c.data, 'il giorno'], [testo, 'la didascalia'], [!segnaposti(c).length, 'i campi tra parentesi']]);
    case 'programmato': return dopo('pubblicato', 'Segna pubblicato');
    default: return dopo(null, '');
  }
}

// Il copione come testo semplice, da incollare o mandare a chi gira.
export function copioneTesto(c) {
  const righe = [c.titolo || '', ''];
  (c.scene || []).forEach((s, i) => {
    righe.push(`SCENA ${i + 1}${s.tempo ? ' (' + s.tempo + ')' : ''}${s.luogo ? ' · ' + s.luogo : ''}`);
    if (s.vede) righe.push('Si vede: ' + s.vede);
    if (s.dice) righe.push((s.voce ? s.voce + ': ' : 'Si dice: ') + s.dice);
    if (s.scritta) righe.push('Scritta: ' + s.scritta);
    righe.push('');
  });
  if (c.copione) righe.push('NOTE E DIALOGHI', c.copione, '');
  if (c.invito) righe.push('CHIUSURA: ' + c.invito);
  return righe.join('\n').trim();
}

// ── Unione delle modifiche ─────────────────────────────────────────────────
// Due persone possono lavorare sullo stesso contenuto. base = com'era quando
// l'ho letto, mio = com'è nella mia scheda, loro = com'è adesso sul server.
// Si tiene ciò che ho cambiato io e, per tutto il resto, ciò che dice il server.
export function uguale(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  const ka = Object.keys(a), kb = Object.keys(b);
  return ka.length === kb.length && ka.every(k => k in b && uguale(a[k], b[k]));
}

const oggetto = x => !!x && typeof x === 'object' && !Array.isArray(x);
const sceneConId = x => Array.isArray(x) && x.every(s => s && s.sid);

export function fondi(base, mio, loro) {
  if (uguale(mio, base)) return loro;
  if (uguale(loro, base) || uguale(mio, loro)) return mio;
  if (sceneConId(mio) && sceneConId(loro)) {
    const prima = new Map((base || []).map(s => [s.sid, s]));
    const suoi = new Map(loro.map(s => [s.sid, s]));
    const miei = new Set(mio.map(s => s.sid));
    const out = [];
    for (const s of mio) {
      if (suoi.has(s.sid)) out.push(fondi(prima.get(s.sid), s, suoi.get(s.sid)));
      else if (!uguale(s, prima.get(s.sid))) out.push(s);   // tolta di là, ma io l'ho cambiata
    }
    for (const s of loro) if (!miei.has(s.sid) && !prima.has(s.sid)) out.push(s);   // aggiunta di là
    return out;
  }
  if (oggetto(mio) && oggetto(loro)) {
    const out = {};
    for (const k of new Set([...Object.keys(mio), ...Object.keys(loro)])) {
      const v = fondi(base?.[k], mio[k], loro[k]);
      if (v !== undefined) out[k] = v;
    }
    return out;
  }
  return mio;
}

// Uniforma ciò che si legge: fasi che non ci sono più, e scene vecchie senza
// identificativo (si assegna per posizione, uguale per tutti).
const FASI_VECCHIE = { script: 'idea', montaggio: 'da_girare' };
export const conId = c => ({ ...c, stato: FASI_VECCHIE[c.stato] || c.stato,
  ...(c.scene ? { scene: c.scene.map((s, i) => s.sid ? s : { ...s, sid: 's' + i }) } : {}) });
export const nuovoSid = () => 'n' + Math.random().toString(36).slice(2, 9);

// ── Riprese ────────────────────────────────────────────────────────────────
export function luogoDi(c, scena) {
  if (scena.luogo) return scena.luogo;
  const f = c.fattibilita || '';
  if (f.includes('archivio')) return "Dall'archivio dell'estate";
  if (f.includes('territorio')) return 'Sul territorio';
  return 'Nel villaggio';
}

// Scene di tutti i contenuti da girare, raggruppate per luogo.
export function scenePerLuogo(contenuti) {
  const gruppi = new Map();
  contenuti.filter(c => c.stato === 'da_girare' && mia(c) && c.esito !== 'scartata')
    .sort((a, b) => (a.data || '9999').localeCompare(b.data || '9999'))
    .forEach(c => (c.scene || []).forEach((s, i) => {
      const l = luogoDi(c, s);
      if (!gruppi.has(l)) gruppi.set(l, []);
      gruppi.get(l).push({ c, s, i });
    }));
  return [...gruppi.entries()].map(([luogo, scene]) => ({ luogo, scene }));
}

// ── Cosa funziona: i video usciti che nascono da una proposta ──────────────
const parole = t => new Set(String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(w => w.length > 3 && w !== 'garden' && w !== 'river' && !w.startsWith('marinadi')).slice(0, 40));
const PRIMA_PROPOSTA = '2026-11-28';

// Un video si riconosce se è il contenuto stesso della proposta, oppure se la
// didascalia ha almeno metà delle parole in comune ed è uscito dopo.
export function ideePubblicate(contenuti) {
  const idee = contenuti.filter(proposta).map(c => ({ c, w: parole(c.didascalia), dal: settimanaDi(c) || PRIMA_PROPOSTA }))
    .filter(x => x.w.size >= 4);
  const out = [];
  contenuti.filter(c => c.stato === 'pubblicato' && indici(c)).forEach(c => {
    if (proposta(c)) return out.push({ idea: c, video: c });
    const w = parole(c.didascalia);
    if (w.size < 4 || !(c.data >= PRIMA_PROPOSTA)) return;
    let migliore = null, quanto = 0;
    idee.forEach(i => {
      if (c.data < i.dal) return;
      const comuni = [...i.w].filter(x => w.has(x)).length / Math.min(i.w.size, w.size);
      if (comuni > quanto) { quanto = comuni; migliore = i; }
    });
    if (quanto >= .5) out.push({ idea: migliore.c, video: c });
  });
  return out.sort((a, b) => (b.video.data || '').localeCompare(a.video.data || ''));
}

// Reel usciti da poco con i numeri delle prime 24 ore (o quelli di adesso, se
// sono ancora nel primo giorno). La mediana serve almeno tre reel misurati.
export function partenze(contenuti, adesso = Date.now()) {
  const reel = contenuti.filter(c => c.stato === 'pubblicato' && c.tipo !== 'storia' && c.formato === 'Reel' && c.data);
  const misurati = reel.map(c => c.prime24?.views).filter(Number.isFinite).sort((a, b) => a - b);
  const meta = misurati.length >> 1;
  const mediana = misurati.length < 3 ? 0
    : misurati.length % 2 ? misurati[meta] : (misurati[meta - 1] + misurati[meta]) / 2;
  const lista = reel.map(c => {
    if (Number.isFinite(c.prime24?.views)) return { c, views: c.prime24.views, inCorso: false };
    const ore = (adesso - new Date(`${c.data}T${c.ora || '12:00'}`)) / 3600000;
    return ore >= 0 && ore < 24 && Number.isFinite(c.metriche?.views) ? { c, views: c.metriche.views, inCorso: true } : null;
  }).filter(Boolean).sort((a, b) => b.c.data.localeCompare(a.c.data)).slice(0, 8);
  return { lista, mediana };
}

// ── Pubblicazione automatica ───────────────────────────────────────────────
export const quandoMs = c => c.data && c.ora ? new Date(`${c.data}T${c.ora}`).getTime() : 0;

// Cosa manca prima di poter premere "Programma".
export function perProgrammare(c, adesso = Date.now()) {
  const p = piattaformeDi(c).filter(x => x === 'instagram' || x === 'facebook');
  const out = [];
  if (!(c.titolo || '').trim()) out.push('il titolo');
  if (!p.length) out.push('Instagram o Facebook tra le piattaforme');
  if (tipoDi(c) !== 'reel') out.push('un video verticale (reel) come tipo di uscita');
  if (!c.uscita?.video) out.push('il video');
  if (quandoMs(c) <= adesso) out.push('giorno e ora futuri');
  if (p.some(x => !testoPer(c, x).trim())) out.push('la didascalia');
  if (p.some(x => /\[[^\]]*\]/.test(testoPer(c, x)))) out.push('le parti tra parentesi quadre da completare');
  return out;
}

// ── Risultati: numeri per canale, periodo e serie ──────────────────────────
// Per ogni canale solo le colonne che il canale fornisce davvero. "qualita" =
// colonne che decidono cosa ha funzionato (non le sole visualizzazioni).
export const CANALI_RIS = {
  instagram: { cosa: 'reel', qualita: ['salvataggi', 'condivisioni'], colonne: [
    ['views', 'Visualizzazioni', 0], ['salvataggi', 'Salvataggi ogni 1.000', 1], ['condivisioni', 'Condivisioni ogni 1.000', 2], ['tenuta', 'Secondi guardati', 1]] },
  tiktok: { cosa: 'video', qualita: ['reazioni', 'condivisioni'], colonne: [
    ['views', 'Visualizzazioni', 0], ['reazioni', 'Mi piace ogni 1.000', 1], ['condivisioni', 'Condivisioni ogni 1.000', 2]] },
  facebook: { cosa: 'post', qualita: ['reazioni', 'condivisioni'], colonne: [
    ['reazioni', 'Reazioni', 0], ['commenti', 'Commenti', 0], ['condivisioni', 'Condivisioni', 0]] },
};

export function numeriDi(c, canale) {
  if (canale === 'instagram') return indici(c);
  const m = (canale === 'tiktok' ? c.metricheTk : c.metricheFb) || {};
  const o = x => Number.isFinite(x) ? x : NaN;
  if (canale === 'tiktok') {
    return m.views > 0 ? { views: m.views, reazioni: o(m.likes) * 1000 / m.views, condivisioni: o(m.shares) * 1000 / m.views } : null;
  }
  return Object.keys(m).length ? { reazioni: o(m.likes), commenti: o(m.comments), condivisioni: o(m.shares) } : null;
}

// Il pilastro scritto nella scheda; per i contenuti importati si deduce dal testo.
const SERIE = [
  ['Alloggi', /\bep\.\s*\d+\s*\|\s*(?!.*marche)|casa mobile|villino|super titania|riviera|lavori in corso|alloggi/],
  ['Territorio', /dove andare nelle marche|loreto|ancona|ascoli|campofilone|acquaviva|borgo|colline delle marche/],
  ['Promozioni', /prenot|promo|offert|€|preventivo|last minute/],
  ['Persone del Garden River', /domand|abbiamo chiesto|abbiamo fatto qualche domanda|microfono|parole più belle|il nostro staff/],
  ['Pet', /\bcan[ei]\b|cuccioli|\bpet\b|quattro zampe/],
  ['Animazione', /bambin|famigli|piccol|piscina|animazione|compleanno|spiaggia/],
];
export function serieDi(c) {
  if (c.pilastro) return categoriaDi(c) || 'Altro';
  const t = `${c.titolo || ''} ${c.didascalia || ''}`.toLowerCase();
  return nomeAttuale((SERIE.find(([, re]) => re.test(t)) || ['Altro'])[0]) || 'Altro';
}

// periodo: 'tutto' | '90' (ultimi 90 giorni) | 'estate' (ultima estate con contenuti)
export function nelPeriodo(lista, periodo, oggiIso) {
  if (periodo === '90') {
    const da = piuGiorni(oggiIso, -90);
    return lista.filter(c => c.data >= da);
  }
  if (periodo === 'estate') {
    const estive = lista.filter(c => /^\d{4}-0[6-9]-/.test(c.data || '') && c.data.slice(5) <= '09-15');
    const anno = estive.map(c => c.data.slice(0, 4)).sort().at(-1);
    return estive.filter(c => c.data.startsWith(anno));
  }
  return lista;
}

export function riepilogo(contenuti, canale, periodo, oggiIso) {
  const conf = CANALI_RIS[canale];
  const tutti = contenuti.filter(c => c.stato === 'pubblicato' && numeriDi(c, canale));
  const righe = nelPeriodo(tutti, periodo, oggiIso).map(c => ({ c, n: numeriDi(c, canale) }));
  const mediane = Object.fromEntries(conf.colonne.map(([k]) => [k, mediana(righe.map(r => r.n[k]))]));
  // Una colonna senza nemmeno un numero non si mostra.
  const colonne = conf.colonne.filter(([k]) => righe.some(r => Number.isFinite(r.n[k])));
  // forza: quante volte il solito nelle colonne di qualita' (un valore anomalo conta al massimo 10)
  righe.forEach(r => {
    const v = conf.qualita.map(k => mediane[k] > 0 ? Math.min(10, r.n[k] / mediane[k]) : NaN).filter(Number.isFinite);
    r.forza = v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0;
  });
  const gruppi = new Map();
  righe.forEach(r => { const s = serieDi(r.c); gruppi.set(s, [...(gruppi.get(s) || []), r]); });
  const prima = conf.colonne[0][0];
  const serie = [...gruppi].map(([nome, g]) => ({
    nome, quanti: g.length, forza: mediana(g.map(r => r.forza)) || 0, solito: mediana(g.map(r => r.n[prima])),
  })).sort((a, b) => b.forza - a.forza);
  // Un consiglio solo con almeno tre contenuti della stessa serie.
  const solide = serie.filter(s => s.quanti >= 3 && s.nome !== 'Altro');
  const punta = solide[0]?.forza >= 1.1 ? solide[0] : null;
  const meno = solide.length > 1 && solide.at(-1).forza <= .9 ? solide.at(-1) : null;
  const migliore = [...righe].sort((a, b) => b.forza - a.forza || (b.n[prima] || 0) - (a.n[prima] || 0))[0] || null;
  // Tre esempi per categoria, senza ripetizioni. Chi è uscito da meno di una
  // settimana non si boccia: i numeri stanno ancora salendo.
  const dalMigliore = [...righe].sort((a, b) => b.forza - a.forza || (b.n[prima] || 0) - (a.n[prima] || 0));
  const daPunta = punta ? dalMigliore.filter(r => serieDi(r.c) === punta.nome).slice(0, 3) : [];
  const bene = dalMigliore.filter(r => r.forza > 1 && (!punta || serieDi(r.c) !== punta.nome)).slice(0, 3);
  const limite = piuGiorni(oggiIso, -7);
  const male = [...dalMigliore].reverse().filter(r => r.forza < .8 && r.c.data && r.c.data <= limite && !daPunta.includes(r)).slice(0, 3);
  return { righe, colonne, mediane, serie, punta, meno, migliore, esempi: { punta: daPunta, bene, male } };
}

// ── Campagne pubblicitarie: indici e consigli ──────────────────────────────
// I consigli sono regole di massima sui numeri letti, non promesse di risultato.
export const OBIETTIVI = {
  OUTCOME_LEADS: 'Contatti', OUTCOME_TRAFFIC: 'Traffico', OUTCOME_SALES: 'Vendite',
  OUTCOME_AWARENESS: 'Notorietà', OUTCOME_ENGAGEMENT: 'Interazioni', OUTCOME_APP_PROMOTION: 'App',
  LINK_CLICKS: 'Traffico', LEAD_GENERATION: 'Contatti', POST_ENGAGEMENT: 'Interazioni',
  REACH: 'Copertura', BRAND_AWARENESS: 'Notorietà', VIDEO_VIEWS: 'Visualizzazioni video', MESSAGES: 'Messaggi',
};
export const indiciAds = n => ({
  ctr: n.impressioni ? n.clic * 100 / n.impressioni : NaN,
  cpc: n.clic ? n.spesa / n.clic : NaN,
  cpm: n.impressioni ? n.spesa * 1000 / n.impressioni : NaN,
  contatti: (n.contatti || 0) + (n.messaggi || 0),
  perContatto: (n.contatti || 0) + (n.messaggi || 0) ? n.spesa / ((n.contatti || 0) + (n.messaggi || 0)) : NaN,
});

// Il gruppo (posizione o fascia d'età) che pesa almeno il 15% della spesa e
// paga ogni clic almeno il doppio della media.
function caro(righe, cpcMedio, spesa) {
  return (righe || []).filter(r => r.spesa >= spesa * .15 && (r.clic ? r.spesa / r.clic : Infinity) >= cpcMedio * 2)
    .sort((a, b) => b.spesa - a.spesa)[0];
}

export function consigliCampagna(c) {
  const out = [];
  const t = c.totale, i = indiciAds(t);
  const dici = (titolo, perche) => out.push({ titolo, perche });
  const vuoleClic = ['Traffico', 'Contatti', 'Vendite'].includes(OBIETTIVI[c.obiettivo]);
  if (t.impressioni < 1000) {
    dici('Aspetta prima di cambiare', 'Con meno di 1.000 visualizzazioni i numeri non dicono ancora niente.');
    return out;
  }
  if (!vuoleClic) {
    dici('Per le richieste cambia obiettivo', `Questa campagna cerca ${(OBIETTIVI[c.obiettivo] || 'visualizzazioni').toLowerCase()}, non richieste. Per vendere l'estate usa «Contatti» o «Traffico».`);
  } else if (i.ctr < .8) {
    dici('Cambia immagine o inizio del video', `Clicca il ${num(i.ctr, 2)}% di chi la vede: sotto lo 0,8% di solito è la creatività che non ferma.`);
  }
  const freq = c.ultimi7?.frequenza >= 3 ? c.ultimi7.frequenza : t.frequenza >= 4 ? t.frequenza : 0;
  if (freq) dici('Le stesse persone la vedono troppo', `In media ${num(freq, 1)} volte a testa: allarga il pubblico o metti un video nuovo.`);
  const provate = (c.gruppi || []).flatMap(g => g.inserzioni || []).map(a => ({ nome: a.nome, ...a.totale })).filter(a => a.impressioni >= 1000 && a.clic >= 5).sort((a, b) => a.spesa / a.clic - b.spesa / b.clic);
  if (provate.length > 1) {
    const bene = provate[0], male = provate.at(-1);
    if (male.spesa / male.clic >= bene.spesa / bene.clic * 1.8) {
      dici(`Spegni «${male.nome}»`, `Ogni clic costa ${num(male.spesa / male.clic, 2)} € contro ${num(bene.spesa / bene.clic, 2)} € di «${bene.nome}».`);
    }
  }
  if (vuoleClic && i.cpc > 0) {
    const pos = caro(c.posizioni, i.cpc, t.spesa);
    if (pos) dici(`Riduci la posizione «${pos.nome}»`, `Prende ${num(pos.spesa, 0)} € e ogni clic costa almeno il doppio della media (${num(i.cpc, 2)} €).`);
    const eta = caro(c.eta, i.cpc, t.spesa);
    if (eta) dici(`Rivedi la fascia ${eta.nome} anni`, `Prende ${num(eta.spesa, 0)} € e ogni clic costa almeno il doppio della media.`);
  }
  if (OBIETTIVI[c.obiettivo] === 'Contatti' && !i.contatti && t.clic >= 50) {
    dici('Controlla il modulo', `${num(t.clic)} clic e nessun contatto: prova il modulo o la pagina dal telefono.`);
  }
  return out;
}

// Cosa conta come "risultato", secondo l'obiettivo della campagna.
// Il nome dell'evento che Meta conta nella colonna "Risultati".
export function nomeEsito(tipo) {
  const t = String(tipo || '');
  if (t.includes('fb_pixel_lead')) return 'contatti dal sito';
  if (t.includes('lead_grouped')) return 'contatti dai moduli';
  if (t.includes('messaging')) return 'conversazioni';
  if (t.includes('link_click')) return 'clic sul link';
  if (t.includes('landing_page_view')) return 'visite alla pagina';
  if (t.includes('reach')) return 'persone raggiunte';
  if (/(^|[.:])lead$/.test(t)) return 'contatti';
  return t.split(/[.:]/).pop().replace(/_/g, ' ');
}

export function risultatoDi(n, obiettivo) {
  if (n.esito) {   // il numero di Gestione inserzioni, tale e quale
    const nome = nomeEsito(n.esito.tipo), perMille = nome === 'persone raggiunte';
    return { nome, quanti: n.esito.quanti, costo: n.esito.quanti ? n.spesa * (perMille ? 1000 : 1) / n.esito.quanti : NaN, perMille };
  }
  const o = OBIETTIVI[obiettivo];
  const [nome, quanti] = o === 'Contatti' || o === 'Vendite' ? ['contatti', (n.contatti || 0) + (n.messaggi || 0)]
    : o === 'Messaggi' ? ['conversazioni', n.messaggi]
    : o === 'Notorietà' || o === 'Copertura' ? ['persone raggiunte', n.copertura]
    : o === 'Interazioni' ? ['interazioni', n.interazioni]
    : ['clic sul link', n.clic];
  const perMille = nome === 'persone raggiunte';
  return { nome, quanti: quanti || 0, costo: quanti ? n.spesa * (perMille ? 1000 : 1) / quanti : NaN, perMille };
}

// Come rende un'inserzione rispetto alla sua campagna, sul costo di un risultato
// (o di un clic, se i risultati sono troppo pochi per confrontarli).
export function votoInserzione(n, campagna, obiettivo) {
  if (!n.impressioni || n.impressioni < 1000) return { voto: 'pochi', testo: 'Pochi dati' };
  let a = risultatoDi(n, obiettivo), b = risultatoDi(campagna, obiettivo);
  if (!(a.quanti >= 3 && b.quanti >= 6)) {
    a = { costo: n.clic ? n.spesa / n.clic : Infinity };
    b = { costo: campagna.clic ? campagna.spesa / campagna.clic : NaN };
  }
  if (!(b.costo > 0)) return { voto: 'pochi', testo: 'Pochi dati' };
  const r = a.costo / b.costo;
  return r <= .8 ? { voto: 'bene', testo: 'Rende bene' } : r >= 1.3 ? { voto: 'male', testo: 'Costa troppo' } : { voto: 'media', testo: 'Nella media' };
}

// Un link scritto o incollato nei riferimenti, anche senza "https://". "" se non è un indirizzo.
export function linkDa(testo) {
  const t = String(testo || '').trim();
  const u = urlSicuro(t) || (/^[\w-]+(\.[\w-]+)+([/?#]\S*)?$/.test(t) ? 'https://' + t : '');
  return /\s/.test(u) ? '' : u;
}
export const nomeLink = u => String(u).replace(/^https?:\/\/(www\.)?/i, '').replace(/\/?(\?.*)?$/, '');
