# Hub

Un'unica app per lavoro, progetti, finanze, calendario, note, domotica e salute.
Ogni utente ha il proprio account e i propri dati, sincronizzati in tempo reale tra i suoi dispositivi:
web app (anche installata su iPhone) e app per Mac (Apple Silicon e Intel).

## Come è fatta

| Parte | Tecnologia | Perché |
| --- | --- | --- |
| Interfaccia | React + TypeScript + Vite | Un solo codice per web, iPhone e Mac |
| Dati sul dispositivo | IndexedDB (Dexie) | L'app funziona tutta anche offline |
| Server | Supabase (Postgres, Auth, Realtime) | Gratuito per iniziare, open source, si può spostare su un server proprio |
| Sincronizzazione | Motore incluso nel progetto (`src/sync/engine.ts`) | Coda delle modifiche offline, aggiornamenti in tempo reale, vince la modifica più recente |
| Accesso | Passkey (Face ID / Touch ID) + codice via email | Niente password |
| iPhone | Web app installabile (PWA) | Si aggiunge alla schermata Home da Safari |
| Mac | Tauri (app universale .dmg) | App nativa leggera (~10 MB) con gli stessi file della web app |

### Privacy dei dati
Ogni tabella del database ha una regola di sicurezza (RLS) per cui ognuno legge e scrive **solo** le proprie righe.
Anche sul dispositivo ogni account ha un database locale separato.

### Struttura

```
src/
  auth/        accesso (passkey, codice email, accesso dell'app Mac tramite browser)
  db/          database locale e funzioni di scrittura (saveRow, patchRow, deleteRow)
  sync/        motore di sincronizzazione
  sections/    le sezioni dell'app (home, impostazioni, segnaposto per le altre)
  i18n/        testi in italiano e inglese
  ui/          componenti comuni (struttura, pannelli, icone)
supabase/
  migrations/  schema del database
  templates/   email con il codice di accesso
src-tauri/     app per Mac
tests/         prove automatiche su browser (Mac e iPhone simulati)
```

## Avviare in locale

Servono Node 22 e Docker.

```bash
npm install
npm run db:start      # Supabase locale (la prima volta scarica le immagini Docker)
npm run dev           # http://localhost:5173
```

Il file `.env.local` punta già a Supabase locale. Le email con il codice si leggono su http://127.0.0.1:54324.

Senza Supabase (variabili vuote in `.env.local`) l'app parte in **modalità locale**: tutto funziona, ma i dati restano su quel dispositivo.

### Prove automatiche

```bash
node tests/e2e.cjs                                         # Mac + iPhone: accesso, passkey, tempo reale, offline
npm run build && npx vite preview --port 4173 &
node tests/offline.cjs                                     # app ricaricata senza rete
```

## Mettere online (cloud gratuito)

1. **Supabase**: crea un progetto su supabase.com (regione Europa).
   - Collega il progetto e carica lo schema: `npx supabase login`, `npx supabase link`, `npx supabase db push`.
   - *Authentication → Sign In / Providers*: attiva **Passkey** e imposta come *Relying Party ID* il dominio della web app (es. `hub.vercel.app`).
   - *Authentication → Emails*: incolla il modello `supabase/templates/code.html` in **Magic Link** e **Confirm signup** (così arriva il codice a 6 cifre).
   - *Authentication → URL Configuration*: imposta il *Site URL* della web app.
   - Per l'invio delle email in produzione conviene un SMTP (ad es. Resend, piano gratuito): il server email incluso in Supabase ha limiti molto bassi.
2. **Web app su Vercel**: importa il repository su vercel.com e imposta le variabili `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (la chiave *publishable*) e `VITE_WEB_URL`.
3. **iPhone**: apri la web app in Safari → Condividi → *Aggiungi alla schermata Home*.
4. **Mac**: su GitHub, in *Settings → Secrets and variables → Actions → Variables*, aggiungi le stesse tre variabili, poi avvia *Actions → Mac app → Run workflow*. Il file `.dmg` universale si scarica dagli *Artifacts*.
   L'app non è firmata con un account Apple Developer: al primo avvio fai clic destro sull'app → *Apri*, oppure esegui `xattr -dr com.apple.quarantine /Applications/Hub.app`.

## Aggiungere una sezione

1. Nuova tabella in una migrazione SQL, chiamando `select public.enable_sync('public.nome_tabella');` (crea le regole di sicurezza, la sincronizzazione e il tempo reale).
2. Aggiungi la tabella a `SYNCED_TABLES` e a una nuova `version()` in `src/db/schema.ts`.
3. Scrivi solo con `saveRow` / `patchRow` / `deleteRow` (`src/db/repo.ts`) e leggi con `useLiveQuery`: offline e sincronizzazione sono automatici.
4. Collega la pagina in `src/App.tsx` (al posto del segnaposto) e, se serve, una fonte per l'Agenda della Home (`agendaSources` in `src/sections/home/widgets.tsx`).

## Piano di sviluppo

- [x] **Base**: accesso, sincronizzazione, offline, Home con widget, impostazioni, italiano/inglese, app per Mac
- [ ] Lavoro: clienti, commesse, ore (timer), fatture (PDF allegato), guadagni, stima tasse per regime, attività con Kanban
- [ ] Progetti personali: progetti con attività, Kanban, budget collegato a Finanze
- [ ] Finanze: movimenti, budget, conti e patrimonio, abbonamenti, import CSV, lettura fatture (Gmail, inoltro, PDF/foto) con conferma
- [ ] Calendario: Google, iCloud e Outlook, viste giorno/settimana/mese, agenda unificata, time blocking, promemoria
- [ ] Note e documenti: editor ricco, cartelle e tag, archivio documenti con scadenze, collegamenti
- [ ] Domotica: Home Assistant (dispositivi, scene, sensori, telecamere)
- [ ] Sport e salute: allenamenti, misure, alimentazione (codice a barre, foto con AI, piano), visite; Strava/Garmin
- [ ] Notifiche push, riepilogo giornaliero, assistente AI in chat
- [ ] App per iPhone dedicata ad Apple Salute
