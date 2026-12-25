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

      // Apply the same high-quality desktop icon to the native window title bar.
      // This does not change the logo displayed inside the ECO CONNECT interface.
      #[cfg(desktop)]
      if let Some(window) = app.get_webview_window("main") {
        let window_icon =
          tauri::image::Image::from_bytes(include_bytes!("../icons/128x128.png"))?;
        window.set_icon(window_icon)?;
      }

      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("error while building tauri application");
}
