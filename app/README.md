# AirCrypt graphical applications — development preview

This Tauri 2 / Rust shell packages the same offline HTML vault engine, without replacing its cryptographic implementation. It is not a native block-device mount, a new cryptographic library, or a production release. Use disposable data only.

## Desktop
Windows x64, Linux x64 and Apple Silicon are build targets. Create, unlock, inspect, edit, resize and verify AIRCRYPT1–4 vaults on compatible WebViews using the shared UI. Native Save As streams to an exclusively created new file selected by the user; it refuses existing files rather than overwriting them. Reopen and manually verify every new encrypted copy. On error a partial new file can remain. Explicit plaintext export is supported but may leave traces. The source is not deliberately modified. Actual WebView file selection and native dialogs must be tested on all target OSes.

## Android
The first arm64 debug APK is a **read-only preview**: select a test vault, unlock, view and verify. Save, export and editing controls are restricted pending document-provider testing. Backgrounding requests a lock, deferred until an active operation ends; this does not guarantee memory clearing. File selection, preview behavior, Android Web Crypto and lifecycle must be verified on a real device. No broad storage grants or file IPC capability are provided. AIRCRYPT3/4 need worker and WebAssembly support, unverified on Android. No VeraCrypt .hc compatibility. No Play Store signing.

## Build from source
Install Node 22+, Rust stable and [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/). From app/:
```sh
npm install
npm test
npm run tauri -- icon icon.svg
npm run tauri -- build
```
For Android, install Android SDK, NDK and JDK and Rust aarch64-linux-android target. On Linux/macOS:
```sh
export AIRCRYPT_APP_TARGET=android
npm run prepare
npm run tauri -- android init --ci
npm run tauri -- icon icon.svg
npm run tauri -- android build --debug --apk --target aarch64
```
CI builds preview artifacts; a successful build does not prove device compatibility. The CI workflow does not create public releases. Desktop installers are not production signed. Review and commit dependency lockfiles before a release.

## Manual acceptance gates
- Desktop: fresh install, offline self-test, file picker, create/save/reopen/verify, wrong password, no overwrite on existing path, cancellation, full disk, USB removal.
- Android: installation, local file selection (including USB OTG if offered by provider), correct/wrong password, verify, preview, background lock, no write/export.
- Both: offline traffic check, untrusted vault names, multi-chunk archive, memory measurement and independent review.

## Android CI troubleshooting
The workflow explicitly provisions Android command-line tools with setup-android before invoking sdkmanager. The NDK path is checked before the build. The first preview build failed before compilation because sdkmanager was missing; a successful SDK setup alone does not confirm APK generation or device compatibility.

The app UI integration harness (`node tests/ui.cjs` after installing Playwright 1.51.1 and Chromium) tests the generated desktop and Android interfaces with network requests blocked. It uses a mocked native save bridge and checks the resulting archive through the existing native reader. It also exercises the mobile read-only controls and simulated background locking. These checks are not real device or real IPC tests.

Desktop Save As deliberately retains the current working session's dirty state until a new copy is opened; confirm the discard prompt only after saving the new file. The app UI regression test verifies that cancelling the prompt preserves the session and accepting it locks the vault.

## Preview downloads and portable Windows GUI
New app workflow artifacts contain installers, README, SECURITY, BUILD.txt (source commit and target), and SHA256SUMS.txt. Windows additionally includes aircrypt-app.exe as an installer-free preview. It still requires the Microsoft WebView2 runtime and compatible Windows policies; it is not a dependency-free executable or verified USB-portable build. Test from a removable drive and on a clean Windows machine before relying on it. Extract the ZIP first. Compare the installer or APK hash with the manifest obtained from a trusted workflow; hashes detect corruption, not publisher authenticity. On Windows use `Get-FileHash .\aircrypt-app.exe -Algorithm SHA256` (PowerShell); Linux use `sha256sum -c SHA256SUMS.txt`; macOS use `shasum -a 256 -c SHA256SUMS.txt`. Android debug APKs are not production-signed and device installation is unverified.

## Android Editor • separate debug APK

This variant uses package com.aircrypt.editor, alongside the original read-only APK. Android 10+ ARM64 only. Use disposable data. Choose a small dynamic or fixed vault. Imports use the system picker and must finish within 60 seconds. Folder selection depends on WebView support. The limit is 8 MiB including encryption overhead. Leave memory for multiple encrypted copies during transfer.

**Save encrypted copy** and **Backup encrypted copy** each publish a new file in Downloads/AirCrypt. The UI authenticates the complete encrypted output. The Android writer checks the transfer digest, synchronizes a pending MediaStore item, reopens it, compares every byte by SHA-256 and requests publication. Backup keeps unsaved edits marked. The app continues from an in-memory copy after Save. Lock, reopen from Downloads and verify before moving it. Use **Save to USB or folder** to choose a mounted drive subfolder through the Android system picker. Confirm within 60 seconds. Wait for verification, reopen the new file and verify it again before ejecting. An interruption may leave a partial new file. No source replacement or plaintext export. Older copies retain old credentials.

Interrupted saves can leave pending items. Check Downloads before retrying after an uncertain result. Backgrounding normally locks, with a bounded exception during import and deferred locking during active operations. Keep a verified independent copy. Device testing is outstanding.
