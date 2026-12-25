#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }

      // Do not inject a separate logo into the app window.
      // The existing ECO CONNECT in-app branding remains untouched.
      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("error while building tauri application");
}
