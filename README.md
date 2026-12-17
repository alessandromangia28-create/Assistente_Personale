# Hub

Un'unica app per lavoro, progetti, finanze, calendario, note, domotica e salute.
Ogni utente ha il proprio account Google e i propri dati, salvati nel suo Google Drive e sincronizzati tra i suoi dispositivi:
web app (anche installata su iPhone) e app per Mac (Apple Silicon e Intel).

## Come è fatta

| Parte | Tecnologia | Perché |
| --- | --- | --- |
| Interfaccia | React + TypeScript + Vite | Un solo codice per web, iPhone e Mac |
| Dati sul dispositivo | IndexedDB (Dexie) | L'app funziona tutta anche offline |
| Archivio e sincronizzazione | **Google Drive** dell'utente (cartella nascosta dell'app) | I dati restano nel tuo account Google, gratis |
| Accesso | "Accedi con Google" | Nessuna password nuova; passkey e verifica in due passaggi sono quelle del tuo account Google |
| Pubblicazione | **GitHub Pages** | La web app si apre da un indirizzo GitHub; nessun server |
| iPhone | Web app installabile (PWA) | Si aggiunge alla schermata Home da Safari |
| Mac | Tauri (app universale .dmg) | App nativa leggera (~10 MB) con gli stessi file della web app |

### Come funziona la sincronizzazione (`src/sync/engine.ts`)
- L'app legge e scrive sempre il database locale; le modifiche finiscono in una coda.
- Ogni invio crea un piccolo file `batch-….json` nella cartella nascosta dell'app su Drive (permesso `drive.appdata`:
  l'app non vede gli altri file del tuo Drive). Ogni dispositivo crea solo file nuovi, quindi non si sovrascrivono a vicenda.
- Ogni 10 secondi (e quando riapri l'app) ogni dispositivo scarica i file nuovi. Conflitti: vince la modifica più recente.
- Oltre 30 file, un dispositivo li riunisce in un'istantanea `snapshot-….json` ed elimina quelli inclusi.
- Se l'accesso a Google scade, i dati restano sul dispositivo e compare "Accedi di nuovo".

### Accesso a Google senza server (`src/google/auth.ts`)
- **Web app / iPhone**: flusso "solo browser". Google concede l'accesso per un'ora; quando riapri l'app scaduta,
  l'app passa da Google e torna indietro da sola (`prompt=none`). Se Google chiede un tuo intervento, compare "Accedi di nuovo".
- **App Mac**: client "App desktop" con PKCE e risposta su `http://127.0.0.1`. Riceve un refresh token e resta collegata.
  Per i client desktop Google non considera riservato il client secret: viene inserito solo nella build per Mac.

### Privacy
Ogni persona usa il proprio account Google: i dati stanno nel **suo** Drive. Anche sul dispositivo ogni account ha un database locale separato.

### Struttura

```
src/
  auth/        accesso con Google e avviso di accesso scaduto
  google/      OAuth (auth.ts) e Google Drive (drive.ts)
  db/          database locale e funzioni di scrittura (saveRow, patchRow, deleteRow)
  sync/        motore di sincronizzazione su Drive
  sections/    le sezioni dell'app (home, impostazioni, segnaposto per le altre)
  i18n/        testi in italiano e inglese
  ui/          componenti comuni (struttura, pannelli, icone)
src-tauri/     app per Mac
tests/         prove automatiche (Google e Drive simulati)
```

## Avviare in locale

Serve Node 22.

```bash
npm install
npm run dev           # http://localhost:5173
```

Copia `.env.example` in `.env.local`. Senza `VITE_GOOGLE_CLIENT_ID` l'app parte in **modalità locale** (dati solo su quel dispositivo).
Con il Client ID di Google (vedi sotto) l'accesso e la sincronizzazione funzionano anche in locale.

### Prove automatiche

```bash
node tests/e2e.cjs        # Mac + iPhone con Google e Drive simulati (serve npm run dev)

# Come su GitHub Pages, con l'app riaperta senza rete:
VITE_BASE=/Assistente_Personale/ npm run build
VITE_BASE=/Assistente_Personale/ npx vite preview --port 4173 &
APP_URL=http://localhost:4173/Assistente_Personale/ OFFLINE_RELOAD=1 node tests/e2e.cjs
```

## Mettere online (gratis)

Indirizzo della web app: **https://alessandromangia28-create.github.io/Assistente_Personale/**

### 1. GitHub (una volta sola)
1. *Settings → General → Danger Zone → Change visibility* → **Public**
   (GitHub Pages è gratis solo per i repository pubblici; nel codice non ci sono chiavi né dati).
2. *Settings → Pages → Build and deployment → Source*: **GitHub Actions**.

### 2. Google Cloud (una volta sola, ~10 minuti)
1. https://console.cloud.google.com → crea un progetto (es. "Hub").
2. *API e servizi → Libreria* → **Google Drive API** → *Abilita*.
3. *Google Auth Platform* (schermata di consenso OAuth) → *Inizia*: nome app "Hub", la tua email, pubblico **Esterno**.
4. *Accesso ai dati* → *Aggiungi ambiti* → `.../auth/drive.appdata` → *Salva*.
5. *Pubblico* → aggiungi la tua email e quella del tuo amico come **utenti di test**.
   Quando tutto funziona, premi *Pubblica app*: `drive.appdata` è un permesso "non sensibile" e di norma non serve la verifica.
6. *Client* → *Crea client* → **Applicazione web** (web app e iPhone):
   - Origini JavaScript autorizzate: `https://alessandromangia28-create.github.io`, `http://localhost:5173`, `http://localhost:4173`
   - URI di reindirizzamento autorizzati: `https://alessandromangia28-create.github.io/Assistente_Personale/auth/callback`,
     `http://localhost:5173/auth/callback`, `http://localhost:4173/Assistente_Personale/auth/callback`
7. *Client* → *Crea client* → **App desktop** (app Mac): nessun indirizzo da inserire.

### 3. Variabili su GitHub
*Settings → Secrets and variables → Actions*:
- scheda **Variables**: `VITE_GOOGLE_CLIENT_ID` (client web), `VITE_GOOGLE_DESKTOP_CLIENT_ID` (client desktop)
- scheda **Secrets**: `VITE_GOOGLE_DESKTOP_CLIENT_SECRET` (client secret del client desktop) e
  `TAURI_SIGNING_PRIVATE_KEY` (chiave privata per firmare gli aggiornamenti dell'app Mac)

Poi *Actions → Web app (GitHub Pages) → Run workflow* (dopo, si aggiorna da solo a ogni modifica di `main`).

### 4. Dispositivi
- **iPhone**: apri l'indirizzo in Safari → Condividi → *Aggiungi alla schermata Home*.
- **Mac**: scarica il `.dmg` dall'ultima *Release* del repository (o dagli *Artifacts* di *Actions → Mac app*).
  Dopo la prima installazione l'app si aggiorna da sola.
  L'app non è firmata con un account Apple Developer: al primo avvio clic destro → *Apri*.
  L'accesso a Google dall'app Mac apre il browser; al termine si torna all'app.

## Aggiornamenti automatici

- **Web app / iPhone** (`src/update/webUpdate.ts`): ogni pubblicazione su GitHub Pages scrive `version.json`
  con l'impronta del commit. All'avvio (schermata "Controllo aggiornamenti…"), quando torni nell'app e ogni
  5 minuti l'app la confronta con la propria: se è diversa, il service worker scarica la nuova versione,
  elimina la cache della vecchia e la pagina si ricarica (mai mentre stai scrivendo). Offline l'app si apre subito.
- **Mac** (`src/update/desktopUpdate.ts`, plugin updater di Tauri): ogni build di `main` diventa una Release
  `v0.1.<numero>` con `latest.json`. All'avvio e ogni 5 minuti l'app la cerca, la scarica, sostituisce
  la versione installata e si riavvia. Gli aggiornamenti sono firmati: la chiave pubblica è in
  `src-tauri/tauri.conf.json`, quella privata va nel segreto GitHub **`TAURI_SIGNING_PRIVATE_KEY`**.
  Senza quel segreto la build per Mac funziona lo stesso, ma senza aggiornamenti automatici.
- Prova: `node tests/update.cjs` (pubblica tre versioni in sequenza e verifica l'aggiornamento).

## Aggiungere una sezione

1. Aggiungi la tabella a `SYNCED_TABLES` e a una nuova `version()` in `src/db/schema.ts` (con gli indici che servono).
2. Scrivi solo con `saveRow` / `patchRow` / `deleteRow` (`src/db/repo.ts`) e leggi con `useLiveQuery`: offline e sincronizzazione sono automatici.
3. Collega la pagina in `src/App.tsx` (al posto del segnaposto) e, se serve, una fonte per l'Agenda della Home (`agendaSources` in `src/sections/home/widgets.tsx`).

## Piano di sviluppo

- [x] **Base**: accesso con Google, sincronizzazione su Google Drive, offline, Home con widget, impostazioni, italiano/inglese, app per Mac
- [ ] Lavoro: clienti, commesse, ore (timer), fatture (PDF allegato), guadagni, stima tasse per regime, attività con Kanban
- [ ] Progetti personali: progetti con attività, Kanban, budget collegato a Finanze
- [ ] Finanze: movimenti, budget, conti e patrimonio, abbonamenti, import CSV, lettura fatture (Gmail, inoltro, PDF/foto) con conferma
- [ ] Calendario: Google, iCloud e Outlook, viste giorno/settimana/mese, agenda unificata, time blocking, promemoria
- [ ] Note e documenti: editor ricco, cartelle e tag, archivio documenti con scadenze, collegamenti
- [ ] Domotica: Home Assistant (dispositivi, scene, sensori, telecamere)
- [ ] Sport e salute: allenamenti, misure, alimentazione (codice a barre, foto con AI, piano), visite; Strava/Garmin
- [ ] Notifiche push, riepilogo giornaliero, assistente AI in chat
- [ ] App per iPhone dedicata ad Apple Salute
