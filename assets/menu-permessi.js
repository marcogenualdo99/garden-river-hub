/* Menu per permessi: nasconde da sidebar, drawer e barra tablet i moduli che
   l'operatore collegato non può usare. È solo ordine visivo: il blocco vero
   resta nei singoli moduli ("Accesso negato") e nelle regole Firestore.
   Legge la stessa sessione che usano i moduli (gr_session + gr_permessi), quindi
   un permesso cambiato vale dal prossimo accesso dell'operatore. */
(function () {
  // Per modulo (= prima cartella dell'indirizzo): sezioni accese di default e
  // sezioni accese solo se abilitate a mano. Tenere allineato a MODULES in index.html.
  var MODULI = {
    'alloggi':      { on: ['alloggi'] },
    'ristorazione': { on: ['ordini', 'menu', 'famiglie'] },
    'spiaggia':     { on: ['spiaggia'] },
    'navetta':      { on: ['navetta'] },
    'area-ospite':  { off: ['gestione'] },
    'social':       { off: ['social'] },
    'link':         { off: ['gestione'] },
    'manutenzione': { on: ['tickets', 'gestione'] },
    'mense':        { on: ['presenze', 'report'], off: ['impostazioni'] },
    'calendario':   { on: ['calendario'] },
    'magazzino':    { on: ['giacenze', 'ordine', 'aggiungi', 'impostazioni', 'categorie', 'setup'] },
    'conti':        { on: ['ospiti', 'scadenze', 'chiusi', 'setup'] },
    'bici':         { on: ['bici'] },
    'shop':         { on: ['ordini', 'prodotti', 'categorie', 'impostazioni'] }
  };

  function leggi(chiave) {
    try { return JSON.parse(sessionStorage.getItem(chiave) || 'null'); } catch (e) { return null; }
  }

  function consentito(id, sessione, permessi) {
    var m = MODULI[id];
    // Senza sessione o senza permessi leggibili non si nasconde niente.
    if (!m || !sessione || !permessi || sessione.ruolo === 'admin') return true;
    var sez = (permessi.moduli && permessi.moduli[id] && permessi.moduli[id].sezioni) || {};
    return (m.on || []).some(function (s) { return sez[s] !== false; }) ||
           (m.off || []).some(function (s) { return sez[s] === true; });
  }

  function moduloDi(el) {
    var href = el.getAttribute('href');
    if (!href) {
      var c = /openModule\('([^']+)'\)/.exec(el.getAttribute('onclick') || '');
      if (!c) return null; // Esci, Home della Hub
      href = c[1];
    }
    try { return new URL(href, location.href).pathname.split('/')[1] || null; } catch (e) { return null; }
  }

  function applica() {
    var sessione = leggi('gr_session'), permessi = leggi('gr_permessi');
    document.querySelectorAll('.sidebar .nav-item, .drawer .nav-item, .rail .rail-item').forEach(function (el) {
      var id = moduloDi(el);
      el.style.display = !id || consentito(id, sessione, permessi) ? '' : 'none';
    });
    // Un gruppo rimasto senza voci sparisce con il suo titolo.
    document.querySelectorAll('.sidebar .nav-group, .drawer .nav-group').forEach(function (g) {
      var visibile = Array.prototype.some.call(g.querySelectorAll('.nav-item'), function (el) {
        return el.style.display !== 'none';
      });
      g.style.display = visibile ? '' : 'none';
    });
  }

  window.GRMenu = { applica: applica };
  applica();
  window.addEventListener('pageshow', applica);
})();
