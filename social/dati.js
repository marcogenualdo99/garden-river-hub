// Accesso ai dati della sezione Social. Due versioni con la stessa interfaccia:
//   - Firestore (produzione): collezioni social_contenuti e social_copertine
//   - memoria (prova in locale con ?demo=1): non scrive da nessuna parte
//
// avvia(onContenuti, onCopertine, onErrore) · salva(id, campi) · crea(dati, id?)
// elimina(id) · copertina(id, dataUrl) · importa(lista, immagini, profilo) → { contenuti, immagini }
// onCopertine riceve (Map id → immagine, profilo, storico, campagne, extra), letti dai
// documenti social_copertine/_profilo, _storico, _campagne; extra: _pubblico, _storie,
// _confronto e _confronto_lista (l'elenco scelto, l'unico che scrive la Hub).

export const DEMO = ['localhost', '127.0.0.1'].includes(location.hostname)
  && new URLSearchParams(location.search).has('demo');

export const nuovoId = () => 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// I file di un contenuto in Storage: social_video/<id>_<quando>.mp4 e <id>_anteprima_<quando>.…
export const fileDi = (id, nome) => nome.startsWith(id + '_') && /^(anteprima_)?\d+\.(mp4|mov|webm)$/.test(nome.slice(id.length + 1));

async function memoria() {
  const contenuti = new Map();
  const copertine = new Map();
  let profilo = null, storico = null, campagne = null, extra = {};
  let suC = () => {}, suI = () => {};
  const avvisa = () => suC([...contenuti].map(([id, d]) => ({ id, ...structuredClone(d) })));
  return {
    async avvia(onContenuti, onCopertine) {
      suC = onContenuti; suI = onCopertine;
      try {
        const r = await fetch('_import/social-import.json', { cache: 'no-store' });
        if (r.ok) {
          const json = await r.json();
          json.contenuti.forEach(({ id, ...d }) => contenuti.set(id, d));
          Object.entries(json.copertine || {}).forEach(([id, img]) => copertine.set(id, img));
          profilo = json.profilo || null;
          storico = json.storico || null;
        }
      } catch (e) { /* senza file la prova parte vuota */ }
      try {   // facoltativo: campagne inventate per provare la vista
        const r = await fetch('_import/campagne-demo.json', { cache: 'no-store' });
        if (r.ok) campagne = await r.json();
      } catch (e) { /* senza file la vista resta vuota */ }
      try {   // facoltativo: pubblico, storie e altri profili inventati
        const r = await fetch('_import/pubblico-demo.json', { cache: 'no-store' });
        if (r.ok) extra = await r.json();
      } catch (e) { /* senza file la vista resta vuota */ }
      avvisa(); suI(copertine, profilo, storico, campagne, extra);
    },
    async salva(id, campi) { contenuti.set(id, { ...contenuti.get(id), ...structuredClone(campi) }); avvisa(); },
    async crea(dati, id = nuovoId()) { contenuti.set(id, structuredClone(dati)); avvisa(); return id; },
    async pulisciVideo() {},
    async elimina(id) { contenuti.delete(id); copertine.delete(id); avvisa(); },
    async copertina(id, img) { img ? copertine.set(id, img) : copertine.delete(id); suI(copertine, profilo, storico, campagne, extra); avvisa(); },
    async caricaVideo(id, file, avanzamento) { avanzamento(100); return { video: URL.createObjectURL(file), nome: file.name }; },
    async caricaAnteprima(id, blob) { return URL.createObjectURL(blob); },
    async importa(lista, immagini = [], nuovoProfilo) {
      const n = { contenuti: 0, immagini: 0 };
      lista.forEach(({ id, ...d }) => { if (!contenuti.has(id)) { contenuti.set(id, d); n.contenuti++; } });
      immagini.forEach(([id, img]) => { if (!copertine.has(id)) { copertine.set(id, img); n.immagini++; } });
      profilo ||= nuovoProfilo || null;
      suI(copertine, profilo, storico, campagne, extra); avvisa(); return n;
    },
    async salvaImpostazioni(imp) { extra = { ...extra, impostazioni: imp }; suI(copertine, profilo, storico, campagne, extra); },
    async listaConfronto(nomi) { extra = { ...extra, lista: { nomi } }; suI(copertine, profilo, storico, campagne, extra); },
  };
}

async function firestore() {
  const [{ initializeApp }, fs, { getAuth }, { sessioneHub }] = await Promise.all([
    import('https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js'),
    import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js'),
    import('https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js'),
    import('/assets/auth-suite.js'),
  ]);
  const app = initializeApp({
    apiKey: "AIzaSyBAnVI0MTNKZ9rIHpATgKyCp88nq0u0vsY",
    authDomain: "garden-river-conti-febed.firebaseapp.com",
    projectId: "garden-river-conti-febed",
    storageBucket: "garden-river-conti-febed.firebasestorage.app",
    messagingSenderId: "113994721180",
    appId: "1:113994721180:web:c41d309c9270134b640a59"
  });
  const db = fs.getFirestore(app);
  await sessioneHub(getAuth(app));
  const rif = id => fs.doc(db, 'social_contenuti', id);
  const rifImg = id => fs.doc(db, 'social_copertine', id);
  return {
    async avvia(onContenuti, onCopertine, onErrore) {
      fs.onSnapshot(fs.collection(db, 'social_contenuti'),
        s => onContenuti(s.docs.map(d => ({ id: d.id, ...d.data() }))), onErrore);
      fs.onSnapshot(fs.collection(db, 'social_copertine'),
        s => onCopertine(
          new Map(s.docs.filter(d => !d.id.startsWith('_')).map(d => [d.id, d.data().img])),
          s.docs.find(d => d.id === '_profilo')?.data(),
          s.docs.find(d => d.id === '_storico')?.data(),
          s.docs.find(d => d.id === '_campagne')?.data(),
          Object.fromEntries(['pubblico', 'storie', 'confronto', ['lista', 'confronto_lista'], 'impostazioni'].map(x => {
            const [chiave, doc] = Array.isArray(x) ? x : [x, x];
            return [chiave, s.docs.find(d => d.id === '_' + doc)?.data()];
          }))), onErrore);
    },
    salva: (id, campi) => fs.updateDoc(rif(id), campi),
    listaConfronto: nomi => fs.setDoc(rifImg('_confronto_lista'), { nomi }),
    salvaImpostazioni: imp => fs.setDoc(rifImg('_impostazioni'), imp),
    async crea(dati, id = nuovoId()) { await fs.setDoc(rif(id), dati); return id; },
    // Prima i file: se non si cancellano il contenuto resta, e si può riprovare.
    async elimina(id) { await this.pulisciVideo(id); await fs.deleteDoc(rif(id)); await fs.deleteDoc(rifImg(id)); },
    // Toglie dallo Storage i file del contenuto, tranne quelli ancora in uso (`tenere`, indirizzi).
    // Si cerca per nome: così spariscono anche i resti di video sostituiti.
    async pulisciVideo(id, tenere = []) {
      const st = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js');
      const deposito = st.getStorage(app);
      const inUso = new Set(tenere.filter(Boolean).map(url => st.ref(deposito, url).fullPath));
      const { items } = await st.listAll(st.ref(deposito, 'social_video'));
      await Promise.all(items.filter(f => fileDi(id, f.name) && !inUso.has(f.fullPath))
        .map(f => st.deleteObject(f).catch(e => { if (e.code !== 'storage/object-not-found') throw e; })));
    },
    copertina: (id, img) => img ? fs.setDoc(rifImg(id), { img }) : fs.deleteDoc(rifImg(id)),
    // Il video per la pubblicazione automatica: lo scrive solo un amministratore
    // (regole Storage), Meta lo scarica dall'indirizzo con il suo codice.
    async caricaVideo(id, file, avanzamento) {
      const st = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js');
      const dove = st.ref(st.getStorage(app), `social_video/${id}_${Date.now()}.${file.type === 'video/quicktime' ? 'mov' : 'mp4'}`);
      const invio = st.uploadBytesResumable(dove, file, { contentType: file.type });
      await new Promise((ok, ko) => invio.on('state_changed',
        s => avanzamento(Math.round(s.bytesTransferred / s.totalBytes * 100)), ko, ok));
      return { video: await st.getDownloadURL(dove), nome: file.name };
    },
    // Copia leggera del video, solo per l'anteprima nella scheda: l'originale resta quello pubblicato.
    async caricaAnteprima(id, blob) {
      const st = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js');
      const tipo = blob.type.split(';')[0] || 'video/mp4';
      const dove = st.ref(st.getStorage(app), `social_video/${id}_anteprima_${Date.now()}.${tipo.includes('webm') ? 'webm' : 'mp4'}`);
      await st.uploadBytes(dove, blob, { contentType: tipo });
      return st.getDownloadURL(dove);
    },
    // Aggiunge solo ciò che manca: non sovrascrive mai il lavoro già fatto.
    async importa(lista, immagini = [], profilo) {
      const idDi = async nome => new Set((await fs.getDocs(fs.collection(db, nome))).docs.map(d => d.id));
      const [presenti, conImmagine] = await Promise.all([idDi('social_contenuti'), idDi('social_copertine')]);
      const nuovi = lista.filter(c => !presenti.has(c.id));
      for (let i = 0; i < nuovi.length; i += 400) {
        const lotto = fs.writeBatch(db);
        nuovi.slice(i, i + 400).forEach(({ id, ...d }) => lotto.set(rif(id), d));
        await lotto.commit();
      }
      // Le immagini pesano: una alla volta, per restare nei limiti di una scrittura.
      const mancanti = immagini.filter(([id]) => !conImmagine.has(id));
      for (const [id, img] of mancanti) await fs.setDoc(rifImg(id), { img });
      if (profilo && !conImmagine.has('_profilo')) await fs.setDoc(rifImg('_profilo'), profilo);
      return { contenuti: nuovi.length, immagini: mancanti.length };
    },
  };
}

export const apriDati = () => DEMO ? memoria() : firestore();
