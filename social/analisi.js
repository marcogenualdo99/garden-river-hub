// Analisi dei contenuti usciti: quando pubblicare, cosa c'è dentro i video che
// funzionano, diagnosi di un singolo video e ricetta del prossimo.
// Funzioni pure: nessun accesso a DOM o Firestore.
import * as L from './logica.js?v=33';

export const MINIMO = 3;          // sotto, un gruppo non si giudica
const GIORNI_ASSESTAMENTO = 7;    // prima i numeri stanno ancora salendo

export const INGREDIENTI = [
  { id: 'apertura', nome: 'Come inizia', voci: ['Domanda', 'Persona che parla in camera', "Scena d'impatto", 'Scritta in primo piano', 'Panorama o luogo', 'Dietro le quinte'] },
  { id: 'chi', nome: 'Chi si vede', voci: ['Staff', 'Ospiti', 'Bambini e famiglie', 'Animali', 'Nessuno, solo luoghi'] },
  { id: 'durata', nome: 'Durata', voci: ['Fino a 15 secondi', '16–30 secondi', '31–60 secondi', 'Oltre 60 secondi'] },
];

export function fasciaDurata(secondi) {
  if (!(secondi > 0)) return '';
  const voci = INGREDIENTI[2].voci;
  return voci[secondi <= 15 ? 0 : secondi <= 30 ? 1 : secondi <= 60 ? 2 : 3];
}

// Ciò che si può dedurre dal testo. "Come inizia" no: dalla didascalia non si
// capisce cosa si vede, e un'ipotesi sbagliata falserebbe il confronto.
export function indovina(c) {
  const t = `${c.titolo || ''} ${c.didascalia || ''}`.toLowerCase();
  const chi = /\bstaff\b|\bteam\b|animator|animazione|cuoc|reception|bagnin/.test(t) ? 'Staff'
    : /bambin|famigli|piccol|mini ?club/.test(t) ? 'Bambini e famiglie'
    : /\bcane\b|\bcani\b|\bdog\b|a 4 zampe/.test(t) ? 'Animali' : '';
  const secondi = Number((String(c.durata || '').match(/(\d+)\s*(?:s\b|sec|")/) || [])[1]);
  const durata = fasciaDurata(secondi);
  return { ...(chi ? { chi } : {}), ...(durata ? { durata } : {}) };
}

export const ingredientiDi = c => {
  const out = { ...indovina(c) };
  Object.entries(c.ingredienti || {}).forEach(([k, v]) => { out[k] = v; });   // "" = tolto a mano
  return out;
};

// ── Base comune: i video usciti da almeno una settimana, con i loro numeri ──
export function base(contenuti, canale, oggiIso) {
  const limite = L.piuGiorni(oggiIso, -GIORNI_ASSESTAMENTO);
  const r = L.riepilogo(contenuti, canale, 'tutto', oggiIso);
  const prima = L.CANALI_RIS[canale].colonne[0][0];
  return {
    righe: r.righe.filter(x => x.c.tipo !== 'storia' && x.c.data && x.c.data <= limite),
    solito: r.mediane[prima], prima, serie: r.serie,
  };
}

// Per ogni gruppo: quante volte il solito in visualizzazioni (o reazioni) e in
// salvataggi/condivisioni. Il voto è la media delle due.
export function raggruppa(b, chiave) {
  const gruppi = new Map();
  b.righe.forEach(r => {
    const k = chiave(r.c);
    if (k === undefined || k === null || k === '') return;
    gruppi.set(k, [...(gruppi.get(k) || []), r]);
  });
  return [...gruppi].map(([nome, g]) => {
    const volte = b.solito > 0 ? (L.mediana(g.map(r => r.n[b.prima])) || 0) / b.solito : 0;
    const forza = L.mediana(g.map(r => r.forza)) || 0;
    return { nome, quanti: g.length, volte, forza, voto: (volte + forza) / 2, solido: g.length >= MINIMO };
  });
}

// Il migliore si dichiara solo con almeno due gruppi confrontabili e se stacca.
export function vincente(gruppi) {
  const solidi = gruppi.filter(g => g.solido).sort((a, b) => b.voto - a.voto);
  return solidi.length > 1 && solidi[0].voto >= solidi[1].voto * 1.1 ? solidi[0] : null;
}

// ── Giorno e orario ────────────────────────────────────────────────────────
export const GIORNI = ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica'];
export const FASCE = [
  { nome: 'Mattina', ore: 'prima delle 12', fino: 12, proposta: '10:00' },
  { nome: 'Pranzo', ore: '12–15', fino: 15, proposta: '12:30' },
  { nome: 'Pomeriggio', ore: '15–18', fino: 18, proposta: '16:30' },
  { nome: 'Sera', ore: 'dalle 18', fino: 24, proposta: '19:00' },
];
export const giornoDi = c => c.data ? GIORNI[(L.daIso(c.data).getDay() + 6) % 7] : '';
export const fasciaDi = c => /^\d{1,2}:\d{2}/.test(c.ora || '') ? FASCE.find(f => parseInt(c.ora, 10) < f.fino)?.nome || '' : '';

export function quando(contenuti, canale, oggiIso) {
  const b = base(contenuti, canale, oggiIso);
  const ordina = (gruppi, nomi) => nomi.map(n => gruppi.find(g => g.nome === n) || { nome: n, quanti: 0, volte: 0, forza: 0, voto: 0, solido: false });
  const giorni = ordina(raggruppa(b, giornoDi), GIORNI);
  const fasce = ordina(raggruppa(b, fasciaDi), FASCE.map(f => f.nome));
  const incroci = new Map(raggruppa(b, c => fasciaDi(c) && `${giornoDi(c)}|${fasciaDi(c)}`).map(g => [g.nome, g]));
  const totale = b.righe.length;
  const pieno = [...giorni].sort((x, y) => y.quanti - x.quanti)[0];
  const pienaFascia = [...fasce].sort((x, y) => y.quanti - x.quanti)[0];
  // Da provare: dove c'è meno esperienza.
  const meno = lista => [...lista].sort((x, y) => x.quanti - y.quanti)[0];
  return {
    totale, giorni, fasce, incroci,
    giorno: vincente(giorni), fascia: vincente(fasce),
    sbilanciato: totale >= 8 && pieno.quanti / totale >= .5 ? { giorno: pieno.nome, quanti: pieno.quanti } : null,
    fasciaSbilanciata: totale >= 8 && pienaFascia.quanti / totale >= .7 ? { fascia: pienaFascia.nome, quanti: pienaFascia.quanti } : null,
    prova: { giorno: meno(giorni).nome, fascia: meno(fasce).nome },
  };
}

// Le tre ore in cui sono connessi più follower (dato di Meta, 24 valori).
export function orePiene(online) {
  if (!Array.isArray(online) || online.length !== 24 || !online.some(v => v > 0)) return [];
  return online.map((v, ora) => ({ ora, v })).sort((a, b) => b.v - a.v).slice(0, 3).map(x => x.ora).sort((a, b) => a - b);
}

// ── Ingredienti a confronto ────────────────────────────────────────────────
export function confronto(contenuti, canale, oggiIso) {
  const b = base(contenuti, canale, oggiIso);
  return INGREDIENTI.map(i => {
    const gruppi = raggruppa(b, c => ingredientiDi(c)[i.id]).sort((x, y) => y.solido - x.solido || y.voto - x.voto);
    return { ...i, gruppi, vincente: vincente(gruppi), segnati: gruppi.reduce((s, g) => s + g.quanti, 0), totale: b.righe.length };
  });
}

// Video usciti a cui manca almeno "come inizia", l'unico che va detto a mano.
export const daEtichettare = contenuti => contenuti
  .filter(c => c.stato === 'pubblicato' && c.tipo !== 'storia' && L.indici(c) && !(c.ingredienti || {}).apertura)
  .sort((a, b) => (b.data || '').localeCompare(a.data || ''));

// ── Diagnosi di un video (Instagram) ───────────────────────────────────────
export function diagnosi(c, contenuti, oggiIso) {
  const mio = L.indici(c);
  if (c.stato !== 'pubblicato' || !mio) return null;
  const altri = contenuti.filter(x => x.stato === 'pubblicato' && x.id !== c.id && x.tipo === c.tipo).map(L.indici).filter(Boolean);
  if (altri.length < 5) return null;
  const volte = k => {
    const m = L.mediana(altri.map(i => i[k]));
    return m > 0 && Number.isFinite(mio[k]) ? mio[k] / m : null;
  };
  const v = Object.fromEntries(['views', 'salvataggi', 'condivisioni', 'tenuta', 'salto', 'raggiunti'].map(k => [k, volte(k)]));
  const righe = [];
  const dici = (tono, testo) => righe.push({ tono, testo });
  const x = n => L.num(n, 1) + '×';

  // L'inizio: chi scorre via subito (se Meta lo dice) o quanto si guarda.
  if (v.salto !== null && v.salto >= 1.15) dici('giu', 'Più gente del solito scorre via nei primi secondi: cambia la prima inquadratura e la prima frase.');
  else if (v.tenuta !== null && v.tenuta <= .8) dici('giu', `Si guarda poco: ${L.num(mio.tenuta, 1)} secondi in media, meno del solito. Arriva prima al punto e taglia le pause.`);
  else if (v.tenuta !== null && v.tenuta >= 1.2) dici('su', `Trattiene: ${L.num(mio.tenuta, 1)} secondi guardati in media (${x(v.tenuta)} il solito). Riusa questo modo di raccontare.`);

  if (v.views !== null && v.views >= 1.3) dici('su', `Visto ${x(v.views)} il solito.`);
  else if (v.views !== null && v.views <= .7) dici('giu', 'Poco visto: l\'argomento o la copertina non hanno fermato abbastanza persone.');

  if (v.condivisioni !== null && v.condivisioni >= 1.5) dici('su', `Lo mandano agli altri (${x(v.condivisioni)} il solito): è un argomento da ripetere.`);
  else if (v.condivisioni !== null && v.condivisioni <= .5 && v.views !== null && v.views >= 1) dici('giu', 'Visto ma poco condiviso: chiudi con un motivo per mandarlo a qualcuno ("mandalo a chi porteresti qui").');

  if (v.salvataggi !== null && v.salvataggi >= 1.5) dici('su', `Lo salvano (${x(v.salvataggi)} il solito): serve come informazione, fanne altri così.`);

  if (!righe.length) dici('', 'In linea con il tuo solito: nessun segnale netto, né in bene né in male.');
  return { righe, presto: !!c.data && c.data > L.piuGiorni(oggiIso, -GIORNI_ASSESTAMENTO), conTenuta: Number.isFinite(mio.tenuta) };
}

// ── La ricetta del prossimo contenuto (Instagram) ──────────────────────────
// Ogni voce dice su cosa si regge; quello che i numeri non dicono ancora è
// segnato come prova, non come consiglio.
export function ricetta(contenuti, profilo, oggiIso) {
  const b = base(contenuti, 'instagram', oggiIso);
  if (b.righe.length < 8) return null;
  const voci = [];
  const volte = g => `${L.num(g.voto, 1)}× il tuo solito, su ${g.quanti} video`;
  const campi = { ingredienti: {} };

  const serie = b.serie.filter(s => s.quanti >= MINIMO && s.nome !== 'Altro')[0];
  if (serie && serie.forza >= 1.1) {
    voci.push({ nome: 'Argomento', valore: serie.nome, perche: `${L.num(serie.forza, 1)}× in salvataggi e condivisioni, su ${serie.quanti} video` });
    campi.pilastro = serie.nome;
  }
  confronto(contenuti, 'instagram', oggiIso).forEach(i => {
    if (!i.vincente) return;
    voci.push({ nome: i.nome, valore: i.vincente.nome, perche: volte(i.vincente) });
    campi.ingredienti[i.id] = i.vincente.nome;
  });

  const q = quando(contenuti, 'instagram', oggiIso);
  const giorno = q.giorno?.nome || q.prova.giorno;
  voci.push(q.giorno ? { nome: 'Giorno', valore: giorno, perche: volte(q.giorno) }
    : { nome: 'Giorno', valore: giorno, perche: 'da provare: è quello che hai usato meno', prova: true });
  const picco = orePiene(profilo?.online);
  const fascia = FASCE.find(f => f.nome === (q.fascia?.nome || q.prova.fascia));
  if (q.fascia) {
    voci.push({ nome: 'Ora', valore: `${fascia.nome} (${fascia.ore})`, perche: volte(q.fascia) });
    campi.ora = fascia.proposta;
  } else if (picco.length) {
    const ora = Math.max(0, picco[picco.length - 1] - 1);   // poco prima del picco serale
    campi.ora = `${String(ora).padStart(2, '0')}:30`;
    voci.push({ nome: 'Ora', valore: campi.ora, perche: `i follower sono più connessi alle ${picco.join(', ')}`, prova: true });
  } else {
    campi.ora = fascia.proposta;
    voci.push({ nome: 'Ora', valore: `${fascia.nome} (${fascia.ore})`, perche: 'da provare: è la fascia che hai usato meno', prova: true });
  }
  // Il prossimo giorno della settimana scelto, da domani.
  for (let n = 1; n <= 7 && !campi.data; n++) {
    const d = L.piuGiorni(oggiIso, n);
    if (giornoDi({ data: d }) === giorno) campi.data = d;
  }
  const esempi = b.righe.filter(r => !serie || L.serieDi(r.c) === serie.nome).sort((x, y) => y.forza - x.forza).slice(0, 3).map(r => r.c);
  return { voci, campi, esempi, mancaApertura: !campi.ingredienti.apertura };
}
