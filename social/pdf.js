// Un PDF vero scritto a mano (A4, Helvetica, copertina JPEG): la stampa del browser su telefono
// e nelle app installate spesso non parte, un file invece si scarica e si allega ovunque.
const LARGO = 595, ALTO = 842, BORDO = 50;

// Helvetica nel PDF conosce solo l'alfabeto Windows-1252: le emoji si tolgono.
const SPECIALI = { '€': 128, '‚': 130, '„': 132, '…': 133, 'Œ': 140, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '–': 150, '—': 151, '™': 153, 'œ': 156 };
const codice = ch => {
  const n = ch.codePointAt(0);
  return SPECIALI[ch] || ((n >= 32 && n < 127) || (n >= 160 && n <= 255) ? n : 0);
};
const pulisci = t => [...String(t || '').normalize('NFC').replace(/→/g, '->').replace(/\t/g, ' ')].filter(codice).join('');
const esa = t => [...t].map(ch => codice(ch).toString(16).padStart(2, '0')).join('');

const metro = document.createElement('canvas').getContext('2d');
function aCapo(testo, corpo, grassetto, largo) {
  metro.font = `${grassetto ? 'bold ' : ''}${corpo}px Helvetica, Arial, sans-serif`;
  const sta = t => metro.measureText(t).width <= largo;
  const righe = [];
  String(testo).split('\n').forEach(paragrafo => {
    let riga = '';
    pulisci(paragrafo).split(' ').forEach(parola => {
      const prova = riga ? riga + ' ' + parola : parola;
      if (sta(prova)) { riga = prova; return; }
      if (riga) righe.push(riga);
      riga = parola;
      while (!sta(riga) && riga.length > 1) {   // indirizzi lunghi: si spezzano
        let n = riga.length - 1;
        while (n > 1 && !sta(riga.slice(0, n))) n--;
        righe.push(riga.slice(0, n));
        riga = riga.slice(n);
      }
    });
    righe.push(riga);
  });
  return righe;
}

async function jpeg(src) {
  const img = new Image();
  img.src = src;
  await img.decode();
  const k = Math.min(1, 600 / img.naturalWidth);
  const tela = Object.assign(document.createElement('canvas'), { width: Math.round(img.naturalWidth * k), height: Math.round(img.naturalHeight * k) });
  const g = tela.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, tela.width, tela.height);
  g.drawImage(img, 0, 0, tela.width, tela.height);
  const byte = Uint8Array.from(atob(tela.toDataURL('image/jpeg', .85).split(',')[1]), c => c.charCodeAt(0));
  return { byte, w: tela.width, h: tela.height };
}

// schede: [{ titolo, dettagli: [], blocchi: [[nome, testo]], copertina }] → Blob. Ogni scheda parte da una pagina nuova.
export async function creaPdf(schede) {
  const pagine = [], immagini = [];
  let pagina, y;
  const nuova = () => { pagine.push(pagina = { testo: '' }); y = ALTO - BORDO; };
  for (const s of schede) {
    nuova();
    let accanto = 0, fondoImmagine = ALTO;
    if (s.copertina) {
      try {
        const img = await jpeg(s.copertina);
        const k = Math.min(120 / img.w, 200 / img.h), w = img.w * k, h = img.h * k;
        immagini.push(img);
        pagina.testo += `q ${w.toFixed(1)} 0 0 ${h.toFixed(1)} ${(LARGO - BORDO - w).toFixed(1)} ${(y - h).toFixed(1)} cm /I${immagini.length} Do Q\n`;
        accanto = w + 16;
        fondoImmagine = y - h - 10;
      } catch (e) { /* copertina illeggibile: il PDF esce senza */ }
    }
    const scrivi = (testo, corpo, grassetto, spazio = 0) => {
      y -= spazio;
      const largo = LARGO - 2 * BORDO - (y > fondoImmagine ? accanto : 0);
      aCapo(testo, corpo, grassetto, largo).forEach(riga => {
        if (y - corpo * 1.4 < BORDO) { nuova(); fondoImmagine = ALTO; }
        y -= corpo * 1.4;
        if (riga) pagina.testo += `BT /F${grassetto ? 2 : 1} ${corpo} Tf ${BORDO} ${y.toFixed(1)} Td <${esa(riga)}> Tj ET\n`;
      });
    };
    scrivi(s.titolo, 18, true);
    scrivi(s.dettagli.join('\n'), 10, false, 6);
    s.blocchi.forEach(([nome, testo]) => {
      // un titoletto non resta solo in fondo alla pagina
      if (y < BORDO + 70) { nuova(); fondoImmagine = ALTO; }
      scrivi(nome, 12, true, 14);
      scrivi(testo, 11, false, 2);
    });
  }

  // Oggetti: 1 catalogo, 2 elenco pagine, 3 e 4 caratteri, poi immagini, poi pagina + contenuto.
  const primaPagina = 5 + immagini.length;
  const risorse = `<< /Font << /F1 3 0 R /F2 4 0 R >> /XObject << ${immagini.map((_, i) => `/I${i + 1} ${5 + i} 0 R`).join(' ')} >> >>`;
  const carattere = nome => [`<< /Type /Font /Subtype /Type1 /BaseFont /${nome} /Encoding /WinAnsiEncoding >>`];
  const oggetti = [
    ['<< /Type /Catalog /Pages 2 0 R >>'],
    [`<< /Type /Pages /Count ${pagine.length} /Kids [${pagine.map((_, i) => `${primaPagina + i * 2} 0 R`).join(' ')}] >>`],
    carattere('Helvetica'),
    carattere('Helvetica-Bold'),
    ...immagini.map(m => [`<< /Type /XObject /Subtype /Image /Width ${m.w} /Height ${m.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${m.byte.length} >>\nstream\n`, m.byte, '\nendstream']),
    ...pagine.flatMap((p, i) => [
      [`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${LARGO} ${ALTO}] /Resources ${risorse} /Contents ${primaPagina + i * 2 + 1} 0 R >>`],
      [`<< /Length ${p.testo.length} >>\nstream\n${p.testo}endstream`],
    ]),
  ];
  // Tutto il testo è ASCII (le lettere viaggiano in esadecimale): lunghezza = byte.
  const pezzi = ['%PDF-1.4\n'], posizioni = [];
  let n = pezzi[0].length;
  const metti = x => { pezzi.push(x); n += x.length; };
  oggetti.forEach((o, i) => { posizioni.push(n); metti(`${i + 1} 0 obj\n`); o.forEach(metti); metti('\nendobj\n'); });
  const indice = n;
  metti(`xref\n0 ${oggetti.length + 1}\n0000000000 65535 f \n${posizioni.map(p => String(p).padStart(10, '0') + ' 00000 n \n').join('')}`);
  metti(`trailer\n<< /Size ${oggetti.length + 1} /Root 1 0 R >>\nstartxref\n${indice}\n%%EOF`);
  return new Blob(pezzi, { type: 'application/pdf' });
}
