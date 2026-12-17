# Istruzioni per Claude

## Git e GitHub
- Quando un lavoro è finito e provato, **uniscilo tu su `main`** e pubblicalo (push), senza chiedere conferma:
  il proprietario del progetto ha chiesto di fare sempre così.
- Prima di unire, controlla che compilazione e prove passino (`npm run build`, `npm run lint`,
  e `tests/e2e.cjs` quando tocchi sincronizzazione o accesso).

## Lingua
- Scrivi a chi usa il progetto in italiano. Testi dell'app sempre in italiano e inglese (`src/i18n`).

## Design
- Per grafica, animazioni e interazioni segui la skill `apple-design` (`.claude/skills/apple-design/SKILL.md`).

## Riferimenti
- `RIEPILOGO.md`: decisioni prese e prossimi passi (aggiornalo quando cambia qualcosa di importante).
- `README.md`: architettura, configurazione di Google Cloud, GitHub Pages e app Mac.

## Vincoli
- Nessun server: la web app è su GitHub Pages (sottocartella `/Assistente_Personale/`), i dati sul Google Drive di ciascun utente.
