#[cfg(all(target_os = "android", aircrypt_editor))]
mod copies;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();
    #[cfg(all(target_os = "android", aircrypt_editor))]
    let builder = copies::install(builder);
    let builder = builder
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init());
    builder.run(tauri::generate_context!()).expect("AirCrypt application failed");
}
