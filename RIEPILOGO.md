# Hub: riepilogo del progetto

*Aggiornato al 17 dicembre 2026 (sera)*

## 1. L'idea

Un'unica app personale che riunisce lavoro, progetti, finanze, calendario, note, domotica e salute.
Due persone usano **la stessa app**, ma ognuna con **il proprio account e i propri dati**: niente viene condiviso.
I dati di ciascuno sono salvati **nel suo Google Drive** e si sincronizzano tra i suoi dispositivi (entro circa 10 secondi):

- **web app**, usata anche su iPhone e installata sulla schermata Home;
- **app per Mac**, un unico file per Apple Silicon e Intel;
- in futuro, una piccola **app per iPhone** solo per leggere i dati di Apple Salute.

L'app funziona **anche senza internet** e sincronizza quando la connessione torna.

---

## 2. Cosa abbiamo deciso, sezione per sezione

### Home
- Agenda di oggi.
- Widget personalizzabili: ognuno sceglie e ordina i suoi riquadri.

### Lavoro (il lavoro di ciascuno)
- **Clienti e commesse**:
  - stato (preventivo, in corso, consegnata, pagata) e scadenze;
  - importo, acconti e saldo;
  - ore e costi;
  - note e allegati.
- **Ore**: timer start/stop più inserimento manuale.
- **Fatture**: le registri e alleghi il PDF fatto con un altro programma.
- **Guadagni**:
  - fatturato e incassi;
  - redditività per commessa e cliente;
  - solleciti per le fatture scadute;
  - stima delle tasse. Tutti i regimi (forfettario, ordinario/semplificato, altri) sono disponibili e ogni utente sceglie il suo nelle impostazioni.
- **Attività lavorative**:
  - scadenze, priorità e promemoria;
  - collegamento alle commesse;
  - vista Kanban;
  - sotto-attività e attività ricorrenti.
  - Sono una lista separata da quella dei progetti personali.

### Progetti personali
- Ogni progetto contiene le sue attività, con la percentuale di avanzamento.
- Stesse funzioni delle attività di lavoro: scadenze, priorità, Kanban, sotto-attività, ricorrenze.
- Budget del progetto, collegato a Finanze.

### Finanze personali
- **Cosa gestisce**:
  - entrate e uscite, con categorie e grafici;
  - budget mensili, con un avviso quando ti avvicini al limite;
  - conti e andamento del patrimonio;
  - abbonamenti e spese ricorrenti, con promemoria prima dei rinnovi.
- **Come entrano i movimenti**:
  - a mano;
  - importando il CSV o l'Excel della banca;
  - dalla lettura delle fatture, in tre modi: collegando Gmail, inoltrandole a un indirizzo dedicato, o caricando un PDF o una foto.
- Ogni fattura letta diventa una **bozza da confermare**.

### Calendario
- Sincronizzato nei due sensi con **Google, iCloud e Outlook**.
- Viste giorno, settimana e mese.
- Agenda che riunisce eventi, attività e scadenze di tutte le sezioni.
- Time blocking: trascini un'attività nel calendario per bloccare il tempo in cui farla.
- Promemoria.

### Note e documenti
- Editor ricco, come Notion.
- Cartelle e tag, con ricerca nel testo.
- Archivio di documenti con scadenze e promemoria.
- Collegamenti a commesse, progetti, movimenti ed eventi.

### Domotica
- Tutto passa da **Home Assistant**, che fa da centrale per HomeKit, Google, Alexa e i dispositivi dei vari produttori.
- Funzioni:
  - controllo dei dispositivi;
  - scene e automazioni;
  - sensori e consumi, con grafici;
  - telecamere e allarme.

### Sport e salute
- **Cosa tiene traccia**:
  - allenamenti;
  - misure corporee;
  - visite, esami e farmaci.
- **Alimentazione**:
  - database degli alimenti con codice a barre;
  - foto del piatto analizzata dall'AI;
  - piano alimentare.
- **Dati da altre app**:
  - Strava e Garmin;
  - bilancia smart;
  - Apple Salute, che arriverà con la futura app per iPhone.

### Funzioni per tutta l'app
- **Accesso**: "Accedi con Google". Passkey e verifica in due passaggi sono quelle del tuo account Google.
- **Offline**: tutto funziona senza rete.
- **Notifiche**: scadenze e promemoria, soldi, casa, e un riepilogo al mattino e alla sera.
- **Assistente AI in chat**: risponde sui tuoi dati e può anche fare cose nell'app.
- **Stile Apple**, con tema chiaro e scuro.
- **Lingue**: italiano e inglese.
- **Archivio**: tutto su **Google Drive**, in una cartella nascosta riservata all'app (scelta del 16 dicembre, al posto di Supabase). L'app non vede gli altri file del Drive.
- **Sincronizzazione**: "quasi in tempo reale", ogni dispositivo controlla le novità ogni 10 secondi.
- **Pubblicazione**: la web app è su **GitHub Pages**, senza nessun server (scelta del 16 dicembre, al posto di Vercel). Il repository diventa pubblico: solo il codice, non i dati.

---

## 3. Cosa è già fatto: la base

| Parte | Stato |
| --- | --- |
| Accesso con Google | ✅ Provato con Google simulato |
| Dati salvati nella cartella privata dell'app su Google Drive | ✅ Provato con Drive simulato |
| Sincronizzazione tra dispositivi | ✅ Provato: 3–8 secondi |
| Uso offline e invio delle modifiche al ritorno della rete | ✅ Provato |
| App riaperta senza rete, con l'utente che resta connesso | ✅ Provato |
| Modifica della stessa cosa su due dispositivi: vince la più recente | ✅ Provato |
| Riunione automatica dei file su Drive, per restare veloce | ✅ Provato: 43 invii → 11 file |
| Nuovo dispositivo con tutti i dati al primo accesso | ✅ Provato |
| Accesso a Google scaduto: rinnovo automatico all'apertura dell'app | ✅ Provato |
| Rinnovo automatico impossibile: avviso, dati intatti, un tocco per riaccedere | ✅ Provato |
| Pubblicazione su GitHub Pages (sottocartella, uso offline) | ✅ Provato in locale, come su Pages |
| Home con widget: data e ora, agenda, appunto rapido, sincronizzazione | ✅ Provato |
| Impostazioni: lingua, tema, account Google, sincronizzazione | ✅ Provato |
| Italiano e inglese | ✅ |
| Struttura: barra laterale su Mac, barra in basso su iPhone | ✅ |
| Web app installabile su iPhone | ✅ |
| App per Mac (Tauri), universale Apple Silicon + Intel | ✅ Creata da GitHub a ogni aggiornamento, installata e funzionante |
| Accesso a Google dall'app Mac (tramite il browser) | ✅ Provato su un Mac vero |
| Accesso a Google dalla web app su iPhone | ✅ Provato su un iPhone vero |
| Grafica rivista secondo la skill apple-design (molle, pannelli trascinabili, materiali, accessibilità) | ✅ |
| Aggiornamento automatico della web app all'avvio e al ritorno nell'app | ✅ Provato (3 versioni in sequenza) |
| Aggiornamento automatico dell'app Mac (Release firmate) | ⚠️ Corretto nella v0.1.11 (prima lo scaricamento si interrompeva dopo 8 secondi); da confermare con l'arrivo della v0.1.12. Esito visibile in Impostazioni → Informazioni |
| Web app online su GitHub Pages | ✅ https://alessandromangia28-create.github.io/Assistente_Personale/ |
| Le 7 sezioni | ⏳ Per ora pagine "In arrivo" |

Le prove automatiche simulano Google e Drive; l'accesso e la sincronizzazione sono stati poi verificati con un account Google vero su iPhone e Mac.

### Come è costruita, in breve
- **Un solo codice** per web, iPhone e Mac (React e TypeScript).
- **I dati stanno prima sul dispositivo** (IndexedDB) e poi vanno nel tuo Google Drive. Per questo l'app è veloce e funziona offline.
- **Nessun dispositivo sovrascrive i file degli altri**: ognuno aggiunge solo piccoli file con le sue modifiche, e ogni tanto vengono riuniti in uno solo.
- **Nessun server**: la web app è fatta solo di pagine pubblicate su GitHub Pages. Su iPhone l'accesso a Google dura un'ora e si rinnova da solo quando riapri l'app; sul Mac resta sempre collegato.
- **Nuove sezioni**: ognuna si aggiunge seguendo uno schema fisso, e sincronizzazione e offline funzionano già da soli. I dettagli tecnici sono nel `README.md`.

---

## 4. Cosa serve fare adesso

### Passi 1–4: base online ✅
- Codice su GitHub (repository pubblico), web app su GitHub Pages, Google Cloud configurato.
- Web app su iPhone e app per Mac installate, con l'accesso a Google funzionante.
- L'app per Mac si scarica dagli *Artifacts* dell'ultima esecuzione di *Actions → Mac app*.
- Aggiornamenti automatici attivi su web app, iPhone e Mac. L'app Mac si scarica dall'ultima Release: https://github.com/alessandromangia28-create/Assistente_Personale/releases/latest
- Da fare più avanti: premere *Pubblica app* in Google Cloud (Google Auth Platform → Pubblico), così Google non chiede di riaccedere ogni 7 giorni.

### Passo 5: scegliere la prossima sezione
Le sezioni si sviluppano una alla volta. Ordine consigliato:

1. **Lavoro**: è la sezione più ricca e serve subito.
2. **Calendario**: l'agenda della Home e le scadenze si collegano qui.
3. **Finanze**.
4. **Progetti**.
5. **Note**.
6. **Sport e salute**.
7. **Domotica**.
8. Alla fine: notifiche, assistente AI e app per iPhone per Apple Salute.

---

## 5. Cose da sapere

- **Costi**: zero. Google Drive (15 GB gratuiti), Google Cloud per l'accesso e GitHub Pages non costano nulla per il vostro uso.
  - Si pagherebbe solo per l'AI (lettura fatture, foto dei piatti, chat): pochi euro al mese, secondo quanto la usate.
  - L'account Apple Developer da 99 $ all'anno serve solo se un giorno vorrete un'app per iPhone su TestFlight o sull'App Store.
- **Ritardo**: Google Drive non avvisa l'app quando qualcosa cambia, quindi ogni dispositivo controlla ogni 10 secondi.
  Una modifica arriva sugli altri dispositivi in pochi secondi, non istantaneamente.
- **Accesso a Google su iPhone**: dura un'ora; quando riapri l'app scaduta si rinnova da solo, di solito senza toccare nulla.
  Se Google chiede un tuo intervento compare "Accedi di nuovo", e i dati restano comunque sul telefono.
- **Accesso a Google sul Mac**: resta collegato. Se l'app Google resta "in test", Google chiede di riaccedere ogni 7 giorni; pubblicandola non succede.
- **Funzioni future che lavorano da sole**: lettura delle fatture da Gmail, notifiche e riepilogo del mattino hanno bisogno di qualcosa sempre acceso.
  Senza server le faremo dal dispositivo quando l'app è aperta (soprattutto il Mac), oppure con un servizio gratuito da aggiungere più avanti. Lo decideremo sezione per sezione.
- **Il nome "Hub" è provvisorio** e si cambia facilmente.
