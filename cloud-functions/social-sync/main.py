"""Tiene aggiornata la sezione Social della Hub.

A ogni giro (Cloud Scheduler, v. README):
  1. importa dalla cartella Drive il piano del lunedi' (proposte e idee nuove);
  2. legge da Meta (Graph API) profilo, ultimi post, copertine e numeri di
     Instagram e Facebook;
  3. aggiorna TikTok con i dati scritti nello stesso file del lunedi'.
Chiamata con ?azione=pubblica (secondo job, ogni 5 minuti) pubblica invece su
Instagram e Facebook i video programmati dalla Hub.
Ogni parte e' indipendente: se una non e' configurata o fallisce, le altre vanno.

Regole: non cancella mai niente e non riscrive testi, scene o note fatte nella
Hub. Un contenuto "pronto" o "programmato" che risulta uscito diventa
"pubblicato" invece di comparire due volte.

Variabili d'ambiente di runtime:
  SOCIAL_SYNC_TOKEN  (obbligatoria) segreto condiviso con Cloud Scheduler
  DRIVE_CARTELLA     (opzionale)    id della cartella Drive del piano
  META_TOKEN         (opzionale)    token dell'utente di sistema Meta
  IG_USER_ID         (opzionale)    default: account Garden River
  FB_PAGE_ID         (opzionale)    default: pagina Garden River
  GRAPH_VERSION      (opzionale)    default: v24.0
"""

import base64
import hmac
import io
import json
import os
import re
import time
import unicodedata
from datetime import date, datetime, timedelta, timezone
from urllib.parse import urlparse
from zoneinfo import ZoneInfo

import functions_framework
import requests

IG_USER_ID = os.environ.get('IG_USER_ID', '17841405577400557')
FB_PAGE_ID = os.environ.get('FB_PAGE_ID', '1917047915177027')
GRAPH = 'https://graph.facebook.com/' + os.environ.get('GRAPH_VERSION', 'v24.0')
ROMA = ZoneInfo('Europe/Rome')
QUANTI = 40   # ultimi post da controllare a ogni giro


# ── Meta e immagini ────────────────────────────────────────────────────────
def graph(percorso, token, **parametri):
    # Il token va nell'intestazione: cosi' non finisce negli URL dei log.
    r = requests.get(f'{GRAPH}/{percorso}', params=parametri,
                     headers={'Authorization': f'Bearer {token}'}, timeout=30)
    dati = r.json()
    if r.status_code != 200:
        raise RuntimeError(f"Meta {percorso}: {dati.get('error', {}).get('message', r.status_code)}")
    return dati


def immagine(url, largo):
    """Scarica un'immagine di Meta e la rimpicciolisce: sta in un documento Firestore."""
    host = urlparse(url or '').hostname or ''
    if not url or not url.startswith('https://') or not host.endswith(('.cdninstagram.com', '.fbcdn.net')):
        return None
    from PIL import Image
    r = requests.get(url, timeout=30)
    r.raise_for_status()
    img = Image.open(io.BytesIO(r.content)).convert('RGB')
    if img.width > largo:
        img = img.resize((largo, round(img.height * largo / img.width)))
    out = io.BytesIO()
    img.save(out, 'JPEG', quality=62)
    return 'data:image/jpeg;base64,' + base64.b64encode(out.getvalue()).decode()


# ── Funzioni pure ──────────────────────────────────────────────────────────
def shortcode_di(permalink):
    m = re.search(r'/(?:reel|p|tv)/([\w-]+)', permalink or '')
    return m.group(1) if m else None


def inizio(testo):
    """Prima riga ridotta a lettere e numeri, per riconoscere lo stesso post."""
    riga = (testo or '').strip().split('\n')[0].lower()
    return re.sub(r'[\W_]+', '', riga)[:40]


def quando(istante):
    d = datetime.strptime(istante, '%Y-%m-%dT%H:%M:%S%z').astimezone(ROMA)
    return d.strftime('%Y-%m-%d'), d.strftime('%H:%M')


def titolo_da(testo):
    riga = re.sub(r'\s+', ' ', re.sub(r'[\U0001F000-\U0001FAFF☀-➿️⁣]', '',
                                      (testo or '').split('\n')[0])).strip()
    return (riga[:59].rstrip() + '…') if len(riga) > 60 else riga or 'Post senza testo'


def previsto(contenuti, testo, giorno):
    """Il contenuto preparato nella Hub che corrisponde a un post appena uscito."""
    chiave = inizio(testo)
    if not chiave:
        return None
    for cid, c in contenuti.items():
        in_uscita = c.get('stato') in ('pronto', 'programmato') or (c.get('stato') == 'da_girare' and c.get('esito') == 'tenuta')
        if not in_uscita or c.get('tipo') == 'storia' or not c.get('data'):
            continue
        scarto = abs((date.fromisoformat(c['data']) - date.fromisoformat(giorno)).days)
        if scarto <= 2 and inizio(c.get('didascalia')) == chiave:
            return cid
    return None


def nuovo_contenuto(post, adesso):
    giorno, ora = quando(post['timestamp'])
    tipo_media = post.get('media_type')
    video = tipo_media == 'VIDEO'
    return {
        'titolo': titolo_da(post.get('caption')), 'stato': 'pubblicato', 'data': giorno, 'ora': ora,
        'formato': 'Reel' if video else 'Carosello' if tipo_media == 'CAROUSEL_ALBUM' else 'Foto',
        'tipo': 'reel' if video else 'post', 'carosello': tipo_media == 'CAROUSEL_ALBUM',
        'didascalia': post.get('caption') or '', 'permalink': post.get('permalink') or '',
        'pilastro': '', 'fattibilita': '', 'chi': '', 'copertinaTesto': '', 'video': '', 'nota': '',
        'scene': [], 'metriche': {}, 'piattaforme': ['instagram'],
        'origine': 'storico', 'creato': adesso, 'aggiornato': adesso,
    }


# ── Piano del lunedi' (file JSON nella cartella Drive) ─────────────────────
TESTI = ('titolo', 'formato', 'pilastro', 'fattibilita', 'didascalia', 'perche', 'ispirazione_account',
         'primi_secondi', 'girare', 'testo_schermo', 'durata', 'attrezzatura', 'montaggio', 'nota', 'revisione')


def stringa(v, massimo=5000):
    return v.strip()[:massimo] if isinstance(v, str) else ''


def data_da_giorno(settimana, giorno):
    """'Martedì 8/12' nella settimana del 2026-12-07 -> '2026-12-08'. '' se non c'e' un giorno."""
    m = re.search(r'(\d{1,2})/(\d{1,2})', giorno or '')
    if not m:
        return ''
    lunedi = date.fromisoformat(settimana)
    for anno in (lunedi.year, lunedi.year + 1):
        try:
            d = date(anno, int(m.group(2)), int(m.group(1)))
        except ValueError:
            continue
        if 0 <= (d - lunedi).days <= 7:
            return d.isoformat()
    return ''


def scene_da(script):
    scene = []
    for riga in stringa(script).split('\n'):
        p = [x.strip() for x in riga.split('|')]
        if len(p) >= 4:
            scene.append({'sid': f's{len(scene)}', 'tempo': p[0], 'vede': p[1], 'dice': p[2],
                          'scritta': ' | '.join(p[3:]), 'luogo': '', 'fatto': False})
    return scene


def proposta_da(riga, origine, adesso):
    """Una riga del piano o della banca -> (id, contenuto). None se non e' valida."""
    if not isinstance(riga, dict) or not stringa(riga.get('titolo')):
        return None
    c = {k: stringa(riga.get(k)) for k in TESTI}
    if origine == 'piano':
        settimana = stringa(riga.get('settimana'))
        ordine = riga.get('ordine')
        if not re.fullmatch(r'\d{4}-\d{2}-\d{2}', settimana) or not isinstance(ordine, int):
            return None
        cid = f'piano_{settimana}_{ordine}'
        c['data'] = data_da_giorno(settimana, riga.get('giorno'))
        c['settimana'] = settimana
    else:
        if not re.fullmatch(r'b\d{1,4}', stringa(riga.get('id'))):
            return None
        cid = 'banca_' + riga['id'].strip()
        c['data'] = ''
    url = stringa(riga.get('ispirazione_url'), 500)
    c['ispirazione_url'] = url if url.startswith('https://') else ''
    for k in ('ispirazione_views', 'ispirazione_x'):
        if isinstance(riga.get(k), (int, float)):
            c[k] = riga[k]
    c.update(stato='idea', ora=stringa(riga.get('ora'), 5) or '20:00', scene=scene_da(riga.get('script')),
             metriche={}, piattaforme=['instagram'], tipo='reel', origine=origine, creato=adesso, aggiornato=adesso)
    return cid, c


def importa_piano(db, contenuti, piano, adesso):
    """Aggiunge solo le proposte che mancano: quelle gia' presenti non si toccano."""
    n = 0
    for chiave, origine in (('piano', 'piano'), ('banca', 'banca')):
        for riga in piano.get(chiave) or []:
            p = proposta_da(riga, origine, adesso)
            if not p or p[0] in contenuti:
                continue
            db.collection('social_contenuti').document(p[0]).set(p[1])
            contenuti[p[0]] = p[1]
            n += 1
    return n


# ── TikTok (dati nel file del lunedi') ─────────────────────────────────────
def piano_lettere(testo):
    senza = unicodedata.normalize('NFD', (testo or '').lower())
    return re.sub(r'[\W_]+', '', ''.join(c for c in senza if not unicodedata.combining(c)))


def stesso_video(c, testo_tiktok):
    """TikTok unisce la didascalia in una riga: si confronta la prima riga della Hub con l'inizio."""
    testo = (c.get('testi') or {}).get('tiktok') or c.get('didascalia') or ''
    a, b = piano_lettere(testo.strip().split('\n')[0])[:40], piano_lettere(testo_tiktok)
    return bool(a) and (b.startswith(a) if len(a) >= 12 else a == b)


def importa_tiktok(db, contenuti, tiktok, adesso):
    n = 0
    col = db.collection('social_contenuti')
    for v in tiktok.get('video') or []:
        m = re.search(r'/video/(\d+)', stringa(v.get('url'), 500))
        giorno = stringa(v.get('data'), 10)
        if not m or not re.fullmatch(r'\d{4}-\d{2}-\d{2}', giorno):
            continue
        vid = m.group(1)
        url = v['url'].split('?')[0]
        numeri = {k: int(v[k]) for k in ('views', 'likes', 'comments', 'shares') if isinstance(v.get(k), (int, float))}
        cid = next((i for i, c in contenuti.items() if (c.get('permalinkTk') or '').endswith('/video/' + vid)), None) or (f'tt_{vid}' if f'tt_{vid}' in contenuti else None)
        if not cid:
            cid = next((i for i, c in contenuti.items()
                        if c.get('data') and c.get('stato') in ('pubblicato', 'pronto', 'programmato')
                        and not c.get('permalinkTk') and abs((date.fromisoformat(c['data']) - date.fromisoformat(giorno)).days) <= 1
                        and stesso_video(c, v.get('didascalia'))), None)
        if cid:
            c = contenuti[cid]
            piattaforme = c.get('piattaforme') or ['instagram']
            campi = {}
            if 'tiktok' not in piattaforme:
                campi['piattaforme'] = piattaforme + ['tiktok']
            if c.get('permalinkTk') != url:
                campi['permalinkTk'] = url
            if numeri != c.get('metricheTk'):
                campi['metricheTk'] = numeri
            if c.get('stato') != 'pubblicato':
                campi['stato'] = 'pubblicato'
            if campi:
                col.document(cid).update(campi)
                c.update(campi)
                n += 1
        else:
            testo = stringa(v.get('didascalia'))
            nuovo = {'titolo': titolo_da(testo), 'stato': 'pubblicato', 'data': giorno, 'ora': stringa(v.get('ora'), 5),
                     'formato': 'Reel', 'tipo': 'reel', 'didascalia': testo, 'permalinkTk': url, 'scene': [],
                     'metriche': {}, 'metricheTk': numeri, 'piattaforme': ['tiktok'], 'origine': 'storico',
                     'creato': adesso, 'aggiornato': adesso}
            col.document(f'tt_{vid}').set(nuovo)
            contenuti[f'tt_{vid}'] = nuovo
            n += 1
    profilo = {}
    if stringa(tiktok.get('username'), 60):
        profilo['username'] = tiktok['username'].strip().lstrip('@')
    if isinstance(tiktok.get('follower'), (int, float)):
        profilo['follower'] = int(tiktok['follower'])
    if profilo:
        db.collection('social_copertine').document('_profilo').set({'tiktok': profilo}, merge=True)
    return n


def file_del_lunedi(cartella):
    """I file hub-social-AAAA-MM-GG.json della cartella, dal piu' vecchio (ultimi 8)."""
    import google.auth
    from google.auth.transport.requests import AuthorizedSession

    if not re.fullmatch(r'[\w-]+', cartella):
        raise RuntimeError('DRIVE_CARTELLA non e\' un id di cartella')
    credenziali, _ = google.auth.default(scopes=['https://www.googleapis.com/auth/drive.readonly'])
    sessione = AuthorizedSession(credenziali)
    base = 'https://www.googleapis.com/drive/v3/files'
    r = sessione.get(base, timeout=30, params={
        'q': f"'{cartella}' in parents and trashed = false and name contains 'hub-social-'",
        'fields': 'files(id,name,size)', 'pageSize': 100,
        'supportsAllDrives': 'true', 'includeItemsFromAllDrives': 'true'})
    r.raise_for_status()
    scelti = sorted((f for f in r.json().get('files', []) if f['name'].endswith('.json') and int(f.get('size', 0)) < 1_000_000),
                    key=lambda f: f['name'])[-8:]
    out = []
    for f in scelti:
        try:
            d = sessione.get(f"{base}/{f['id']}", params={'alt': 'media'}, timeout=30)
            d.raise_for_status()
            dati = json.loads(d.content.decode('utf-8-sig'))
            if isinstance(dati, dict):
                out.append(dati)
        except Exception as e:  # un file scritto male non blocca gli altri
            print(f"File {f['name']} non letto: {e}")
    return out


# ── Andamento nel tempo ────────────────────────────────────────────────────
GIORNI_STORICO = 400   # poco piu' di un anno: il documento resta piccolo
ORA_MS = 3600 * 1000


def eta_ore(istante, adesso):
    d = datetime.strptime(istante, '%Y-%m-%dT%H:%M:%S%z')
    return (adesso - d.timestamp() * 1000) / ORA_MS


def visualizzazioni_nuove(prima, dopo, posts, adesso):
    """Quante visualizzazioni sono arrivate dal giro precedente.
    prima: {id: views} gia' note; dopo: contenuti aggiornati. Un post che non
    c'era conta solo se appena uscito: gli altri porterebbero tutto il passato."""
    recenti = {p.get('shortcode') or shortcode_di(p.get('permalink')) for p in posts
               if p.get('timestamp') and eta_ore(p['timestamp'], adesso) < 48}
    totale = 0
    for cid, c in dopo.items():
        ora = (c.get('metriche') or {}).get('views')
        if not isinstance(ora, (int, float)):
            continue
        if cid in prima:
            totale += max(0, ora - prima[cid])
        elif shortcode_di(c.get('permalink')) in recenti:
            totale += ora
    return int(totale)


def aggiorna_storico(vecchio, oggi, ig, fb, nuove):
    """vecchio: documento _storico (o None). Il primo giro non conta le
    visualizzazioni nuove: i numeri di partenza possono essere di giorni prima."""
    giorni = dict((vecchio or {}).get('giorni') or {})
    voce = dict(giorni.get(oggi) or {})
    if isinstance(ig, int):
        voce['ig'] = ig
    if isinstance(fb, int):
        voce['fb'] = fb
    if vecchio:
        voce['views'] = voce.get('views', 0) + nuove
    giorni[oggi] = voce
    return {'giorni': {g: giorni[g] for g in sorted(giorni)[-GIORNI_STORICO:]}}


def segna_partenze(db, contenuti, posts, adesso):
    """Fotografa i numeri di un post al primo giro dopo le sue prime 24 ore."""
    per_codice = {shortcode_di(c.get('permalink')): cid for cid, c in contenuti.items() if shortcode_di(c.get('permalink'))}
    n = 0
    for p in posts:
        cid = per_codice.get(p.get('shortcode') or shortcode_di(p.get('permalink')))
        if not cid or not p.get('timestamp') or not 24 <= eta_ore(p['timestamp'], adesso) < 30:
            continue
        c = contenuti[cid]
        if c.get('prime24') or not isinstance((c.get('metriche') or {}).get('views'), (int, float)):
            continue
        db.collection('social_contenuti').document(cid).update({'prime24': dict(c['metriche'])})
        c['prime24'] = dict(c['metriche'])
        n += 1
    return n


# ── Pubblicazione programmata ──────────────────────────────────────────────
# La Hub scrive in un contenuto il campo `programmazione`:
#   {quando (ms), creato (ms), video (URL), testi {piattaforma: testo},
#    esiti {piattaforma: {stato: in_attesa|preparazione|fatto|errore, ...}}}
# Qui lo si pubblica quando e' ora. Regola d'oro: nel dubbio NON si ripubblica.
VIDEO_AMMESSI = ('https://firebasestorage.googleapis.com/v0/b/'
                 'garden-river-conti-febed.firebasestorage.app/o/social_video%2F')
RITARDO_MASSIMO = 3 * ORA_MS     # oltre, meglio non uscire a un'ora a caso
ATTESA_VIDEO = 18                # controlli, uno ogni 5 secondi, nello stesso giro


def graph_post(percorso, token, **dati):
    r = requests.post(f'{GRAPH}/{percorso}', data=dati,
                      headers={'Authorization': f'Bearer {token}'}, timeout=60)
    risposta = r.json()
    if r.status_code != 200:
        raise RuntimeError(f"Meta {percorso}: {risposta.get('error', {}).get('message', r.status_code)}")
    return risposta


def blocca(db, cid, piattaforma, prog):
    """Segno scritto PRIMA del comando che pubblica: se c'e' gia', non si ripete."""
    try:
        db.collection('social_copertine').document(
            f"_uscita_{cid}_{piattaforma}_{prog.get('creato')}").create({'quando': prog.get('quando')})
        return True
    except Exception as e:
        print(f'Uscita {cid} su {piattaforma} gia\' tentata: {type(e).__name__}')
        return False


def ancora_voluta(rif, prog):
    """Riletto un attimo prima di pubblicare: la programmazione puo' essere stata annullata."""
    ora = (rif.get().to_dict() or {}).get('programmazione') or {}
    return ora.get('creato') == prog.get('creato')


def esci_instagram(db, token, rif, cid, prog, esito, adesso, pausa):
    if esito.get('stato') == 'in_attesa':
        contenitore = graph_post(f'{IG_USER_ID}/media', token, media_type='REELS', video_url=prog['video'],
                                 caption=(prog.get('testi') or {}).get('instagram', ''), share_to_feed='true')['id']
        esito = {'stato': 'preparazione', 'contenitore': contenitore, 'da': adesso}
        rif.update({'programmazione.esiti.instagram': esito})

    for _ in range(ATTESA_VIDEO):
        stato = graph(esito['contenitore'], token, fields='status_code,status')
        if stato.get('status_code') != 'IN_PROGRESS':
            break
        pausa(5)
    codice = stato.get('status_code')
    if codice == 'IN_PROGRESS':
        if adesso - esito.get('da', adesso) > ORA_MS:
            raise RuntimeError('Instagram non ha finito di elaborare il video')
        return esito   # si riprova al prossimo giro
    if codice != 'FINISHED':
        raise RuntimeError(f"Instagram ha rifiutato il video: {stato.get('status') or codice}")
    if not ancora_voluta(rif, prog):
        return None
    if not blocca(db, cid, 'instagram', prog):
        raise RuntimeError('Uscita gia\' tentata: controlla su Instagram prima di riprogrammare')
    media = graph_post(f'{IG_USER_ID}/media_publish', token, creation_id=esito['contenitore'])['id']
    link = ''
    try:
        link = graph(media, token, fields='permalink').get('permalink', '')
    except Exception as e:  # e' uscito: il link si recupera con l'aggiornamento dei numeri
        print(f'Link del reel non letto: {e}')
    return {'stato': 'fatto', 'link': link}


def esci_facebook(db, token, rif, cid, prog, adesso):
    token_pagina = graph(FB_PAGE_ID, token, fields='access_token')['access_token']
    inizio_up = graph_post(f'{FB_PAGE_ID}/video_reels', token_pagina, upload_phase='start')
    url = inizio_up.get('upload_url', '')
    if not (urlparse(url).hostname or '').endswith('.facebook.com'):
        raise RuntimeError('Facebook non ha dato un indirizzo di caricamento')
    r = requests.post(url, headers={'Authorization': f'OAuth {token_pagina}', 'file_url': prog['video']}, timeout=200)
    if r.status_code != 200:
        raise RuntimeError(f'Facebook non ha preso il video ({r.status_code})')
    if not ancora_voluta(rif, prog):
        return None
    if not blocca(db, cid, 'facebook', prog):
        raise RuntimeError('Uscita gia\' tentata: controlla su Facebook prima di riprogrammare')
    graph_post(f'{FB_PAGE_ID}/video_reels', token_pagina, upload_phase='finish', video_id=inizio_up['video_id'],
               video_state='PUBLISHED', description=(prog.get('testi') or {}).get('facebook', ''))
    return {'stato': 'fatto'}


def pubblica_programmati(db, token, adesso, pausa=time.sleep):
    fatti, errori = 0, []
    for doc in db.collection('social_contenuti').stream():
        c = doc.to_dict() or {}
        prog = c.get('programmazione') or {}
        if not isinstance(prog.get('quando'), (int, float)) or prog['quando'] > adesso:
            continue
        aperte = {p: e for p, e in (prog.get('esiti') or {}).items()
                  if p in ('instagram', 'facebook') and (e or {}).get('stato') in ('in_attesa', 'preparazione')}
        if not aperte:
            continue
        rif = db.collection('social_contenuti').document(doc.id)
        for p, esito in aperte.items():
            try:
                if esito['stato'] == 'in_attesa' and adesso - prog['quando'] > RITARDO_MASSIMO:
                    raise RuntimeError('Orario superato di oltre 3 ore: riprogramma')
                if not str(prog.get('video', '')).startswith(VIDEO_AMMESSI):
                    raise RuntimeError('Video non valido: ricaricalo dalla scheda')
                if not ancora_voluta(rif, prog):
                    break
                nuovo = (esci_instagram(db, token, rif, doc.id, prog, esito, adesso, pausa) if p == 'instagram'
                         else esci_facebook(db, token, rif, doc.id, prog, adesso))
            except Exception as e:
                print(f'Uscita {doc.id} su {p} non riuscita: {e}')
                errori.append(f'{p}: {e}')
                nuovo = {'stato': 'errore', 'errore': str(e)[:300]}
            if nuovo is None:   # annullata mentre si preparava
                break
            campi = {f'programmazione.esiti.{p}': nuovo}
            if nuovo['stato'] == 'fatto':
                fatti += 1
                uscita = datetime.fromtimestamp(adesso / 1000, ROMA)
                campi.update(stato='pubblicato', data=uscita.strftime('%Y-%m-%d'), ora=uscita.strftime('%H:%M'),
                             aggiornato=adesso)
                if p == 'instagram' and nuovo.get('link'):
                    campi['permalink'] = nuovo['link']
            # Se e' gia' uscito si segna comunque, anche se annullato nel frattempo.
            if nuovo['stato'] == 'fatto' or ancora_voluta(rif, prog):
                rif.update(campi)
    return fatti, errori


# ── Sincronizzazione ───────────────────────────────────────────────────────
def sincronizza_post(db, posts, numeri_di, scarica, adesso):
    """posts: media di Instagram, dal piu' recente. Restituisce (contenuti, conteggi)."""
    contenuti = {d.id: d.to_dict() for d in db.collection('social_contenuti').stream()}
    per_codice = {shortcode_di(c.get('permalink')): cid for cid, c in contenuti.items() if shortcode_di(c.get('permalink'))}
    conti = {'aggiornati': 0, 'collegati': 0, 'nuovi': 0, 'copertine': 0}

    for post in posts:
        codice = post.get('shortcode') or shortcode_di(post.get('permalink'))
        if not codice or not re.fullmatch(r'[\w-]+', codice):
            continue
        numeri = {'likes': post.get('like_count'), 'comments': post.get('comments_count'), **numeri_di(post)}
        numeri = {k: v for k, v in numeri.items() if v is not None}
        cid = per_codice.get(codice) or (f'ig_{codice}' if f'ig_{codice}' in contenuti else None)
        collegato = False

        if not cid:
            giorno, ora = quando(post['timestamp'])
            cid = previsto(contenuti, post.get('caption'), giorno)
            if cid:
                campi = {'stato': 'pubblicato', 'data': giorno, 'ora': ora,
                         'permalink': post.get('permalink') or '', 'aggiornato': adesso}
                db.collection('social_contenuti').document(cid).update(campi)
                contenuti[cid].update(campi)
                collegato = True
                conti['collegati'] += 1

        rif_contenuto = db.collection('social_contenuti')
        if cid:
            unite = {**(contenuti[cid].get('metriche') or {}), **numeri}
            if unite != (contenuti[cid].get('metriche') or {}):
                rif_contenuto.document(cid).update({'metriche': unite})
                contenuti[cid]['metriche'] = unite
                conti['aggiornati'] += 1
        else:
            cid = f'ig_{codice}'
            contenuti[cid] = {**nuovo_contenuto(post, adesso), 'metriche': numeri}
            rif_contenuto.document(cid).set(contenuti[cid])
            conti['nuovi'] += 1

        # La copertina caricata a mano resta; quella vera la sostituisce solo
        # nel momento in cui il contenuto risulta uscito.
        rif = db.collection('social_copertine').document(cid)
        if collegato or not rif.get().exists:
            url = post.get('thumbnail_url') if post.get('media_type') == 'VIDEO' else post.get('media_url') or post.get('thumbnail_url')
            try:
                img = scarica(url, 480)
            except Exception as e:  # una copertina mancata non ferma il giro
                print(f'Copertina {codice} non scaricata: {type(e).__name__}')
                img = None
            if img:
                rif.set({'img': img})
                conti['copertine'] += 1
    return contenuti, conti


COPERTINE_PER_GIRO = 25


def copertine_mancanti(db, contenuti, token, scarica):
    """Copertine dei post piu' vecchi degli ultimi QUANTI (importati senza immagine).
    Poche a giro: in qualche ora si completano tutte, poi non chiede piu' nulla."""
    presenti = {d.id for d in db.collection('social_copertine').stream()}
    mancano = {shortcode_di(c.get('permalink')): cid for cid, c in contenuti.items()
               if cid not in presenti and shortcode_di(c.get('permalink'))}
    n, dopo = 0, None
    for _ in range(5):   # al massimo 500 post indietro
        if not mancano or n >= COPERTINE_PER_GIRO:
            break
        parametri = {'limit': 100, 'fields': 'shortcode,media_type,thumbnail_url,media_url'}
        if dopo:
            parametri['after'] = dopo
        pagina = graph(f'{IG_USER_ID}/media', token, **parametri)
        for p in pagina.get('data') or []:
            cid = mancano.pop(p.get('shortcode'), None)
            if not cid or n >= COPERTINE_PER_GIRO:
                continue
            url = p.get('thumbnail_url') if p.get('media_type') == 'VIDEO' else p.get('media_url') or p.get('thumbnail_url')
            try:
                img = scarica(url, 480)
            except Exception as e:
                print(f"Copertina {p.get('shortcode')} non scaricata: {type(e).__name__}")
                continue
            if img:
                db.collection('social_copertine').document(cid).set({'img': img})
                n += 1
        paging = pagina.get('paging') or {}
        dopo = (paging.get('cursors') or {}).get('after') if paging.get('next') else None
        if not dopo:
            break
    return n


def sincronizza_facebook(db, contenuti, posts_fb):
    """Segna su quali contenuti c'e' anche il post di Facebook, con i suoi numeri."""
    n = 0
    for post in posts_fb:
        if not post.get('message'):
            continue
        giorno, _ = quando(post['created_time'])
        chiave = inizio(post['message'])
        for cid, c in contenuti.items():
            if c.get('stato') != 'pubblicato' or c.get('data') != giorno or inizio(c.get('didascalia')) != chiave:
                continue
            piattaforme = c.get('piattaforme') or ['instagram']
            # Solo i numeri che Meta ha concesso: uno mancante non diventa zero.
            numeri = {'shares': post.get('shares', {}).get('count', 0)}
            for nome, campo in (('likes', 'reactions'), ('comments', 'comments')):
                if campo in post:
                    numeri[nome] = post[campo].get('summary', {}).get('total_count', 0)
            campi = {}
            if 'facebook' not in piattaforme:
                campi['piattaforme'] = piattaforme + ['facebook']
            # Facebook crea a volte due post gemelli: resta quello piu' seguito.
            prima = c.get('metricheFb') or {}
            if numeri.get('likes', 0) >= prima.get('likes', 0) and {**prima, **numeri} != prima:
                campi['metricheFb'] = {**prima, **numeri}
            if campi:
                db.collection('social_contenuti').document(cid).update(campi)
                c.update(campi)
                n += 1
            break
    return n


# Commenti (e a volte reazioni) richiedono permessi in piu' (pages_read_user_content):
# se Meta li nega si legge il resto, invece di perdere i post di Facebook.
CAMPI_FB = ('message,created_time,shares,reactions.summary(true).limit(0),comments.summary(true).limit(0)',
            'message,created_time,shares,reactions.summary(true).limit(0)',
            'message,created_time,shares')


def post_facebook(token_pagina):
    for i, campi in enumerate(CAMPI_FB):
        try:
            return graph(f'{FB_PAGE_ID}/published_posts', token_pagina, limit=QUANTI, fields=campi)['data']
        except RuntimeError as e:
            if i == len(CAMPI_FB) - 1:
                raise
            print(f'Facebook, lettura ridotta: {e}')


def profilo_instagram(token, scarica):
    p = graph(IG_USER_ID, token, fields='username,name,biography,website,followers_count,follows_count,media_count,profile_picture_url')
    dati = {'username': p.get('username'), 'nome': p.get('name'), 'bio': p.get('biography'),
            'follower': p.get('followers_count'), 'seguiti': p.get('follows_count'), 'post': p.get('media_count')}
    dati['avatar'] = scarica(p.get('profile_picture_url'), 200)
    try:
        ora = datetime.now(timezone.utc)
        v = graph(f'{IG_USER_ID}/insights', token, metric='views', period='day', metric_type='total_value',
                  since=int((ora - timedelta(days=30)).timestamp()), until=int(ora.timestamp()))
        dati['visualizzazioni30'] = v['data'][0]['total_value']['value']
    except Exception as e:
        print(f'Visualizzazioni del profilo non disponibili: {e}')
    return {k: v for k, v in dati.items() if v is not None}


def profilo_facebook(token, scarica):
    p = graph(FB_PAGE_ID, token, fields='name,followers_count,cover{source}')
    dati = {'nome': p.get('name'), 'follower': p.get('followers_count'),
            'copertina': scarica((p.get('cover') or {}).get('source'), 750)}
    return {k: v for k, v in dati.items() if v is not None}


# Meta non concede tutto a tutti i post: ogni gruppo si chiede a parte, cosi'
# un rifiuto non fa perdere gli altri numeri. (nome Meta -> nome nella Hub)
BASE = {'views': 'views', 'saved': 'saves', 'shares': 'shares'}
EXTRA = (  # (gruppo, solo_reel)
    ({'reach': 'reach'}, False),
    ({'ig_reels_avg_watch_time': 'tenuta'}, True),   # millisecondi
    ({'reels_skip_rate': 'salto'}, True),            # quota che scorre via subito
)
GUASTI_MASSIMI = 5   # dopo tanti rifiuti di fila un gruppo non si chiede piu' (per quel giro)


def numeri_post(post, token, guasti):
    def leggi(nomi):
        r = graph(f"{post['id']}/insights", token, metric=','.join(nomi))
        return {nomi[x['name']]: x['values'][0]['value'] for x in r['data'] if x['name'] in nomi and x.get('values')}

    try:
        numeri = leggi(BASE)
    except Exception as e:  # alcuni post non hanno tutte le statistiche
        print(f"Numeri di {post.get('shortcode')} non disponibili: {e}")
        numeri = {}
    for nomi, solo_reel in EXTRA:
        chiave = next(iter(nomi))
        if (solo_reel and post.get('media_type') != 'VIDEO') or guasti.get(chiave, 0) >= GUASTI_MASSIMI:
            continue
        try:
            numeri.update(leggi(nomi))
            guasti[chiave] = 0
        except Exception as e:
            guasti[chiave] = guasti.get(chiave, 0) + 1
            print(f"{chiave} di {post.get('shortcode')} non disponibile: {e}")
    if 'tenuta' in numeri:
        numeri['tenuta'] = round(numeri['tenuta'] / 1000, 1)
    return numeri


ANALISI_PER_GIRO = 25


def numeri_mancanti(db, contenuti, token, adesso):
    """Tenuta e persone raggiunte dei post piu' vecchi degli ultimi QUANTI. Poche a
    giro; ogni post si prova una volta sola, anche se Meta non risponde."""
    mancano = {shortcode_di(c.get('permalink')): cid for cid, c in contenuti.items()
               if shortcode_di(c.get('permalink')) and not c.get('analisiLetta')
               and 'reach' not in (c.get('metriche') or {})}
    n, dopo, guasti = 0, None, {}
    for _ in range(5):   # al massimo 500 post indietro
        if not mancano or n >= ANALISI_PER_GIRO:
            break
        parametri = {'limit': 100, 'fields': 'shortcode,media_type'}
        if dopo:
            parametri['after'] = dopo
        pagina = graph(f'{IG_USER_ID}/media', token, **parametri)
        for p in pagina.get('data') or []:
            cid = mancano.get(p.get('shortcode'))
            if not cid or n >= ANALISI_PER_GIRO:
                continue
            del mancano[p['shortcode']]
            numeri = numeri_post(p, token, guasti)
            if not numeri:   # niente del tutto: forse un problema passeggero, si riprova
                continue
            campi = {'metriche': {**(contenuti[cid].get('metriche') or {}), **numeri}, 'analisiLetta': adesso}
            db.collection('social_contenuti').document(cid).update(campi)
            contenuti[cid].update(campi)
            n += 1
        paging = pagina.get('paging') or {}
        dopo = (paging.get('cursors') or {}).get('after') if paging.get('next') else None
        if not dopo:
            break
    return n


def ore_follower(valori):
    """Follower connessi per ora italiana. Meta da' un dizionario ora->quanti per
    ogni giorno, con le ore del Pacifico: qui si spostano e si fa la media."""
    somme, giorni = [0] * 24, 0
    for v in valori or []:
        per_ora = v.get('value') or {}
        if not per_ora or not v.get('end_time'):
            continue
        fine = datetime.strptime(v['end_time'], '%Y-%m-%dT%H:%M:%S%z')
        for ora, quanti in per_ora.items():
            istante = fine + timedelta(hours=int(ora))
            somme[istante.astimezone(ROMA).hour] += quanti
        giorni += 1
    return [round(x / giorni) for x in somme] if giorni else None


def follower_online(token):
    ora = datetime.now(timezone.utc)
    r = graph(f'{IG_USER_ID}/insights', token, metric='online_followers', period='lifetime',
              since=int((ora - timedelta(days=15)).timestamp()), until=int(ora.timestamp()))
    return ore_follower(r['data'][0]['values']) if r.get('data') else None


def aggiorna_meta(db, token, adesso):
    posts = graph(f'{IG_USER_ID}/media', token, limit=QUANTI,
                  fields='shortcode,caption,media_type,permalink,thumbnail_url,media_url,timestamp,like_count,comments_count')['data']

    guasti = {}

    def numeri_di(post):
        return numeri_post(post, token, guasti)

    prima = {d.id: ((d.to_dict() or {}).get('metriche') or {}).get('views') for d in db.collection('social_contenuti').stream()}
    prima = {k: v for k, v in prima.items() if isinstance(v, (int, float))}

    contenuti, conti = sincronizza_post(db, posts, numeri_di, immagine, adesso)
    conti['partenze'] = segna_partenze(db, contenuti, posts, adesso)
    try:
        conti['copertine'] += copertine_mancanti(db, contenuti, token, immagine)
    except Exception as e:
        print(f'Copertine vecchie non recuperate: {e}')
    try:
        conti['analisi'] = numeri_mancanti(db, contenuti, token, adesso)
    except Exception as e:
        print(f'Numeri dei post vecchi non recuperati: {e}')

    profilo = {'aggiornato': adesso, 'instagram': profilo_instagram(token, immagine)}
    try:
        online = follower_online(token)
        if online:
            profilo['instagram']['online'] = online
    except Exception as e:
        print(f'Follower connessi non disponibili: {e}')
    try:
        token_pagina = graph(FB_PAGE_ID, token, fields='access_token').get('access_token', token)
        profilo['facebook'] = profilo_facebook(token_pagina, immagine)
        fb = post_facebook(token_pagina)
        conti['facebook'] = sincronizza_facebook(db, contenuti, fb)
    except Exception as e:  # Instagram si aggiorna anche se Facebook non risponde
        print(f'Facebook non aggiornato: {e}')
        conti['facebook'] = 'errore'

    # merge: link, indirizzo e storie in evidenza (che Meta non fornisce) restano.
    db.collection('social_copertine').document('_profilo').set(profilo, merge=True)

    rif = db.collection('social_copertine').document('_storico')
    vecchio = rif.get()
    rif.set(aggiorna_storico(
        vecchio.to_dict() if vecchio.exists else None,
        datetime.fromtimestamp(adesso / 1000, ROMA).strftime('%Y-%m-%d'),
        profilo['instagram'].get('follower'), (profilo.get('facebook') or {}).get('follower'),
        visualizzazioni_nuove(prima, contenuti, posts, adesso)))
    return conti


# ── Campagne pubblicitarie: sola lettura (permesso ads_read) ────────────────
# Non crea, non modifica e non spende: legge e scrive un riepilogo in
# social_copertine/_campagne, che la Hub mostra nella vista Campagne.
CAMPI_ADS = 'campaign_id,adset_id,ad_id,spend,impressions,reach,frequency,inline_link_clicks,actions'
MESSAGGI = 'onsite_conversion.messaging_conversation_started_7d'
PERIODI = (('totale', 'maximum'), ('ultimi30', 'last_30d'), ('ultimi7', 'last_7d'))
STATI_ADS = {'ACTIVE': 'attiva', 'PAUSED': 'in pausa', 'CAMPAIGN_PAUSED': 'in pausa', 'ADSET_PAUSED': 'in pausa',
             'PENDING_REVIEW': 'in revisione', 'DISAPPROVED': 'rifiutata', 'WITH_ISSUES': 'con problemi'}
MAX_INSERZIONI = 100   # in tutto: il riepilogo sta in un solo documento Firestore


def tutte_le_pagine(percorso, token, **parametri):
    righe = []
    for _ in range(10):
        r = graph(percorso, token, limit=200, **parametri)
        righe += r.get('data') or []
        paging = r.get('paging') or {}
        dopo = (paging.get('cursors') or {}).get('after')
        if not paging.get('next') or not dopo:
            break
        parametri['after'] = dopo
    return righe


def esito_meta(r):
    """La colonna "Risultati" di Gestione inserzioni, se Meta la restituisce:
    {'tipo': indicatore, 'quanti': n}. None se per questa riga non c'e'."""
    for x in r.get('results') or []:
        tipo = x.get('indicator')
        if tipo:
            valori = x.get('values') or []
            return {'tipo': tipo, 'quanti': int(float(valori[0].get('value') or 0)) if valori else 0}
    return None


def numeri_ads(r):
    n = lambda x: float(x or 0)
    azioni = {a.get('action_type'): n(a.get('value')) for a in r.get('actions') or []}
    return {'spesa': round(n(r.get('spend')), 2), 'impressioni': int(n(r.get('impressions'))),
            'copertura': int(n(r.get('reach'))), 'frequenza': round(n(r.get('frequency')), 2),
            'clic': int(n(r.get('inline_link_clicks'))), 'contatti': int(azioni.get('lead', 0)),
            'messaggi': int(azioni.get(MESSAGGI, 0)), 'interazioni': int(azioni.get('post_engagement', 0)),
            # Da dove arrivano i contatti: moduli di Meta o eventi del sito (pixel).
            'moduli': int(azioni.get('onsite_conversion.lead_grouped', 0)),
            'sito': int(azioni.get('offsite_conversion.fb_pixel_lead', 0)),
            **({'esito': esito_meta(r)} if esito_meta(r) else {})}


def euro(centesimi):
    return round(int(centesimi) / 100, 2) if str(centesimi or '').isdigit() else 0


def quando_ms(istante):
    return int(datetime.strptime(istante, '%Y-%m-%dT%H:%M:%S%z').timestamp() * 1000)


def stato_campagna(c, adesso):
    fine = c.get('stop_time') or c.get('end_time')
    if fine and quando_ms(fine) < adesso:
        return 'conclusa'
    return STATI_ADS.get(c.get('effective_status'), 'in pausa')


def pubblico(targeting):
    """Riassunto leggibile di eta', sesso e luoghi di un gruppo di inserzioni."""
    t = targeting or {}
    parti = []
    if t.get('age_min'):
        parti.append(f"{t['age_min']}-{t.get('age_max', 65)} anni")
    if t.get('genders') in ([1], [2]):
        parti.append('uomini' if t['genders'] == [1] else 'donne')
    geo = t.get('geo_locations') or {}
    luoghi = [x.get('name') for chiave in ('cities', 'regions') for x in geo.get(chiave) or []] + (geo.get('countries') or [])
    if luoghi:
        parti.append(', '.join(x for x in luoghi[:6] if x) + (f' e altri {len(luoghi) - 6}' if len(luoghi) > 6 else ''))
    return ' · '.join(parti)


def leggi_account(act, token, adesso, scarica):
    campagne = tutte_le_pagine(f'{act}/campaigns', token,
                               fields='id,name,objective,effective_status,daily_budget,lifetime_budget,start_time,stop_time')
    recenti = {r['campaign_id'] for r in tutte_le_pagine(f'{act}/insights', token, level='campaign',
                                                           date_preset='last_90d', fields='campaign_id,spend')}
    scelte = {c['id']: c for c in campagne
              if c['id'] in recenti or stato_campagna(c, adesso) == 'attiva'}
    if not scelte:
        return []
    filtro = json.dumps([{'field': 'campaign.id', 'operator': 'IN', 'value': list(scelte)}])

    con_risultati = [True]

    def insights(livello, periodo, **altro):
        # Stessa attribuzione di Gestione inserzioni, cosi' i numeri coincidono.
        def leggi(campi):
            return tutte_le_pagine(f'{act}/insights', token, level=livello, date_preset=periodo, fields=campi,
                                   filtering=filtro, use_unified_attribution_setting='true', **altro)
        if con_risultati[0] and 'breakdowns' not in altro:
            try:
                return leggi(CAMPI_ADS + ',results')
            except RuntimeError as e:
                print(f'Risultati di Meta non disponibili: {e}')
                con_risultati[0] = False
        return leggi(CAMPI_ADS)

    # Numeri di ogni livello nei tre periodi: {id: {totale, ultimi30, ultimi7}}.
    numeri = {}
    for livello, campo in (('campaign', 'campaign_id'), ('adset', 'adset_id'), ('ad', 'ad_id')):
        for nome, periodo in PERIODI:
            for r in insights(livello, periodo):
                numeri.setdefault(r[campo], {})[nome] = numeri_ads(r)

    def con_numeri(ident, dati):
        n = numeri.get(ident, {})
        return {**dati, **{nome: n.get(nome) or numeri_ads({}) for nome, _ in PERIODI}}

    gruppi = tutte_le_pagine(f'{act}/adsets', token, filtering=filtro,
                             fields='id,name,campaign_id,effective_status,daily_budget,lifetime_budget,end_time,optimization_goal,targeting')
    inserzioni = tutte_le_pagine(f'{act}/ads', token, filtering=filtro, fields=(
        'id,name,adset_id,effective_status,preview_shareable_link,'
        'creative.thumbnail_width(192).thumbnail_height(192){thumbnail_url,object_type,body,title}'))
    # Prima quelle che hanno speso di piu': se sono troppe si perdono le irrilevanti.
    inserzioni.sort(key=lambda a: -numeri.get(a['id'], {}).get('totale', {}).get('spesa', 0))

    per_gruppo = {}
    for a in inserzioni[:MAX_INSERZIONI]:
        creativa = a.get('creative') or {}
        try:
            anteprima = scarica(creativa.get('thumbnail_url'), 96)
        except Exception as e:
            print(f"Miniatura dell'inserzione {a['id']} non scaricata: {type(e).__name__}")
            anteprima = None
        per_gruppo.setdefault(a.get('adset_id'), []).append(con_numeri(a['id'], {
            'id': a['id'], 'nome': a.get('name') or 'Inserzione', 'stato': STATI_ADS.get(a.get('effective_status'), 'in pausa'),
            'anteprima': anteprima or '', 'link': a.get('preview_shareable_link') or '',
            'video': creativa.get('object_type') == 'VIDEO',
            'testo': stringa(creativa.get('body') or creativa.get('title'), 300)}))

    def dei_gruppi(cid):
        lista = [con_numeri(g['id'], {
            'id': g['id'], 'nome': g.get('name') or 'Gruppo', 'stato': stato_campagna(g, adesso),
            'budgetGiorno': euro(g.get('daily_budget')), 'budgetTotale': euro(g.get('lifetime_budget')),
            'pubblico': pubblico(g.get('targeting')), 'inserzioni': per_gruppo.get(g['id'], [])})
            for g in gruppi if g.get('campaign_id') == cid]
        # Fuori i gruppi mai partiti e non attivi.
        return sorted((g for g in lista if g['totale']['impressioni'] or g['stato'] == 'attiva'),
                      key=lambda g: -g['totale']['spesa'])

    def per_campagna(righe, nome):
        out = {}
        for r in righe:
            out.setdefault(r['campaign_id'], []).append({'nome': nome(r), **numeri_ads(r)})
        return out

    posizioni = per_campagna(insights('campaign', 'maximum', breakdowns='publisher_platform,platform_position'),
                             lambda r: f"{r.get('publisher_platform', '')} {r.get('platform_position', '')}".replace('_', ' ').strip())
    eta = per_campagna(insights('campaign', 'maximum', breakdowns='age'), lambda r: r.get('age') or '?')

    out = []
    for cid, c in scelte.items():
        suoi = dei_gruppi(cid)
        # Il budget sta sulla campagna oppure sui gruppi di inserzioni attivi.
        sui_gruppi = round(sum(g['budgetGiorno'] for g in suoi if g['stato'] == 'attiva'), 2)
        out.append(con_numeri(cid, {
            'id': cid, 'nome': c.get('name') or 'Campagna', 'obiettivo': c.get('objective') or '',
            'stato': stato_campagna(c, adesso), 'dal': (c.get('start_time') or '')[:10], 'al': (c.get('stop_time') or '')[:10],
            'budgetGiorno': euro(c.get('daily_budget')) or sui_gruppi, 'budgetTotale': euro(c.get('lifetime_budget')),
            'gruppi': suoi,
            'posizioni': sorted(posizioni.get(cid, []), key=lambda x: -x['spesa'])[:12],
            'eta': sorted(eta.get(cid, []), key=lambda x: x['nome'])}))
    return out


def aggiorna_campagne(db, token, adesso):
    rif = db.collection('social_copertine').document('_campagne')
    try:
        conti = graph('me/adaccounts', token, fields='id,name,currency', limit=25).get('data') or []
        if not conti:
            raise RuntimeError('nessun account pubblicitario assegnato all\'utente di sistema')
        campagne = []
        for a in conti:
            campagne += leggi_account(a['id'], token, adesso, immagine)
    except Exception as e:
        print(f'Campagne non lette: {e}')
        # merge: resta l'ultima lettura buona, con l'avviso.
        rif.set({'errore': str(e)[:300], 'tentato': adesso}, merge=True)
        return 'errore'
    campagne.sort(key=lambda c: (c['stato'] != 'attiva', -c['totale']['spesa']))
    rif.set({'aggiornato': adesso, 'valuta': conti[0].get('currency') or 'EUR', 'campagne': campagne[:20]})
    return len(campagne)


def esegui(db, token, cartella):
    adesso = int(datetime.now(timezone.utc).timestamp() * 1000)
    conti, errori = {}, []

    def prova(nome, fn):
        try:
            fn()
        except Exception as e:  # una parte che fallisce non ferma le altre
            print(f'{nome} non aggiornato: {e}')
            errori.append(f'{nome}: {e}')

    def tutti():
        return {d.id: d.to_dict() for d in db.collection('social_contenuti').stream()}

    files = []

    def piano():
        files.extend(file_del_lunedi(cartella))
        contenuti = tutti()
        conti['proposte'] = sum(importa_piano(db, contenuti, f, adesso) for f in files)

    def tiktok():
        recenti = [f['tiktok'] for f in files if isinstance(f.get('tiktok'), dict)]
        if recenti:
            conti['tiktok'] = importa_tiktok(db, tutti(), recenti[-1], adesso)

    if cartella:
        prova('Piano', piano)
    if token:
        prova('Meta', lambda: conti.update(aggiorna_meta(db, token, adesso)))
    # Dopo Instagram: i video usciti anche li' si uniscono invece di raddoppiare.
    prova('TikTok', tiktok)
    if token:
        prova('campagne', lambda: conti.__setitem__('campagne', aggiorna_campagne(db, token, adesso)))
    return conti, errori


@functions_framework.http
def social_sync(request):
    segreto = os.environ.get('SOCIAL_SYNC_TOKEN', '').strip()
    ricevuto = request.headers.get('X-Sync-Token', '')
    intestazioni = {'Content-Type': 'application/json'}
    if not segreto or not hmac.compare_digest(ricevuto, segreto):
        return (json.dumps({'ok': False, 'errore': 'non autorizzato'}), 403, intestazioni)
    token = os.environ.get('META_TOKEN', '').strip()
    if (getattr(request, 'args', None) or {}).get('azione') == 'pubblica':
        if not token:
            return (json.dumps({'ok': False, 'errore': 'manca META_TOKEN'}), 500, intestazioni)
        from google.cloud import firestore
        fatti, errori = pubblica_programmati(firestore.Client(), token, int(time.time() * 1000))
        if fatti or errori:
            print(f'Pubblicati: {fatti}, errori: {errori}')
        return (json.dumps({'ok': not errori, 'pubblicati': fatti, 'errori': errori}), 500 if errori else 200, intestazioni)
    cartella = os.environ.get('DRIVE_CARTELLA', '').strip()
    if not token and not cartella:
        return (json.dumps({'ok': False, 'errore': 'configura META_TOKEN o DRIVE_CARTELLA'}), 500, intestazioni)
    try:
        from google.cloud import firestore
        conti, errori = esegui(firestore.Client(), token, cartella)
        print(f'Social aggiornati: {conti}')
        # Con un errore la risposta e' 500: cosi' Cloud Scheduler lo segnala.
        return (json.dumps({'ok': not errori, 'errori': errori, **conti}), 500 if errori else 200, intestazioni)
    except Exception as e:
        print(f'Errore aggiornamento social: {e}')
        return (json.dumps({'ok': False, 'errore': str(e)}), 500, intestazioni)
