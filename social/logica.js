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

export const PILASTRI = ['Alloggi', 'Momenti in famiglia', 'Persone del Garden River', 'Territorio', 'Prenotazioni e offerte'];
export const FATTIBILITA = ['Ora · staff nel villaggio vuoto', "Ora · archivio dell'estate", 'Ora · sul territorio', "All'apertura", 'In piena estate'];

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

// Scene in cui c'è già scritto qualcosa.
export const scritte = c => (c.scene || []).filter(s => (s.vede || s.dice || s.scritta || '').trim());

// Fase successiva, nome del tasto e cosa conviene avere. Niente è bloccante:
// si può andare avanti lo stesso, dopo conferma.
export function passaggio(c) {
  const testo = piattaformeDi(c).every(p => testoPer(c, p).trim()) || tipoDi(c) === 'storia';
  const dopo = (prossimo, azione, voci = []) => ({ prossimo, azione, mancano: voci.filter(([ok]) => !ok).map(([, t]) => t) });
  switch (c.stato) {
    case 'idea': return dopo('da_girare', 'Script pronto, si gira', [[scritte(c).length, 'almeno una scena scritta']]);
    case 'da_girare': return dopo('pronto', 'Video montato', [[(c.scene || []).every(s => s.fatto), 'alcune scene da girare']]);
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
