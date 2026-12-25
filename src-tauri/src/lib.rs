use tauri::Manager;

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

      // Apply the bundled high-quality app icon to the native desktop window.
      // The ECO CONNECT in-app logo remains unchanged.
      #[cfg(desktop)]
      if let Some(window) = app.get_webview_window("main") {
        let window_icon = tauri::image::Image::from_app_icon_resource(128)?;
        window.set_icon(window_icon)?;
      }

      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("error while building tauri application");
}
