// Esportazione dei contenuti da mandare ad altre persone: testo (condividi o copia) o PDF dalla stampa.
import * as L from './logica.js?v=65';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PARTI = [['script', 'Script'], ['testo', 'Testo del post'], ['info', 'Idea e note'], ['link', 'Link di riferimento']];

// I blocchi di un contenuto: [titolo del blocco, testo]. Registro e numeri restano nella Hub.
function blocchi(c, parti) {
  const out = [];
  if (parti.info && (c.nota || '').trim()) out.push(['Idea', c.nota.trim()]);
  if (parti.script) {
    // copioneTesto mette il titolo in cima: qui c'è già.
    const copione = L.copioneTesto({ ...c, titolo: '', scene: L.scritte(c) });
    if (copione) out.push(['Script', copione]);
  }
  if (parti.testo && L.tipoDi(c) !== 'storia') {
    const visti = new Set();
    L.piattaformeDi(c).forEach(p => {
      const t = L.testoPer(c, p).trim();
      if (t && !visti.has(t)) { visti.add(t); out.push([visti.size > 1 ? 'Testo per ' + L.PIATTAFORME[p].nome : 'Testo del post', t]); }
    });
  }
  if (parti.link) {
    const link = [...(c.riferimenti || []), c.ispirazione_url, c.permalink].map(u => L.urlSicuro(u)).filter(Boolean);
    if (link.length) out.push(['Link', [...new Set(link)].join('\n')]);
  }
  return out;
}

function dettagli(c) {
  return [
    L.categoriaDi(c) && 'Categoria: ' + L.categoriaDi(c),
    c.data && 'Uscita: ' + L.dataLunga(c.data) + (c.ora ? ', ' + c.ora : ''),
    L.FORMATI[L.tipoDi(c)] + ' · ' + L.piattaformeDi(c).map(p => L.PIATTAFORME[p].nome).join(', '),
  ].filter(Boolean);
}

export const testoEsporta = (lista, parti) => lista.map(c =>
  [(c.titolo || 'Senza titolo').toUpperCase(), ...dettagli(c), ...blocchi(c, parti).map(([t, x]) => `\n— ${t} —\n${x}`)].join('\n')
).join('\n\n==========\n\n');

function stampa(lista, parti, copertine) {
  let foglio = document.getElementById('sc-stampa');
  if (!foglio) document.body.append(foglio = Object.assign(document.createElement('div'), { id: 'sc-stampa' }));
  foglio.innerHTML = lista.map(c => `<article>
    ${copertine.has(c.id) ? `<img src="${esc(copertine.get(c.id))}" alt="">` : ''}
    <h1>${esc(c.titolo || 'Senza titolo')}</h1>
    <p class="dettagli">${dettagli(c).map(esc).join('<br>')}</p>
    ${blocchi(c, parti).map(([t, x]) => `<h2>${t}</h2><p>${esc(x)}</p>`).join('')}
  </article>`).join('');
  document.body.classList.add('sc-in-stampa');
  window.addEventListener('afterprint', () => document.body.classList.remove('sc-in-stampa'), { once: true });
  // L'immagine di copertina deve essere pronta prima di aprire la stampa.
  Promise.all([...foglio.querySelectorAll('img')].map(i => i.decode().catch(() => {}))).then(() => window.print());
}

export function apriEsporta({ lista, copertine, toast }) {
  if (!lista.length) return toast('Non c\'è niente da esportare', true);
  const d = document.createElement('dialog');
  d.className = 'sc-esporta';
  d.setAttribute('aria-label', 'Esporta');
  const casella = (attr, valore, testo) => `<label><input type="checkbox" ${attr}="${esc(valore)}" checked> <span>${esc(testo)}</span></label>`;
  d.innerHTML = `<h3>Invia o esporta</h3>
    ${lista.length > 1 ? `<div class="sc-esporta-testa"><strong data-quanti></strong><button type="button" class="sc-link" data-fai="tutti">Tutti / nessuno</button></div>
      <div class="sc-esporta-elenco">${lista.map((c, i) => casella('data-contenuto', i, c.titolo || 'Senza titolo')).join('')}</div>`
    : `<p><strong>${esc(lista[0].titolo || 'Senza titolo')}</strong></p>`}
    <div class="sc-esporta-parti">${PARTI.map(([k, t]) => casella('data-parte-esporta', k, t)).join('')}</div>
    <div class="sc-azioni">
      ${navigator.share ? '<button type="button" class="sc-btn" data-fai="invia">Invia</button>' : ''}
      <button type="button" class="sc-btn ${navigator.share ? 'bordo' : ''}" data-fai="copia">Copia testo</button>
      <button type="button" class="sc-btn bordo" data-fai="pdf">PDF / Stampa</button>
      <button type="button" class="sc-link" data-fai="chiudi">Chiudi</button>
    </div>`;
  document.body.append(d);
  const caselle = [...d.querySelectorAll('[data-contenuto]')];
  const scelti = () => lista.length > 1 ? caselle.filter(x => x.checked).map(x => lista[x.dataset.contenuto]) : lista;
  const conta = () => {
    const n = scelti().length;
    if (caselle.length) d.querySelector('[data-quanti]').textContent = `${n} di ${lista.length} contenuti`;
    d.querySelectorAll('[data-fai="invia"], [data-fai="copia"], [data-fai="pdf"]').forEach(b => { b.disabled = !n; });
  };
  const chiudi = () => { d.close(); d.remove(); };
  d.addEventListener('change', conta);
  d.addEventListener('cancel', e => { e.preventDefault(); chiudi(); });
  d.addEventListener('click', async e => {
    if (e.target === d) return chiudi();
    const fai = e.target.closest('[data-fai]')?.dataset.fai;
    if (!fai) return;
    if (fai === 'chiudi') return chiudi();
    if (fai === 'tutti') { const tutti = caselle.every(x => x.checked); caselle.forEach(x => { x.checked = !tutti; }); return conta(); }
    const quali = scelti();
    const parti = Object.fromEntries([...d.querySelectorAll('[data-parte-esporta]')].map(x => [x.dataset.parteEsporta, x.checked]));
    if (fai === 'pdf') { chiudi(); return stampa(quali, parti, copertine); }
    const testo = testoEsporta(quali, parti);
    try {
      if (fai === 'invia') await navigator.share({ title: quali.length === 1 ? quali[0].titolo || 'Contenuto' : 'Contenuti social', text: testo });
      else await navigator.clipboard.writeText(testo);
      chiudi();
      if (fai === 'copia') toast('Testo copiato: incollalo dove vuoi');
    } catch (err) {
      if (err.name !== 'AbortError') { chiudi(); toast('Non riesco a ' + (fai === 'invia' ? 'inviare' : 'copiare') + ': usa PDF / Stampa', true); }
    }
  });
  conta();
  d.showModal();
}
