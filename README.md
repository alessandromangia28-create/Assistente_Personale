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
| Accesso | "Accedi con Google" (OAuth con PKCE) | Nessuna password nuova; passkey e verifica in due passaggi sono quelle del tuo account Google |
| Scambio token | Funzione Vercel `api/google-token.js` | Unico pezzo lato server: custodisce il "client secret" di Google, non salva nulla |
| iPhone | Web app installabile (PWA) | Si aggiunge alla schermata Home da Safari |
| Mac | Tauri (app universale .dmg) | App nativa leggera (~10 MB) con gli stessi file della web app |

### Come funziona la sincronizzazione (`src/sync/engine.ts`)
- L'app legge e scrive sempre il database locale; le modifiche finiscono in una coda.
- Ogni invio crea un piccolo file `batch-….json` nella cartella nascosta dell'app su Drive (permesso `drive.appdata`:
  l'app non vede gli altri file del tuo Drive). Ogni dispositivo crea solo file nuovi, quindi non si sovrascrivono a vicenda.
- Ogni 10 secondi (e quando riapri l'app) ogni dispositivo scarica i file nuovi. Conflitti: vince la modifica più recente.
- Oltre 30 file, un dispositivo li riunisce in un'istantanea `snapshot-….json` ed elimina quelli inclusi.
- Se l'accesso a Google scade, i dati restano sul dispositivo e compare "Accedi di nuovo".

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
api/           funzione Vercel per lo scambio dei token di Google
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
Con le credenziali di Google (vedi sotto) l'accesso e la sincronizzazione funzionano anche in locale.

### Prove automatiche

```bash
npm run test:api                                           # funzione di scambio token
node tests/e2e.cjs                                         # Mac + iPhone con Google e Drive simulati (serve npm run dev)
npm run build && npx vite preview --port 4173 &
APP_URL=http://localhost:4173 OFFLINE_RELOAD=1 node tests/e2e.cjs   # anche app riaperta senza rete
```

## Mettere online (gratis)

### 1. Google Cloud (una volta sola, ~10 minuti)
1. Vai su https://console.cloud.google.com → crea un progetto (es. "Hub").
2. *API e servizi → Libreria* → cerca **Google Drive API** → *Abilita*.
3. *Google Auth Platform* (schermata di consenso OAuth) → *Inizia*: nome app "Hub", la tua email, pubblico **Esterno**.
4. *Accesso ai dati* → *Aggiungi ambiti* → seleziona `.../auth/drive.appdata` → *Salva*.
5. *Pubblico*: aggiungi la tua email e quella del tuo amico come **utenti di test**.
   Con l'app "in test" Google chiede di riaccedere ogni 7 giorni: per evitarlo premi *Pubblica app*.
   `drive.appdata` è un permesso "non sensibile", quindi di norma non serve la verifica di Google
   (al primo accesso Google può comunque mostrare un avviso, perché l'app non ha un logo verificato).
6. *Client* → *Crea client* → tipo **Applicazione web**:
   - Origini JavaScript autorizzate: `https://TUO-DOMINIO`, `http://localhost:5173`
   - URI di reindirizzamento autorizzati: `https://TUO-DOMINIO/auth/callback`, `http://localhost:5173/auth/callback`,
     `http://localhost:53682/callback` (quest'ultimo serve all'app Mac)
7. Copia **ID client** e **Client secret**.

### 2. Web app su Vercel
Importa il repository su https://vercel.com e imposta le variabili d'ambiente:
`VITE_GOOGLE_CLIENT_ID` (ID client), `VITE_WEB_URL` (es. `https://hub-xxx.vercel.app`), `GOOGLE_CLIENT_SECRET` (client secret: resta sul server).
Poi torna su Google Cloud e aggiungi il dominio di Vercel nelle origini e negli URI di reindirizzamento.

### 3. Dispositivi
- **iPhone**: apri la web app in Safari → Condividi → *Aggiungi alla schermata Home*.
- **Mac**: su GitHub, *Settings → Secrets and variables → Actions → Variables*: aggiungi `VITE_GOOGLE_CLIENT_ID` e `VITE_WEB_URL`,
  poi *Actions → Mac app → Run workflow*. Il `.dmg` universale si scarica dagli *Artifacts*.
  L'app non è firmata con un account Apple Developer: al primo avvio clic destro → *Apri*.
  L'accesso a Google dall'app Mac apre il browser; al termine si torna all'app.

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
