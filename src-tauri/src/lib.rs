#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    // Piccolo server locale che riceve la risposta di Google dopo l'accesso (http://127.0.0.1:53682).
    .plugin(tauri_plugin_oauth::init())
    // Richieste a Google per i token, fatte dal lato Rust (senza limiti CORS).
    .plugin(tauri_plugin_http::init())
    // Aggiornamenti automatici: legge latest.json dall'ultima Release su GitHub e installa la nuova versione.
    .plugin(tauri_plugin_updater::Builder::new().build())
    // Riavvio dell'app dopo l'aggiornamento.
    .plugin(tauri_plugin_process::init())
    .plugin(tauri_plugin_opener::init())
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("errore all'avvio dell'app Hub");
}
