# Aggiornamento automatico della sezione Social

Ogni 3 ore la funzione:

| Cosa | Da dove | Quanto è fresco | Cosa serve |
|---|---|---|---|
| Piano del lunedì (proposte e banca) | file nella cartella Drive | ogni lunedì | passo A |
| TikTok: follower e numeri dei video | stesso file | ogni lunedì | passo A |
| Instagram e Facebook: profilo, 40 post, copertine, numeri | Meta | ogni 3 ore | passo 1 |

Le parti sono indipendenti: puoi attivare solo il passo A e aggiungere Meta dopo.
Non si aggiornano da soli: storie in evidenza, link e indirizzo del profilo,
copertine dei video usciti solo su TikTok. Non cancella niente e non tocca testi,
scene e note.

Progetto Google Cloud: **garden-river-conti-febed** · regione **europe-west1**.
Prima vanno pubblicate le regole Firestore di `social_contenuti` e
`social_copertine` e fatta una volta "Importa da file" nella Hub.

## A. Cartella Drive per il piano del lunedì

1. In Google Drive crea la cartella `Garden Hub - Social`.
2. *Condividi* → aggiungi `113994721180-compute@developer.gserviceaccount.com`
   come **Visualizzatore** (è l'utente con cui gira la funzione: controlla che sia
   quello indicato in Console nella scheda *Sicurezza* della funzione).
3. L'id della cartella è l'ultima parte del suo indirizzo
   (`drive.google.com/drive/folders/ID`): va in `DRIVE_CARTELLA` al passo 3.
4. Console → **API e servizi** → abilita **Google Drive API**.
5. Aggiungi all'attività del lunedì il passo scritto in `routine-lunedi.md`.

## B. Riassunto per la routine, pubblico, storie e altri profili

1. Nella cartella Drive c'è `hub-riassunto.txt` (lo crea il proprietario: un
   account di servizio non può creare file). *Condividi* → l'account del passo A
   come **Editor**, solo su questo file.
2. Aggiungi all'attività del lunedì il PASSO 2b di `routine-lunedi.md`.
3. Pubblico (`follower_demographics`), storie e confronto
   (`business_discovery`) usano il token di Meta già configurato. L'elenco dei
   profili da confrontare si sceglie nella Hub: Risultati → Pubblico.

## C. Riepilogo del lunedì su Telegram

1. Ripubblica `telegram-bot` (ha il reparto nuovo `social`).
2. Crea il gruppo, aggiungi il bot e scrivi `/collega social <codice>`. Il
   messaggio contiene la spesa delle campagne: nel gruppo solo chi può vederla.
3. In `social-sync` aggiungi la variabile `TELEGRAM_BOT_TOKEN` (lo stesso del bot).
4. Cloud Scheduler: job `social-riepilogo`, frequenza `30 8 * * 1`, fuso Italia,
   POST sull'URL della funzione con `?azione=riepilogo`, intestazione `X-Sync-Token`.

## 1. Token di Meta (una volta sola)

Serve un account Business che gestisca sia la pagina Facebook sia l'Instagram
collegato.

1. https://developers.facebook.com → **Le mie app** → *Crea app* → tipo
   **Business**, collegata al tuo portfolio aziendale. Nome a piacere.
2. https://business.facebook.com/settings → **Utenti → Utenti di sistema** →
   *Aggiungi* (ruolo Dipendente), nome `hub-social`.
3. Sull'utente di sistema → *Assegna risorse*: la **Pagina**, l'**account
   Instagram** e l'**app** del punto 1.
4. *Genera nuovo token* → scegli l'app → scadenza **mai** → permessi:
   `instagram_basic`, `instagram_manage_insights`, `pages_show_list`,
   `pages_read_engagement`, `read_insights`, `business_management`.
5. Copia il token: va solo nella variabile `META_TOKEN` del passo 3. Non
   scriverlo in file della Hub (il repository è pubblico).

I nomi delle voci di Meta cambiano spesso: se qualcosa non torna, fermati.

## 2. Segreto per Cloud Scheduler

Una stringa a caso di 40+ caratteri: **SOCIAL_SYNC_TOKEN**.

## 3. Crea la Cloud Function

Console → **Cloud Run functions** → *Crea funzione*

- 2ª gen · nome `social-sync` · regione `europe-west1`
- Trigger **HTTPS** · **Consenti chiamate non autenticate**
- Runtime **Python 3.12** · punto di ingresso `social_sync`
- Incolla `main.py` e `requirements.txt`
- Timeout richiesta: **300 secondi**
- Variabili d'ambiente: `SOCIAL_SYNC_TOKEN`, `DRIVE_CARTELLA` e, quando c'è,
  `META_TOKEN`

L'account di servizio ha già il ruolo Datastore usato dalle altre funzioni.

## 4. Programma l'aggiornamento

Console → **Cloud Scheduler** → *Crea job*

- Nome `social-sync` · regione `europe-west1`
- Frequenza `0 */3 * * *` · fuso **Italia**
- HTTP **POST** verso l'URL della funzione
- Intestazione `X-Sync-Token` = SOCIAL_SYNC_TOKEN

Poi *Forza esecuzione*. Nei log deve comparire `Social aggiornati: {...}` senza
righe "non aggiornato". Con Meta attivo, nella Hub in Feed compare "Profilo
aggiornato al ..." con la data di oggi.

## 5. Pubblicazione programmata (Instagram e Facebook)

Un amministratore carica il video nella scheda (passo *Pubblica*) e preme
**Programma**; la funzione pubblica all'ora scelta. TikTok resta a mano.

1. Pubblica le regole: `firestore-rules/garden-river-conti-febed-CONSOLIDATO.rules`
   (Firestore) e `firestore-rules/storage.rules` (Storage).
2. Il token Meta deve avere anche `instagram_content_publish` e
   `pages_manage_posts`.
3. App Meta in modalità **Live** (chiede l'indirizzo della privacy): in
   modalità sviluppo i post di Facebook possono restare visibili solo a chi
   gestisce l'app.
4. Cloud Scheduler: secondo job `social-pubblica`, frequenza `*/5 * * * *`,
   POST sull'URL della funzione con `?azione=pubblica`, stessa intestazione
   `X-Sync-Token`.

Se la funzione non riesce, la scheda mostra il motivo e **non ritenta**: prima di
riprogrammare controlla sul social che il video non sia uscito. Oltre 3 ore di
ritardo non pubblica. I video caricati restano in Storage (`social_video/`).

## Campagne pubblicitarie (sola lettura)

A ogni aggiornamento la funzione legge le campagne con `ads_read` e scrive
`social_copertine/_campagne` (vista **Campagne** della Hub, solo amministratori).
Serve assegnare l'account pubblicitario all'utente di sistema `hub-social` con il
solo permesso **Visualizza rendimento**. Non crea, non modifica e non spende.
Se la lettura fallisce resta l'ultimo dato buono, con l'errore in evidenza e nei
log la riga `Campagne non lette: ...`.
