# Hub: riepilogo del progetto

*Aggiornato al 14 dicembre 2026*

## 1. L'idea

Un'unica app personale che riunisce lavoro, progetti, finanze, calendario, note, domotica e salute.
Due persone usano **la stessa app**, ma ognuna con **il proprio account e i propri dati**: niente viene condiviso.
I dati di ciascuno si sincronizzano **in tempo reale** tra i suoi dispositivi:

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
- **Accesso**: passkey con Face ID o Touch ID. Il codice via email serve per il primo accesso e come emergenza.
- **Offline**: tutto funziona senza rete.
- **Notifiche**: scadenze e promemoria, soldi, casa, e un riepilogo al mattino e alla sera.
- **Assistente AI in chat**: risponde sui tuoi dati e può anche fare cose nell'app.
- **Stile Apple**, con tema chiaro e scuro.
- **Lingue**: italiano e inglese.
- **Server**: si parte con il cloud gratuito (Supabase e Vercel). Tutti gli strumenti sono open source, quindi in futuro si può passare a un server di casa.

---

## 3. Cosa è già fatto: la base

| Parte | Stato |
| --- | --- |
| Accesso con passkey e codice via email | ✅ Funziona e l'ho provato |
| Proposta di creare la passkey dopo il primo accesso | ✅ Provato |
| Sincronizzazione in tempo reale tra dispositivi | ✅ Provato: circa 1–1,5 secondi |
| Uso offline e invio delle modifiche al ritorno della rete | ✅ Provato |
| App riaperta senza rete, con l'utente che resta connesso | ✅ Provato |
| Dati separati per ogni utente (regole di sicurezza nel database) | ✅ |
| Home con widget: data e ora, agenda, appunto rapido, sincronizzazione | ✅ Provato |
| Impostazioni: lingua, tema, passkey, stato della sincronizzazione | ✅ Provato |
| Italiano e inglese | ✅ |
| Struttura: barra laterale su Mac, barra in basso su iPhone | ✅ |
| Web app installabile su iPhone | ✅ |
| App per Mac (Tauri) | ⚠️ Il codice compila, ma il `.dmg` va creato su un Mac, quindi tramite GitHub |
| Passkey dentro l'app Mac (si usano tramite il browser) | ⚠️ Scritto ma non provato su un Mac vero |
| Le 7 sezioni | ⏳ Per ora pagine "In arrivo" |

Le prove le ho fatte qui, con il server in locale, simulando un Mac e un iPhone.
L'app non è ancora online.

### Come è costruita, in breve
- **Un solo codice** per web, iPhone e Mac (React e TypeScript).
- **I dati stanno prima sul dispositivo** (IndexedDB) e poi vanno al server (Supabase). Per questo l'app è veloce e funziona offline.
- **Conflitti**: se la stessa cosa viene modificata su due dispositivi, vince la modifica più recente.
- **Nuove sezioni**: ognuna si aggiunge seguendo uno schema fisso, e sincronizzazione e offline funzionano già da soli. I dettagli tecnici sono nel `README.md`.

---

## 4. Cosa serve fare adesso

### Passo 1: mettere il codice su GitHub (tu, 2 minuti)
Il progetto per ora esiste solo in questa sessione di lavoro. Nel file `hub.zip` trovi una copia completa.

1. Vai su github.com e crea un repository **privato e vuoto**, ad esempio `hub`, senza README.
2. Scrivimi il nome: lo collego e carico il progetto.

### Passo 2: server gratuito Supabase (tu crei l'account, io ti guido)
1. Crea un account su supabase.com e un nuovo progetto, in una regione europea.
2. Mi servono l'**URL del progetto** e la **chiave publishable**. La chiave publishable non è segreta, perché va comunque dentro l'app.
3. Poi faccio io, oppure ti guido passo passo:
   - caricare lo schema del database;
   - attivare le passkey;
   - impostare l'email con il codice;
   - impostare gli indirizzi della web app.
4. Consigliato: un account gratuito su **Resend** per inviare le email del codice in modo affidabile. Il servizio email di prova di Supabase ha limiti molto bassi.

### Passo 3: mettere online la web app (tu, 5 minuti)
1. Crea un account su vercel.com e collega il repository GitHub.
2. Inserisci tre impostazioni: l'URL e la chiave di Supabase, e l'indirizzo della web app.
3. Ottieni un indirizzo tipo `hub-xxx.vercel.app`, oppure un dominio tuo.

### Passo 4: installare l'app sui dispositivi
- **iPhone**: apri l'indirizzo in Safari → Condividi → *Aggiungi alla schermata Home*.
- **Mac**: su GitHub avvii la build automatica (*Actions → Mac app*) e scarichi il `.dmg`. La prima volta apri l'app con clic destro → *Apri*, perché non è firmata con un account Apple Developer.
- **Il tuo amico**: usa gli stessi indirizzi e si crea il suo account con la sua email. I suoi dati restano separati dai tuoi.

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

- **Costi**: si parte da zero euro. Potrebbero diventare a pagamento in tre casi:
  - lo spazio per i file supera 1 GB (PDF, foto, documenti): Supabase Pro costa circa 25 $ al mese, oppure si passa al server di casa;
  - l'uso dell'AI per leggere le fatture, analizzare le foto dei piatti e far funzionare la chat: pochi euro al mese, secondo quanto la usate;
  - l'account Apple Developer da 99 $ all'anno: solo se un giorno vorrete un'app per iPhone su TestFlight o sull'App Store.
- **Gmail**: un'app non verificata da Google chiede di ricollegare Gmail circa ogni 7 giorni. L'inoltro delle fatture a un indirizzo dedicato non ha questo problema.
- **Il nome "Hub" è provvisorio** e si cambia facilmente.
