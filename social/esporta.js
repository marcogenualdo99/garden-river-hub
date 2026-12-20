// Esportazione dei contenuti da mandare ad altre persone: testo (condividi o copia) o file PDF.
import * as L from './logica.js?v=65';
import { creaPdf } from './pdf.js?v=66';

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

const nomeFile = lista => (lista.length === 1 ? (lista[0].titolo || '').replace(/[^\p{L}\p{N} _-]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) : '') || 'Contenuti social';

const filePdf = async (lista, parti, copertine) => new File([await creaPdf(lista.map(c => ({
  titolo: c.titolo || 'Senza titolo', dettagli: dettagli(c), blocchi: blocchi(c, parti), copertina: copertine.get(c.id),
})))], nomeFile(lista) + '.pdf', { type: 'application/pdf' });

function scarica(file) {
  const url = URL.createObjectURL(file);
  const a = Object.assign(document.createElement('a'), { href: url, download: file.name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

// Il telefono (e Safari) possono allegare il file direttamente a WhatsApp o alla mail.
const allegabile = () => !!navigator.canShare?.({ files: [new File([''], 'a.pdf', { type: 'application/pdf' })] });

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
      ${allegabile() ? '<button type="button" class="sc-btn" data-fai="invia-pdf">Invia PDF</button>' : ''}
      <button type="button" class="sc-btn ${allegabile() ? 'bordo' : ''}" data-fai="pdf">Scarica PDF</button>
      ${navigator.share ? '<button type="button" class="sc-btn bordo" data-fai="invia">Invia testo</button>' : ''}
      <button type="button" class="sc-btn bordo" data-fai="copia">Copia testo</button>
      <button type="button" class="sc-link" data-fai="chiudi">Chiudi</button>
    </div>`;
  document.body.append(d);
  const caselle = [...d.querySelectorAll('[data-contenuto]')];
  const scelti = () => lista.length > 1 ? caselle.filter(x => x.checked).map(x => lista[x.dataset.contenuto]) : lista;
  const conta = () => {
    const n = scelti().length;
    if (caselle.length) d.querySelector('[data-quanti]').textContent = `${n} di ${lista.length} contenuti`;
    d.querySelectorAll('.sc-btn').forEach(b => { b.disabled = !n; });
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
    if (fai === 'pdf' || fai === 'invia-pdf') {
      let file;
      try { file = await filePdf(quali, parti, copertine); }
      catch (err) { console.error(err); chiudi(); return toast('Non riesco a creare il PDF', true); }
      chiudi();
      if (fai === 'invia-pdf') {
        try { return await navigator.share({ files: [file], title: file.name }); }
        catch (err) { if (err.name === 'AbortError') return; }   // se la condivisione non parte, si scarica
      }
      scarica(file);
      return toast('PDF scaricato');
    }
    const testo = testoEsporta(quali, parti);
    try {
      if (fai === 'invia') await navigator.share({ title: quali.length === 1 ? quali[0].titolo || 'Contenuto' : 'Contenuti social', text: testo });
      else await navigator.clipboard.writeText(testo);
      chiudi();
      if (fai === 'copia') toast('Testo copiato: incollalo dove vuoi');
    } catch (err) {
      if (err.name !== 'AbortError') { chiudi(); toast('Non riesco a ' + (fai === 'invia' ? 'inviare' : 'copiare') + ': usa Scarica PDF', true); }
    }
  });
  conta();
  d.showModal();
}
