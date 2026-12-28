use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .plugin(tauri_plugin_updater::Builder::new().build())
    .plugin(tauri_plugin_process::init())
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }

      // Keep the high-quality executable/desktop icon, but remove the
      // duplicated application icon from the Windows title bar.
      #[cfg(target_os = "windows")]
      {
        use windows::Win32::{
          Foundation::{LPARAM, WPARAM},
          UI::WindowsAndMessaging::{
            GetWindowLongPtrW, SendMessageW, SetWindowLongPtrW, SetWindowPos,
            GWL_EXSTYLE, ICON_BIG, ICON_SMALL, SWP_FRAMECHANGED, SWP_NOMOVE,
            SWP_NOZORDER, SWP_NOSIZE, WM_SETICON, WS_EX_DLGMODALFRAME,
          },
        };

        if let Some(window) = app.get_webview_window("main") {
          let hwnd = window.hwnd()?;
          unsafe {
            let style = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
            let _ = SetWindowLongPtrW(
              hwnd,
              GWL_EXSTYLE,
              style | WS_EX_DLGMODALFRAME.0 as isize,
            );
            let _ = SendMessageW(
              hwnd,
              WM_SETICON,
              Some(WPARAM(ICON_SMALL as usize)),
              Some(LPARAM(0)),
            );
            let _ = SendMessageW(
              hwnd,
              WM_SETICON,
              Some(WPARAM(ICON_BIG as usize)),
              Some(LPARAM(0)),
            );
            let _ = SetWindowPos(
              hwnd,
              None,
              0,
              0,
              0,
              0,
              SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_FRAMECHANGED,
            );
          }
        }
      }

      // Existing in-app branding and logo remain untouched.
      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("error while building tauri application");
}
