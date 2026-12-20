// La scheda di un contenuto, in quattro passi: Idea, Script, Contenuto, Pubblica.
// Si vede un passo alla volta. Solo HTML: salvataggio e comandi stanno in social.js.
import * as L from './logica.js?v=65';
import * as A from './analisi.js?v=65';
import { sceltaIngrediente } from './analisi-viste.js?v=65';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const campo = (nome, etichetta, valore, extra = '', classe = '') => `<label class="sc-campo ${classe}"><span>${etichetta}</span><input data-campo="${nome}" value="${esc(valore)}" ${extra}></label>`;
const area = (nome, etichetta, valore, righe, aiuto = '') => `<label class="sc-campo intero"><span>${etichetta}</span><textarea data-campo="${nome}" rows="${righe}" placeholder="${esc(aiuto)}">${esc(valore)}</textarea></label>`;
const scelte = (nome, etichetta, valore, opzioni) => `<label class="sc-campo"><span>${etichetta}</span><select data-campo="${nome}">
  ${opzioni.map(([v, t]) => `<option value="${esc(v)}" ${v === valore ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
const conVuoto = (lista, valore) => [['', '–'], ...[...new Set([...lista, valore].filter(Boolean))].map(x => [x, x])];
const chiudibile = (id, titolo, aperte, html) => `<details class="sc-parte" data-parte="${id}" ${aperte.has(id) ? 'open' : ''}><summary><h3>${titolo}</h3></summary>${html}</details>`;

export const PASSI = ['Idea', 'Script', 'Contenuto', 'Pubblica'];
// Il passo su cui si apre la scheda.
export const passoDi = c => c.stato === 'idea' ? (L.scritte(c).length ? 1 : 0)
  : c.stato === 'da_girare' ? 1 : c.stato === 'pronto' ? 2 : 3;

export function fasi(b, passo) {
  const arrivato = b.stato === 'pubblicato' ? 4 : passoDi(b);
  return PASSI.map((nome, i) => `<button class="${i < arrivato ? 'fatta' : ''} ${i === passo ? 'ora' : ''}" data-act="passo" data-v="${i}" aria-pressed="${i === passo}"><i>${i < arrivato ? ICON('CHECK', 12) : i + 1}</i>${nome}</button>`).join('');
}

const avanti = (passo, testo) => `<div class="sc-azioni"><button class="sc-btn bordo" data-act="passo" data-v="${passo}">${testo}</button></div>`;

// Video e post di altri a cui ispirarsi.
const riferimenti = (b, scritto) => `<div class="sc-riferimenti"><h3>Link di riferimento</h3>
  ${(b.riferimenti || []).map((u, i) => `<div class="sc-riferimento"><a class="sc-link" href="${esc(L.urlSicuro(u))}" target="_blank" rel="noopener">${esc(L.nomeLink(u))}</a>
    <button class="sc-link" data-act="togli-riferimento" data-i="${i}" aria-label="Togli il link">Togli</button></div>`).join('')}
  <div class="sc-riferimento-nuovo"><input data-rif="nuovo" type="url" inputmode="url" value="${esc(scritto)}" placeholder="Incolla il link di un reel, un TikTok, un video…" aria-label="Nuovo link di riferimento" autocomplete="off" autocapitalize="none">
    <button class="sc-btn bordo" data-act="aggiungi-riferimento">Aggiungi</button></div>
</div>`;

const quandoLeggibile = t => new Date(t).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
function cronologia(b, aperte) {
  const reg = [...(b.registro || [])].reverse();
  const ultima = b.aggiornato && b.aggiornatoDa ? `Ultima modifica: ${esc(b.aggiornatoDa)}, ${esc(quandoLeggibile(b.aggiornato))}` : '';
  if (!reg.length && !ultima && !b.creatoDa) return '';
  return chiudibile('cronologia', 'Cronologia' + (ultima ? ` <small>${ultima}</small>` : ''), aperte, `<ul class="sc-cronologia">
    ${reg.map(r => `<li><span>${esc(quandoLeggibile(r.quando))}</span><strong>${esc(r.chi)}</strong> ${esc(r.cosa)}</li>`).join('')}
    ${b.creatoDa && !reg.length ? `<li><strong>${esc(b.creatoDa)}</strong> ha creato questo contenuto</li>` : ''}</ul>`);
}

function idea(b, aperte, scritto) {
  const ispirazione = L.urlSicuro(b.ispirazione_url);
  return `<div class="sc-form">${area('nota', "L'idea", b.nota, 4, 'Di cosa parla, cosa ricordarsi')}
      ${scelte('pilastro', 'Categoria', L.categoriaDi(b), conVuoto(L.PILASTRI, L.categoriaDi(b)))}
      ${scelte('fattibilita', 'Quando si può girare', b.fattibilita, conVuoto(L.FATTIBILITA, b.fattibilita))}
    </div>
    ${riferimenti(b, scritto)}
    ${b.perche || ispirazione ? chiudibile('perche', 'Perché è stata proposta', aperte, `<p class="sc-testo">${esc(b.perche)}</p>
      ${ispirazione ? `<a class="sc-link" href="${esc(ispirazione)}" target="_blank" rel="noopener">Guarda il video di ${esc(b.ispirazione_account || 'ispirazione')}</a>` : ''}`) : ''}
    ${cronologia(b, aperte)}
    ${avanti(1, 'Scrivi lo script')}`;
}

function script(b) {
  const scene = b.scene || [];
  const casella = (s, i, k, etichetta, aiuto) => `<label class="sc-campo"><span>${etichetta}</span><textarea data-scena="${i}" data-k="${k}" rows="3" placeholder="${aiuto}">${esc(s[k])}</textarea></label>`;
  const girate = scene.filter(s => s.fatto).length;
  return `<p class="sc-nota">Una scena per ogni inquadratura. La scena 1 deve fermare chi scorre nei primi 3 secondi.${girate ? ` Girate ${girate} di ${scene.length}.` : ''}</p>
    ${scene.map((s, i) => `<div class="sc-scena-form">
      <div class="sc-scena-testa">
        <strong>Scena ${i + 1}</strong>${s.tempo ? `<small>${esc(s.tempo)}</small>` : ''}
        <span><button class="sc-link" data-act="gira" data-i="${i}" aria-pressed="${!!s.fatto}">${s.fatto ? 'Girata: annulla' : 'Segna girata'}</button>
        <button class="sc-link" data-act="togli-scena" data-i="${i}">Elimina scena</button></span>
      </div>
      <label class="sc-campo sc-tag-campo"><span>Tag (facoltativo)</span>
        <input data-scena="${i}" data-k="tag" list="sc-tag-elenco" value="${esc(s.tag)}" placeholder="Es. HOOK, CHIUSURA" autocomplete="off" autocapitalize="characters"></label>
      <div class="sc-tre">
        ${casella(s, i, 'vede', 'Cosa si vede', 'Es. la porta della casetta che si apre')}
        ${casella(s, i, 'dice', 'Cosa si dice', 'Le parole esatte. Vuoto se non parla nessuno')}
        ${casella(s, i, 'scritta', 'Scritta sullo schermo', 'Vuoto se non serve')}
      </div>
    </div>`).join('')}
    <datalist id="sc-tag-elenco">${L.TAG_SCENA.map(t => `<option value="${t}">`).join('')}</datalist>
    <div class="sc-azioni sc-sotto-scene">
      <button class="sc-btn bordo" data-act="aggiungi-scena">${scene.length ? 'Aggiungi scena' : 'Aggiungi la prima scena'}</button>
      ${L.scritte(b).length ? '<button class="sc-link" data-act="copia-copione">Copia lo script</button>' : ''}
    </div>
    ${avanti(2, 'Vai a video, copertina e testo')}`;
}

// Video, copertina, testo, e accanto come si vedranno.
function contenuto(b, copertina, aperte, admin, anteprima) {
  const online = L.urlSicuro(b.permalink);
  const altre = L.piattaformeDi(b).filter(p => p !== 'instagram');
  const video = L.tipoDi(b) !== 'post';
  return `<div class="sc-contenuto"><div>
    <div class="sc-form">
      ${scelte('tipo', 'Tipo di uscita', L.tipoDi(b), Object.entries(L.FORMATI))}
      <fieldset class="sc-campo intero sc-piattaforme"><span>Dove esce</span><div>
        ${Object.entries(L.PIATTAFORME).map(([id, P]) => `<label><input type="checkbox" data-piattaforma="${id}" ${L.piattaformeDi(b).includes(id) ? 'checked' : ''}> ${P.nome}</label>`).join('')}
      </div></fieldset>
      ${video ? `<div class="sc-campo intero"><span>Video montato</span>
        <div class="sc-copertina">
          ${admin ? `<label class="sc-btn bordo">${b.uscita?.video ? 'Cambia video' : 'Allega il video'}<input type="file" accept="video/mp4,video/quicktime" data-file="uscita" hidden></label>` : ''}
          <span class="sc-nota" id="sc-caricamento">${b.uscita?.video ? esc(b.uscita.nome) : admin ? 'MP4 o MOV, fino a 300 MB' : 'Il video lo allega un amministratore'}</span>
        </div></div>` : ''}
      <div class="sc-campo intero"><span>Copertina</span>
        <div class="sc-copertina">
          ${copertina ? `<img src="${esc(copertina)}" alt="Copertina">` : ''}
          <label class="sc-btn bordo">${copertina ? 'Cambia' : 'Carica'} immagine<input type="file" accept="image/*" data-file="copertina" hidden></label>
          ${copertina ? '<button class="sc-btn bordo" data-act="togli-copertina">Togli</button>' : ''}
          ${online ? `<a class="sc-link" href="${esc(online)}" target="_blank" rel="noopener">Vedi su Instagram</a>` : ''}
        </div>
      </div>
      ${area('didascalia', 'Testo (didascalia)', b.didascalia, 7, 'Il testo che accompagna il video')}
      ${L.PREF.firma ? '<div class="sc-campo intero"><button type="button" class="sc-link" data-act="aggiungi-firma">Aggiungi firma e hashtag</button></div>' : ''}
    </div>
    ${altre.length ? chiudibile('testi', 'Testo diverso per ' + altre.map(p => L.PIATTAFORME[p].nome).join(' e '), aperte, `<div class="sc-form">${altre.map(p => `<label class="sc-campo intero"><span>${L.PIATTAFORME[p].nome}</span>
      <textarea data-testo="${p}" rows="3" placeholder="Vuoto = usa la didascalia">${esc((b.testi || {})[p])}</textarea></label>`).join('')}</div>`) : ''}
    ${L.tipoDi(b) === 'storia' ? '' : chiudibile('ingredienti', "Cosa c'è nel video", aperte, `<div class="sc-form">${A.INGREDIENTI.map(i => sceltaIngrediente(i, A.ingredientiDi(b)[i.id], '')).join('')}</div>
      <p class="sc-nota">Serve a confrontare i video tra loro in Risultati → Ingredienti.</p>`)}
  </div>
  <div id="sc-ante">${anteprima}</div></div>
  ${avanti(3, 'Vai alla pubblicazione')}`;
}

const AUTOMATICHE = ['instagram', 'facebook'];

export const rigaManca = b => {
  const mancano = L.perProgrammare(b);
  return mancano.length ? `Per programmare manca: ${mancano.join(', ')}.` : '';
};

// Pubblicazione automatica (solo amministratori, solo video verticali).
function programma(b) {
  const prog = b.programmazione;
  const nomi = l => l.map(p => L.PIATTAFORME[p].nome).join(' e ');
  const quando = ms => new Date(ms).toLocaleString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  const esiti = Object.entries(prog?.esiti || {});
  const aperta = esiti.some(([, e]) => ['in_attesa', 'preparazione'].includes(e.stato));
  const errori = esiti.filter(([, e]) => e.stato === 'errore')
    .map(([p, e]) => `<p class="sc-errore">${L.PIATTAFORME[p].nome}: ${esc(e.errore)}</p>`).join('');
  const piattaforme = L.piattaformeDi(b).filter(p => AUTOMATICHE.includes(p));
  if (aperta) {
    const cambiata = L.quandoMs(b) !== prog.quando
      || esiti.some(([p]) => (prog.testi || {})[p] !== L.testoPer(b, p));
    return `<section class="sc-programma"><h3>Pubblicazione automatica</h3>
      <p><strong>Esce ${esc(quando(prog.quando))}</strong> su ${nomi(esiti.map(([p]) => p))}.</p>
      ${cambiata ? '<p class="sc-errore">Hai cambiato data, ora o didascalia dopo aver programmato: annulla e programma di nuovo.</p>' : ''}
      ${errori}<button class="sc-btn bordo" data-act="annulla-uscita">Annulla programmazione</button></section>`;
  }
  if (b.stato === 'pubblicato') return errori ? `<section class="sc-programma">${errori}</section>` : '';
  return `<section class="sc-programma"><h3>Pubblicazione automatica</h3>
    ${errori}
    <p class="sc-nota" id="sc-manca">${esc(rigaManca(b))}</p>
    ${L.piattaformeDi(b).includes('tiktok') ? '<p class="sc-nota">TikTok non è compreso: programmalo da TikTok Studio.</p>' : ''}
    <button class="sc-btn" data-act="programma-uscita">Programma${piattaforme.length ? ' su ' + nomi(piattaforme) : ''}</button>
  </section>`;
}

function pubblica(b, admin, diagnosi) {
  const m = b.metriche || {};
  return `${b.stato === 'pubblicato' ? `<h3>Com'è andata</h3><div class="sc-form">
      ${[['views', 'Visualizzazioni'], ['saves', 'Salvataggi'], ['shares', 'Condivisioni']].map(([k, n]) =>
        `<label class="sc-campo"><span>${n}</span><input type="number" min="0" data-metrica="${k}" value="${esc(m[k] ?? '')}"></label>`).join('')}
    </div>${diagnosi}` : ''}
    <div class="sc-form">
      ${campo('data', 'Giorno di uscita', b.data, 'type="date"')}
      ${campo('ora', 'Ora', b.ora, 'type="time"')}
    </div>
    <p class="sc-nota">Esce su ${L.piattaformeDi(b).map(p => L.PIATTAFORME[p].nome).join(', ')}. <button class="sc-link" data-act="passo" data-v="2">Rivedi video, testo e anteprima</button></p>
    ${admin ? programma(b) : ''}`;
}

export function corpo(b, copertina, aperte, passo, admin, { diagnosi = '', anteprima = '', link = '' } = {}) {
  return passo === 0 ? idea(b, aperte, link) : passo === 1 ? script(b)
    : passo === 2 ? contenuto(b, copertina, aperte, admin, anteprima) : pubblica(b, admin, diagnosi);
}

// Riga in basso: un tasto solo per andare avanti, e come tornare indietro.
export function avanzamento(b) {
  const { prossimo, azione } = L.passaggio(b);
  const prima = L.STATI[L.STATI.findIndex(s => s.id === b.stato) - 1];
  return `${prima ? `<button class="sc-link" data-act="indietro" data-v="${prima.id}">Torna a «${prima.nome}»</button>` : ''}
    ${prossimo ? `<button class="sc-btn bordo" data-act="avanza">${azione}</button>` : ''}`;
}
