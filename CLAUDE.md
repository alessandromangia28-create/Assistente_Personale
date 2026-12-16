# Istruzioni per Claude

## Git e GitHub
- Quando un lavoro è finito e provato, **uniscilo tu su `main`** e pubblicalo (push), senza chiedere conferma:
  il proprietario del progetto ha chiesto di fare sempre così.
- Prima di unire, controlla che compilazione e prove passino (`npm run build`, `npm run lint`, `npm run test:api`,
  e le prove in `tests/` quando tocchi sincronizzazione o accesso).

## Lingua
- Scrivi a chi usa il progetto in italiano. Testi dell'app sempre in italiano e inglese (`src/i18n`).

## Riferimenti
- `RIEPILOGO.md`: decisioni prese e prossimi passi (aggiornalo quando cambia qualcosa di importante).
- `README.md`: architettura, configurazione di Google Cloud, Vercel e app Mac.
