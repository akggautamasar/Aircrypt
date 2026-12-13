use std::collections::BTreeMap;
use tauri::{plugin::PluginHandle, Manager, Wry};

struct Writer(PluginHandle<Wry>);

#[tauri::command]
async fn publish_copy(
    window: tauri::WebviewWindow,
    state: tauri::State<'_, Writer>,
    encoded: String,
    digest: String,
    folder: bool,
) -> Result<String, String> {
    if window.label() != "main" || !(60..=11_184_812).contains(&encoded.len()) || digest.len() != 44 {
        return Err("Invalid copy request".into());
    }
    let payload = BTreeMap::from([("encoded", encoded), ("digest", digest)]);
    let command = if folder { "chooseFolder" } else { "publish" };
    state.0.run_mobile_plugin_async(command, payload)
        .await.map_err(|_| "Encrypted copy could not be confirmed".to_owned())
}

pub fn install(builder: tauri::Builder<Wry>) -> tauri::Builder<Wry> {
    let plugin = tauri::plugin::Builder::<Wry, ()>::new("copies")
        .setup(|app, api| {
            let handle = api.register_android_plugin("com.aircrypt.editor", "CopyPlugin")?;
            app.manage(Writer(handle));
            Ok(())
        })
        .build();
    builder.plugin(plugin).invoke_handler(tauri::generate_handler![publish_copy])
}
