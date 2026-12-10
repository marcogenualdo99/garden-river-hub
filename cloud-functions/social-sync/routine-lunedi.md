# Passo da aggiungere all'attività "Piano Instagram settimanale"

Va inserito nel prompt dell'attività dopo il PASSO 4, mettendo al posto di
`ID_CARTELLA` l'id della cartella Drive (v. README). Finché non è stato aggiunto,
nella Hub le proposte nuove non arrivano.

---

PASSO 4b – Copia per la Garden Hub. Dopo aver pubblicato, crea nella cartella
Google Drive con id ID_CARTELLA un file chiamato
hub-social-AAAA-MM-GG.json (data del lunedì) con create_file: textContent,
contentMimeType "application/json", disableConversionToGoogleType true,
parentId ID_CARTELLA. Non condividerlo con nessuno. Il file contiene un solo
oggetto JSON:

{"piano": [...], "banca": [...], "tiktok": {...}}

- piano: le sole righe della settimana nuova, con gli stessi campi che hai
  salvato in piano.json (il campo copertina non serve).
- banca: le sole idee aggiunte oggi alla banca, con gli stessi campi.
- tiktok: da Metricool, brandId 8417155. follower = ultimo valore di TKEV07.
  video = i video degli ultimi 120 giorni (TKPO02 data e ora, TKPO03 link,
  TKPO05 didascalia, TKPO07 visualizzazioni, TKPO08 mi piace, TKPO09 commenti,
  TKPO10 condivisioni), ognuno come
  {"data": "AAAA-MM-GG", "ora": "HH:MM", "url": "…", "didascalia": "…",
  "views": 0, "likes": 0, "comments": 0, "shares": 0}.
  Formato: {"username": "gardenriver_", "follower": 0, "video": [...]}.
  Se Metricool non risponde, ometti la chiave tiktok.

Se la scrittura su Drive non riesce, non annullare il piano già pubblicato:
scrivilo nella notifica.
