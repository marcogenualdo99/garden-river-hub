# -*- coding: utf-8 -*-
"""Testi legali dell'Area ospite: informativa privacy, termini d'uso, cookie.

Per cambiare un testo: modifica qui, ALZA `VERSIONE` e rideploya la funzione.
Alla prima visita successiva ogni ospite dovra' accettare di nuovo.

Ogni documento e' una lista di sezioni (titolo, paragrafo) per lingua.
La versione italiana fa fede.
"""

VERSIONE = '2026-12-01'

TITOLARE = {
    'nome': 'Gestioni Turistiche S.r.l.',
    'indirizzo': 'Via F. Magellano 18, 63824 Altidona (FM)',
    'piva': '02295950444',
    'pec': 'gestioni.turistiche@pec.it',
}

_T = TITOLARE
_ID = f"{_T['nome']}, {_T['indirizzo']}, P.IVA {_T['piva']}, PEC {_T['pec']}"

TITOLI = {
    'privacy': {'it': 'Informativa privacy', 'en': 'Privacy notice', 'de': 'Datenschutzerklärung'},
    'termini': {'it': 'Termini d\'uso', 'en': 'Terms of use', 'de': 'Nutzungsbedingungen'},
    'cookie':  {'it': 'Cookie e strumenti simili', 'en': 'Cookies and similar tools', 'de': 'Cookies und ähnliche Technologien'},
}

TESTI = {
'privacy': {
'it': [
 ('Titolare del trattamento', f"{_ID}. Per qualsiasi richiesta sui tuoi dati scrivi alla PEC indicata o rivolgiti alla reception."),
 ('Quali dati trattiamo', "Dati della prenotazione (nome, telefono, date di soggiorno, alloggio, numero di persone), il conto e le spese del soggiorno, e i dati che inserisci tu usando l'area: richieste di navetta, noleggio bici, spiaggia, ordini di ristorazione e shop, segnalazioni di manutenzione, valutazioni. I dati di identità e le foto dei documenti vengono raccolti solo nel check-in online, con una informativa dedicata."),
 ('Perché li trattiamo e su quale base', "1) Gestire il soggiorno e i servizi che richiedi nell'area ospite: esecuzione del contratto (art. 6.1.b GDPR). 2) Adempiere a obblighi di legge, ad esempio fiscali e contabili e, per il check-in, la comunicazione degli alloggiati alla Questura (art. 109 TULPS): obbligo legale (art. 6.1.c). 3) Sicurezza, prevenzione di abusi e prova delle accettazioni date in questa area: legittimo interesse (art. 6.1.f). Non facciamo marketing con questi dati e non li usiamo per decisioni automatizzate."),
 ('Chi li riceve', "Il nostro personale autorizzato; i fornitori che ci forniscono infrastruttura e servizi tecnici (Google Cloud / Firebase per hosting e database, PayPal per i pagamenti con carta nello shop, strumenti di notifica interna), nominati responsabili del trattamento ove previsto; le autorità pubbliche quando la legge lo impone. Per i pagamenti, PayPal agisce come titolare autonomo e noi non riceviamo né conserviamo i dati della carta. Alcuni fornitori possono trattare dati fuori dallo Spazio economico europeo: in tal caso con le garanzie previste dal GDPR (clausole contrattuali standard o decisioni di adeguatezza)."),
 ('Per quanto tempo', "Per il tempo necessario a gestire il soggiorno e poi per i termini imposti dalla legge (ad esempio 10 anni per le scritture contabili). I dati dell'area ospite non più necessari vengono cancellati o resi anonimi."),
 ('I tuoi diritti', "Puoi chiedere accesso, rettifica, cancellazione, limitazione, portabilità e opporti al trattamento fondato sul legittimo interesse (artt. 15-22 GDPR), scrivendo alla PEC del titolare. Se ritieni che il trattamento violi la legge puoi proporre reclamo al Garante per la protezione dei dati personali (garanteprivacy.it)."),
 ('Conferimento dei dati', "Fornire i dati della prenotazione è necessario per usare l'area ospite e i suoi servizi. Per i dati richiesti nei singoli servizi, senza di essi non possiamo erogare il servizio richiesto."),
],
'en': [
 ('Data controller', f"{_ID}. For any request about your data write to the PEC address above or ask at reception."),
 ('What data we process', "Booking data (name, phone, stay dates, accommodation, number of guests), your bill and stay expenses, and the data you enter when using the area: shuttle, bike rental, beach, food orders and shop, maintenance reports, ratings. ID data and document photos are collected only in the online check-in, with a dedicated notice."),
 ('Why we process it and legal basis', "1) To manage your stay and the services you request in the guest area: performance of a contract (Art. 6.1.b GDPR). 2) To meet legal obligations, such as tax and accounting rules and, for check-in, the reporting of guests to the police (Art. 109 TULPS): legal obligation (Art. 6.1.c). 3) Security, abuse prevention and proof of the acceptances given in this area: legitimate interest (Art. 6.1.f). We do not use this data for marketing or automated decisions."),
 ('Who receives it', "Our authorised staff; providers of infrastructure and technical services (Google Cloud / Firebase for hosting and database, PayPal for card payments in the shop, internal notification tools), appointed as processors where required; public authorities when the law requires it. For payments, PayPal acts as an independent controller and we neither receive nor store card data. Some providers may process data outside the European Economic Area, in which case with the safeguards required by the GDPR (standard contractual clauses or adequacy decisions)."),
 ('How long we keep it', "For as long as needed to manage the stay and then for the periods set by law (for example 10 years for accounting records). Guest-area data that is no longer needed is deleted or anonymised."),
 ('Your rights', "You may request access, rectification, erasure, restriction, portability and object to processing based on legitimate interest (Arts. 15-22 GDPR) by writing to the controller's PEC address. If you believe the processing breaches the law you may lodge a complaint with the Italian data protection authority (garanteprivacy.it)."),
 ('Providing your data', "Providing booking data is necessary to use the guest area and its services. For data requested in individual services, without it we cannot provide the service."),
],
'de': [
 ('Verantwortlicher', f"{_ID}. Für Anfragen zu deinen Daten schreibe an die oben genannte PEC-Adresse oder wende dich an die Rezeption."),
 ('Welche Daten wir verarbeiten', "Buchungsdaten (Name, Telefon, Aufenthaltsdaten, Unterkunft, Personenzahl), deine Rechnung und Aufenthaltskosten sowie die Daten, die du im Bereich eingibst: Shuttle, Fahrradverleih, Strand, Essensbestellungen und Shop, Wartungsmeldungen, Bewertungen. Ausweisdaten und Dokumentenfotos werden nur beim Online-Check-in mit eigener Information erhoben."),
 ('Zweck und Rechtsgrundlage', "1) Abwicklung deines Aufenthalts und der im Gästebereich angefragten Leistungen: Vertragserfüllung (Art. 6 Abs. 1 lit. b DSGVO). 2) Erfüllung gesetzlicher Pflichten, z. B. steuer- und buchhalterische sowie beim Check-in die Meldung der Gäste an die Polizei (Art. 109 TULPS): rechtliche Verpflichtung (Art. 6 Abs. 1 lit. c). 3) Sicherheit, Missbrauchsprävention und Nachweis der in diesem Bereich erteilten Zustimmungen: berechtigtes Interesse (Art. 6 Abs. 1 lit. f). Wir nutzen diese Daten nicht für Werbung oder automatisierte Entscheidungen."),
 ('Empfänger', "Unser autorisiertes Personal; Anbieter von Infrastruktur und technischen Diensten (Google Cloud / Firebase für Hosting und Datenbank, PayPal für Kartenzahlungen im Shop, interne Benachrichtigungstools), soweit erforderlich als Auftragsverarbeiter; Behörden, wenn das Gesetz es verlangt. Bei Zahlungen ist PayPal eigenständig Verantwortlicher, wir erhalten und speichern keine Kartendaten. Einige Anbieter können Daten außerhalb des EWR verarbeiten, dann mit den Garantien der DSGVO (Standardvertragsklauseln oder Angemessenheitsbeschlüsse)."),
 ('Speicherdauer', "So lange, wie es für die Abwicklung des Aufenthalts nötig ist, danach für die gesetzlichen Fristen (z. B. 10 Jahre für Buchhaltungsunterlagen). Nicht mehr benötigte Daten des Gästebereichs werden gelöscht oder anonymisiert."),
 ('Deine Rechte', "Du kannst Auskunft, Berichtigung, Löschung, Einschränkung und Übertragbarkeit verlangen und der Verarbeitung auf Grundlage berechtigter Interessen widersprechen (Art. 15-22 DSGVO), per Nachricht an die PEC-Adresse des Verantwortlichen. Bei Verstößen kannst du Beschwerde bei der italienischen Datenschutzbehörde einlegen (garanteprivacy.it)."),
 ('Bereitstellung der Daten', "Die Buchungsdaten sind für die Nutzung des Gästebereichs nötig. Für Daten einzelner Dienste gilt: ohne sie können wir die Leistung nicht erbringen."),
],
},
'termini': {
'it': [
 ('Chi siamo e a cosa serve l\'area', f"L'Area ospite è offerta da {_ID}, per gestire il tuo soggiorno al Garden River: informazioni, navetta, bici, spiaggia, ristorazione, shop, segnalazioni e conto."),
 ('Il tuo link è personale', "Il link che ricevi è legato alla tua prenotazione e dà accesso ai tuoi dati. Non condividerlo con persone che non sono nel tuo gruppo. Se pensi che sia stato visto da altri, avvisa la reception per averne uno nuovo."),
 ('Uso corretto', "Usa l'area solo per gestire il tuo soggiorno, con informazioni vere. È vietato tentare di accedere ai dati di altri ospiti, eludere le protezioni, sovraccaricare il servizio o usarlo per scopi illeciti."),
 ('Richieste e servizi', "Le richieste fatte dall'area (navetta, ristorazione, spiaggia, bici e simili) sono soggette a disponibilità e conferma della struttura, con le regole e gli orari indicati in ciascun servizio. Restano valide le condizioni della prenotazione e il regolamento della struttura."),
 ('Acquisti nello shop', "Gli acquisti nello shop sono regolati dalle condizioni di pagamento mostrate al momento dell'ordine, che restano salvi i diritti riconosciuti dalla legge al consumatore."),
 ('Contenuti e disponibilità', "Orari, programma, meteo e altre informazioni sono indicativi e possono cambiare. Facciamo il possibile perché l'area sia sempre disponibile, ma può essere sospesa per manutenzione o cause fuori dal nostro controllo."),
 ('Responsabilità', "Non escludiamo né limitiamo la responsabilità nei casi in cui la legge non lo consente. Per il resto, non rispondiamo di interruzioni o errori del servizio dovuti a cause a noi non imputabili."),
 ('Modifiche, legge applicabile', "Possiamo aggiornare questi termini: se cambiano, ti chiederemo di accettare la nuova versione. Si applica la legge italiana; se sei consumatore restano ferme le norme inderogabili a tua tutela e il foro del tuo luogo di residenza."),
],
'en': [
 ('Who we are and what the area is for', f"The Guest area is provided by {_ID}, to manage your stay at Garden River: information, shuttle, bikes, beach, food, shop, reports and your bill."),
 ('Your link is personal', "The link you receive is tied to your booking and gives access to your data. Do not share it with people outside your group. If you think others have seen it, tell reception to get a new one."),
 ('Proper use', "Use the area only to manage your stay, with truthful information. You must not try to access other guests' data, bypass protections, overload the service or use it for unlawful purposes."),
 ('Requests and services', "Requests made from the area (shuttle, food, beach, bikes and similar) are subject to availability and confirmation by the resort, with the rules and times shown in each service. Your booking conditions and the resort rules remain valid."),
 ('Shop purchases', "Shop purchases are governed by the payment conditions shown when you order, without prejudice to your statutory consumer rights."),
 ('Content and availability', "Times, programme, weather and other information are indicative and may change. We do our best to keep the area available, but it may be suspended for maintenance or causes beyond our control."),
 ('Liability', "We do not exclude or limit liability where the law does not allow it. Otherwise, we are not liable for service interruptions or errors due to causes not attributable to us."),
 ('Changes and governing law', "We may update these terms: if they change, we will ask you to accept the new version. Italian law applies; if you are a consumer, mandatory consumer protection rules and the courts of your place of residence remain unaffected."),
],
'de': [
 ('Wer wir sind und wofür der Bereich dient', f"Der Gästebereich wird von {_ID} angeboten, um deinen Aufenthalt im Garden River zu verwalten: Informationen, Shuttle, Fahrräder, Strand, Essen, Shop, Meldungen und Rechnung."),
 ('Dein Link ist persönlich', "Der Link ist mit deiner Buchung verknüpft und gewährt Zugriff auf deine Daten. Teile ihn nicht mit Personen außerhalb deiner Gruppe. Wenn andere ihn gesehen haben könnten, melde dich an der Rezeption für einen neuen."),
 ('Ordnungsgemäße Nutzung', "Nutze den Bereich nur zur Verwaltung deines Aufenthalts und mit wahrheitsgemäßen Angaben. Es ist verboten, auf Daten anderer Gäste zuzugreifen, Schutzmaßnahmen zu umgehen, den Dienst zu überlasten oder rechtswidrig zu nutzen."),
 ('Anfragen und Leistungen', "Anfragen über den Bereich (Shuttle, Essen, Strand, Fahrräder u. ä.) unterliegen Verfügbarkeit und Bestätigung durch die Anlage, mit den bei jedem Dienst angegebenen Regeln und Zeiten. Deine Buchungsbedingungen und die Hausordnung bleiben gültig."),
 ('Käufe im Shop', "Käufe im Shop unterliegen den bei der Bestellung angezeigten Zahlungsbedingungen; gesetzliche Verbraucherrechte bleiben unberührt."),
 ('Inhalte und Verfügbarkeit', "Zeiten, Programm, Wetter und andere Informationen sind unverbindlich und können sich ändern. Wir bemühen uns um ständige Verfügbarkeit, der Bereich kann aber wegen Wartung oder Umständen außerhalb unserer Kontrolle ausgesetzt werden."),
 ('Haftung', "Wir schließen die Haftung nicht aus und beschränken sie nicht, soweit das Gesetz es nicht erlaubt. Im Übrigen haften wir nicht für Unterbrechungen oder Fehler aus Gründen, die wir nicht zu vertreten haben."),
 ('Änderungen, anwendbares Recht', "Wir können diese Bedingungen aktualisieren; bei Änderungen bitten wir dich, die neue Fassung zu akzeptieren. Es gilt italienisches Recht; für Verbraucher bleiben zwingende Schutzvorschriften und der Gerichtsstand des Wohnsitzes unberührt."),
],
},
'cookie': {
'it': [
 ('In breve', "L'Area ospite non usa cookie di profilazione né di marketing e non ha strumenti di analisi o pubblicità. Per questo non mostriamo un banner dei cookie."),
 ('Memoria del dispositivo (tecnica)', "Salviamo sul tuo dispositivo, nella memoria locale del browser, solo la lingua scelta e gli avvisi che hai chiuso. Servono al funzionamento e non lasciano il tuo dispositivo. Non richiedono consenso."),
 ('Font di Google', "Per mostrare i caratteri delle pagine il tuo browser li scarica dai server di Google Fonts, che per questo ricevono il tuo indirizzo IP. Non li usiamo per tracciarti."),
 ('PayPal', "Solo se paghi con carta nello shop, la pagina carica il modulo di pagamento di PayPal, che può usare cookie e strumenti propri secondo la sua informativa. Se non paghi, questo non accade."),
 ('Come controllarli', "Puoi cancellare i dati salvati dal browser in qualsiasi momento dalle impostazioni; la lingua verrà poi richiesta di nuovo."),
],
'en': [
 ('In short', "The Guest area uses no profiling or marketing cookies and has no analytics or advertising tools. For this reason we do not show a cookie banner."),
 ('Device storage (technical)', "We store on your device, in the browser's local storage, only your chosen language and the notices you closed. They are needed for operation and never leave your device. They do not require consent."),
 ('Google Fonts', "To display the page fonts your browser downloads them from Google Fonts servers, which therefore receive your IP address. We do not use this to track you."),
 ('PayPal', "Only if you pay by card in the shop, the page loads PayPal's payment form, which may use its own cookies and tools according to its notice. If you do not pay, this does not happen."),
 ('How to control them', "You can delete the data stored by your browser at any time from its settings; your language will then be asked again."),
],
'de': [
 ('Kurz gesagt', "Der Gästebereich verwendet keine Profiling- oder Marketing-Cookies und hat keine Analyse- oder Werbetools. Deshalb zeigen wir kein Cookie-Banner."),
 ('Gerätespeicher (technisch)', "Auf deinem Gerät speichern wir im lokalen Speicher des Browsers nur die gewählte Sprache und die geschlossenen Hinweise. Sie sind für den Betrieb nötig und verlassen dein Gerät nicht. Sie erfordern keine Einwilligung."),
 ('Google Fonts', "Zur Darstellung der Schriftarten lädt dein Browser sie von Google-Fonts-Servern, die dadurch deine IP-Adresse erhalten. Wir nutzen dies nicht zum Tracking."),
 ('PayPal', "Nur wenn du im Shop per Karte zahlst, lädt die Seite das Zahlungsformular von PayPal, das nach dessen Hinweisen eigene Cookies und Tools nutzen kann. Zahlst du nicht, geschieht das nicht."),
 ('Kontrolle', "Du kannst die vom Browser gespeicherten Daten jederzeit in dessen Einstellungen löschen; die Sprache wird dann erneut abgefragt."),
],
},
}


def testi(lang):
    """Documenti nella lingua richiesta (italiano se manca)."""
    l = lang if lang in ('it', 'en', 'de') else 'it'
    return [
        {'id': d, 'titolo': TITOLI[d][l],
         'sezioni': [{'titolo': t, 'testo': p} for t, p in TESTI[d][l]]}
        for d in ('privacy', 'termini', 'cookie')
    ]
