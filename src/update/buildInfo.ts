/** Impronta di questa versione dell'app (commit di GitHub o "dev"), scritta anche in version.json. */
export const BUILD_ID: string = __BUILD_ID__
export const APP_VERSION: string = __APP_VERSION__

/** true se sto girando da una build pubblicata (non dal server di sviluppo). */
export const isPublishedBuild = BUILD_ID !== 'dev'
