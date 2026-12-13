fn main() {
    println!("cargo:rustc-check-cfg=cfg(aircrypt_editor)");
    println!("cargo:rerun-if-changed=tauri.conf.json");
    // Gradle may not inherit the outer npm environment. Use the same
    // generated identity for native code selection and the Android package.
    let config = std::fs::read_to_string("tauri.conf.json").expect("missing Tauri configuration");
    if config.contains("\"identifier\": \"com.aircrypt.editor\"") {
        println!("cargo:rustc-cfg=aircrypt_editor");
    }
    tauri_build::build()
}
