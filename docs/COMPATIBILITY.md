# Preview compatibility

| Environment | Intended capabilities | Evidence and restrictions |
|---|---|---|
| Chromium desktop | Local HTML, files, folders, previews and encrypted downloads | Automated Linux Chromium round trips. Direct save and device availability depend on APIs and permissions. |
| Edge, Chrome for Android, Firefox, Safari | Local file access where Web Crypto is available | Unverified. Fallback download limit 256 MiB. Mobile OS may prevent local HTML execution. |
| Native CLI | Create, verify, resize, migrate, rekey, backup, restore, export, loopback read-only WebDAV | Node 22 supports AIRCRYPT1/2. Use Node 26 for all formats. Standalone targets Windows and Linux x64, macOS arm64. |
| Tauri desktop | New-path Save As and manual verification | Windows x64 needs WebView2, Linux x64 needs WebKitGTK, macOS arm64 uses system WebKit. Actual IPC and WebViews await device acceptance. |
| Android arm64 | Read-only debug preview | Provider selection, background behavior and USB OTG unverified. No export or writes. |
| Android Editor arm64 | Separate Android 10+ debug build. New encrypted Downloads copies up to 8 MiB. | Simulated bridge tests. Device acceptance outstanding. System folder picker for mounted storage. Physical OTG unverified. No plaintext export. |
| Windows/Linux ARM64, Intel Mac, Android x64, iOS apps | No validated binary in this matrix | Unsupported until built and tested. |

AIRCRYPT3/4 on the web require WebAssembly, blob workers, and headroom beyond the 64 MiB KDF allocation. A failed derivation never selects PBKDF2 automatically. Fixed capacity ranges from 1 MiB to 64 GiB, subject to device and output limits. No edition mounts .aircrypt as a native drive or reads .hc.
