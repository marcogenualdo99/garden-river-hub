// L'HTML delle analisi (quando pubblicare, ingredienti, ricetta, diagnosi).
// I comandi stanno in social.js.
import * as L from './logica.js?v=33';
import * as A from './analisi.js?v=33';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const volte = n => L.num(n, 1) + '×';
const COSA = { instagram: 'Salvataggi e condivisioni', tiktok: 'Mi piace e condivisioni', facebook: 'Reazioni e condivisioni' };
const PRIMA = { instagram: 'Visualizzazioni', tiktok: 'Visualizzazioni', facebook: 'Reazioni' };

// Una riga per gruppo: due barre (visualizzazioni e gradimento), 1× = il solito.
function barre(gruppi, canale, vincente) {
  const max = Math.max(1.2, ...gruppi.filter(g => g.solido).flatMap(g => [g.volte, g.forza]));
  const barra = (v, classe, nome) => `<span class="sc-doppia-riga" title="${nome}: ${volte(v)}">
    <span class="sc-barretta"><i class="${classe}" style="width:${Math.min(100, Math.round(v / max * 100))}%"></i><u style="left:${Math.round(100 / max)}%"></u></span>
    <b>${volte(v)}</b></span>`;
  return `<div class="sc-legenda"><span><i></i>${PRIMA[canale]}</span><span><i class="due"></i>${COSA[canale]}</span></div>`
    + gruppi.map(g => `<div class="sc-gruppo-riga ${vincente?.nome === g.nome ? 'primo' : ''}">
      <span>${esc(g.nome)}<small>${g.quanti} video</small></span>
      ${g.solido ? `<div>${barra(g.volte, '', PRIMA[canale])}${barra(g.forza, 'due', COSA[canale])}</div>`
        : `<div class="sc-pochi">${g.quanti ? `Pochi per giudicare: ne servono ${A.MINIMO}` : 'Mai provato'}</div>`}
    </div>`).join('');
}

export function vistaQuando(contenuti, canale, profilo, oggiIso) {
  const q = A.quando(contenuti, canale, oggiIso);
  if (!q.totale) return '<div class="sc-vuoto">Non ci sono ancora video usciti da almeno una settimana con i numeri.</div>';
  const detto = [];
  if (q.giorno) detto.push(`Il giorno che rende di più è <strong>${esc(q.giorno.nome)}</strong> (${volte(q.giorno.voto)} il tuo solito, su ${q.giorno.quanti} video).`);
  if (q.fascia) detto.push(`La fascia che rende di più è <strong>${esc(q.fascia.nome.toLowerCase())}</strong> (${volte(q.fascia.voto)}, su ${q.fascia.quanti} video).`);
  const limiti = [];
  if (q.sbilanciato) limiti.push(`${q.sbilanciato.quanti} video su ${q.totale} sono usciti di ${q.sbilanciato.giorno.toLowerCase()}`);
  if (q.fasciaSbilanciata) limiti.push(`${q.fasciaSbilanciata.quanti} su ${q.totale} nella fascia «${q.fasciaSbilanciata.fascia.toLowerCase()}»`);
  const manca = !q.giorno || !q.fascia;

  const online = canale === 'instagram' ? profilo?.online : null;
  const picco = A.orePiene(online);
  const max = picco.length ? Math.max(...online) : 0;

  const celle = A.GIORNI.map(g => `<tr><th>${g.slice(0, 3)}</th>${A.FASCE.map(f => {
    const x = q.incroci.get(`${g}|${f.nome}`);
    if (!x) return '<td class="vuota">–</td>';
    const tono = !x.solido ? 'poco' : x.voto >= 1.15 ? 'su' : x.voto <= .85 ? 'giu' : 'medio';
    return `<td class="${tono}"><b>${x.solido ? volte(x.voto) : x.quanti}</b><small>${x.solido ? x.quanti + ' video' : 'video'}</small></td>`;
  }).join('')}</tr>`).join('');

  return `<section class="sc-card sc-analisi-blocco">
      <h3>Quando conviene pubblicare</h3>
      ${detto.map(t => `<p class="sc-verdetto">${t}</p>`).join('')}
      ${manca ? `<p class="sc-verdetto">${!q.giorno && !q.fascia ? 'Non si può ancora dire quale giorno o ora siano migliori' : !q.giorno ? 'Sul giorno non si può ancora dire' : "Sull'ora non si può ancora dire"}${limiti.length ? ': ' + limiti.join(', ') : ''}.</p>
        <p class="sc-nota">Per scoprirlo, pubblica qualche video di <strong>${esc(q.prova.giorno.toLowerCase())}</strong> o nella fascia <strong>${esc(q.prova.fascia.toLowerCase())}</strong>: ne bastano ${A.MINIMO} per cominciare a confrontare.</p>` : ''}
    </section>
    ${picco.length ? `<section class="sc-card sc-analisi-blocco">
      <h3>Quando sono connessi i tuoi follower</h3>
      <div class="sc-ore" role="img" aria-label="Follower connessi ora per ora">${online.map((v, h) => `<i class="${picco.includes(h) ? 'picco' : ''}" style="height:${Math.max(3, Math.round(v / max * 100))}%" title="Ore ${h}: ${L.num(v)} follower"></i>`).join('')}</div>
      <div class="sc-asse"><span>0</span><span>6</span><span>12</span><span>18</span><span>23</span></div>
      <p class="sc-nota">Le ore più piene: ${picco.join(', ')} (ora italiana, media degli ultimi giorni, dato di Instagram).</p>
    </section>` : ''}
    <section class="sc-card sc-analisi-blocco"><h3>Per giorno della settimana</h3>${barre(q.giorni, canale, q.giorno)}</section>
    <section class="sc-card sc-analisi-blocco"><h3>Per fascia oraria</h3>${barre(q.fasce.map(g => ({ ...g, nome: g.nome })), canale, q.fascia)}</section>
    <section class="sc-card sc-analisi-blocco">
      <h3>Giorno e ora insieme</h3>
      <div class="sc-scorri-x"><table class="sc-griglia-ore"><tr><th></th>${A.FASCE.map(f => `<th>${f.nome}<small>${f.ore}</small></th>`).join('')}</tr>${celle}</table></div>
      <p class="sc-nota">Con almeno ${A.MINIMO} video la casella mostra quante volte il solito (verde sopra, arancio sotto); con meno, solo quanti sono. Contano i video usciti da almeno una settimana.</p>
    </section>`;
}

export const sceltaIngrediente = (i, valore, attributi) => `<label class="sc-campo"><span>${i.nome}</span><select ${attributi} data-ingrediente="${i.id}">
  <option value="">–</option>${i.voci.map(v => `<option ${v === valore ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>`;

export function vistaIngredienti(contenuti, canale, copertine, oggiIso, quanti) {
  const blocchi = A.confronto(contenuti, canale, oggiIso);
  const mancanti = A.daEtichettare(contenuti);
  const lista = mancanti.slice(0, quanti);
  return `<section class="sc-card sc-analisi-blocco">
      <h3>Cosa hanno dentro i video che funzionano</h3>
      <p class="sc-nota">1× (la tacca) = il tuo solito. «Chi si vede» e «Durata» sono in parte dedotti dal testo; «Come inizia» va detto a mano, qui sotto.</p>
    </section>
    ${blocchi.map(i => `<section class="sc-card sc-analisi-blocco">
      <h3>${i.nome}</h3>
      ${i.vincente ? `<p class="sc-verdetto">Rende di più <strong>${esc(i.vincente.nome)}</strong> (${volte(i.vincente.voto)} il tuo solito).</p>` : ''}
      ${i.gruppi.length ? barre(i.gruppi, canale, i.vincente) : '<p class="sc-nota">Nessun video segnato.</p>'}
      <p class="sc-nota">${i.segnati} video su ${i.totale} segnati.</p>
    </section>`).join('')}
    ${mancanti.length ? `<section class="sc-card sc-analisi-blocco">
      <h3>Da segnare (${mancanti.length})</h3>
      <p class="sc-nota">Bastano pochi secondi a video: si salva da solo, e il confronto qui sopra si aggiorna.</p>
      ${lista.map(c => {
        const ing = A.ingredientiDi(c);
        const link = L.urlSicuro(c.permalink);
        return `<div class="sc-etichetta-riga">
          <div class="sc-risultato-titolo">${copertine.has(c.id) ? `<img src="${esc(copertine.get(c.id))}" alt="">` : '<i></i>'}<span><strong>${esc(c.titolo || 'Senza titolo')}</strong>
            <small>${c.data ? esc(L.dataBreve(c.data)) : ''}${link ? ` · <a class="sc-link" href="${esc(link)}" target="_blank" rel="noopener">Guarda</a>` : ''}</small></span></div>
          <div class="sc-form">${A.INGREDIENTI.map(i => sceltaIngrediente(i, ing[i.id], `data-id="${esc(c.id)}" id="ing-${i.id}-${esc(c.id)}"`)).join('')}</div>
        </div>`;
      }).join('')}
      ${mancanti.length > lista.length ? '<button class="sc-btn bordo sc-mostra" data-act="altri-da-segnare">Mostra altri</button>' : ''}
    </section>` : ''}`;
}

export function cartaRicetta(r, copertine, aperta) {
  if (!r) return '';
  return `<details class="sc-card sc-ricetta" data-ricetta ${aperta ? 'open' : ''}>
    <summary><h3>La ricetta del prossimo contenuto</h3><small>${esc(r.voci.map(v => v.valore).join(' · '))}</small></summary>
    <dl>${r.voci.map(v => `<div class="${v.prova ? 'prova' : ''}"><dt>${v.nome}</dt><dd><strong>${esc(v.valore)}</strong><small>${esc(v.perche)}</small></dd></div>`).join('')}</dl>
    ${r.esempi.length ? `<p class="sc-nota">Tuoi video da cui prendere spunto:</p>
      <div class="sc-ricetta-esempi">${r.esempi.map(c => `<button class="sc-risultato-titolo" data-act="apri" data-id="${esc(c.id)}">${copertine.has(c.id) ? `<img src="${esc(copertine.get(c.id))}" alt="">` : '<i></i>'}<span><strong>${esc(c.titolo || 'Senza titolo')}</strong><small>${c.data ? esc(L.dataBreve(c.data)) : ''}</small></span></button>`).join('')}</div>` : ''}
    ${r.mancaApertura ? '<p class="sc-nota">Per sapere anche come iniziare il video, segna i tuoi video in Risultati → Ingredienti.</p>' : ''}
    <div class="sc-azioni"><button class="sc-btn" data-act="crea-da-ricetta">Crea il contenuto</button></div>
  </details>`;
}

export function bloccoDiagnosi(d) {
  if (!d) return '';
  return `<section class="sc-diagnosi">
    <h3>Perché è andato così</h3>
    <ul>${d.righe.map(r => `<li class="${r.tono}">${esc(r.testo)}</li>`).join('')}</ul>
    ${d.presto ? '<p class="sc-nota">È uscito da meno di una settimana: i numeri stanno ancora salendo.</p>' : ''}
    ${d.conTenuta ? '' : '<p class="sc-nota">Per questo video non c\'è il tempo di visione.</p>'}
  </section>`;
}

// ── Pubblico, storie e altri profili (solo Instagram) ───────────────────────
const GENERI = { F: 'Donne', M: 'Uomini', U: 'Non indicato' };

function quote(titolo, righe, nome = n => n, ordina) {
  if (!righe?.length) return '';
  const tot = righe.reduce((s, r) => s + r.v, 0);
  const max = Math.max(...righe.map(r => r.v));
  const lista = ordina ? [...righe].sort((a, b) => a.n.localeCompare(b.n)) : righe;
  return `<div><h4>${titolo}</h4>${lista.map(r => `<div class="sc-quota"><span>${esc(nome(r.n))}</span>
    <span class="sc-barretta"><i style="width:${Math.round(r.v / max * 100)}%"></i></span><b>${L.num(r.v * 100 / tot)}%</b></div>`).join('')}</div>`;
}

export function vistaPubblico({ pubblico, storie, confronto, lista }) {
  const nomi = lista?.nomi || [];
  const voci = Object.values(storie?.lista || {}).sort((a, b) => (b.data + b.ora).localeCompare(a.data + a.ora));
  const letti = new Map((confronto?.profili || []).map(p => [p.nome.toLowerCase(), p]));
  const riga = (p, mio) => `<tr class="${mio ? 'mio' : ''}"><th>@${esc(p.nome)}</th><td>${L.num(p.follower)}</td><td>${L.num(p.aSettimana, 1)}</td><td>${L.num(p.interazioni)}</td><td>${L.num(p.ogni100, 2)}</td></tr>`;
  const attesa = nomi.filter(n => !letti.has(n.toLowerCase()));

  return `<section class="sc-card sc-analisi-blocco"><h3>Chi ti segue</h3>
      ${pubblico ? `<div class="sc-quote">${quote('Età', pubblico.eta, n => n, true)}${quote('Genere', pubblico.genere, n => GENERI[n] || n)}${quote('Città', pubblico.citta)}</div>
        <p class="sc-nota">Percentuali sui follower per cui Instagram ha il dato${pubblico.citta ? '; per le città, sulle prime dieci' : ''}.</p>`
        : '<p class="sc-nota">Arriva al prossimo aggiornamento, se Instagram lo concede (servono almeno 100 follower).</p>'}
    </section>
    <section class="sc-card sc-analisi-blocco"><h3>Le tue storie</h3>
      ${voci.length ? `<div class="sc-scorri-x"><table class="sc-tabellina"><tr><th>Storia</th><th>Persone raggiunte</th><th>Visualizzazioni</th><th>Risposte</th><th>Condivisioni</th></tr>
        ${voci.slice(0, 20).map(v => `<tr><th><span class="sc-storia">${v.img ? `<img src="${esc(v.img)}" alt="">` : '<i></i>'}${esc(L.dataBreve(v.data))}, ${esc(v.ora)}</span></th><td>${L.num(v.reach)}</td><td>${L.num(v.views)}</td><td>${L.num(v.replies)}</td><td>${L.num(v.shares)}</td></tr>`).join('')}</table></div>
        <p class="sc-nota">Lette ogni 3 ore finché sono online: l'ultimo numero può essere di qualche ora prima della scadenza.</p>`
        : '<p class="sc-nota">Qui restano i numeri delle storie pubblicate da ora in poi (Instagram li mostra solo per 24 ore).</p>'}
    </section>
    <section class="sc-card sc-analisi-blocco"><h3>Confronto con altri profili</h3>
      <form class="sc-aggiungi" id="aggiungi-profilo"><input class="sc-filtro" id="nome-profilo" placeholder="Nome Instagram, es. villaggiomare" aria-label="Nome del profilo da confrontare" autocomplete="off" autocapitalize="none"><button class="sc-btn" type="submit">Aggiungi</button></form>
      <div class="sc-profili">${nomi.map(n => `<span>@${esc(n)}<button data-act="togli-profilo" data-v="${esc(n)}" aria-label="Togli ${esc(n)}">×</button></span>`).join('')}</div>
      ${confronto?.profili?.length ? `<div class="sc-scorri-x"><table class="sc-tabellina"><tr><th>Profilo</th><th>Follower</th><th>Post a settimana</th><th>Mi piace e commenti, di solito</th><th>Ogni 100 follower</th></tr>
        ${confronto.mio ? riga(confronto.mio, true) : ''}${confronto.profili.filter(p => nomi.some(n => n.toLowerCase() === p.nome.toLowerCase())).map(p => riga(p)).join('')}</table></div>
        ${confronto.profili.filter(p => p.migliori?.length && nomi.some(n => n.toLowerCase() === p.nome.toLowerCase())).map(p => `<details class="sc-migliori"><summary>I post migliori di @${esc(p.nome)}</summary>${p.migliori.map(x => `<p>${L.urlSicuro(x.link) ? `<a class="sc-link" href="${esc(x.link)}" target="_blank" rel="noopener">${esc(x.testo)}</a>` : esc(x.testo)}<small>${L.num(x.interazioni)} mi piace e commenti${x.data ? ' · ' + esc(L.dataBreve(x.data)) : ''}</small></p>`).join('')}</details>`).join('')}` : ''}
      ${attesa.length ? `<p class="sc-nota">In attesa del prossimo aggiornamento: ${attesa.map(n => '@' + esc(n)).join(', ')}. ${confronto?.mancanti?.length ? 'Non letti l\'ultima volta (profilo personale o nome sbagliato): ' + confronto.mancanti.map(n => '@' + esc(n)).join(', ') + '.' : ''}</p>` : ''}
      <p class="sc-nota">Solo profili aziendali o creator, e solo ciò che è pubblico. Fino a 8, aggiornati una volta al giorno.</p>
    </section>`;
}
