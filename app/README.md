# AirCrypt graphical applications — development preview

This Tauri 2 / Rust shell packages the same offline HTML vault engine, without replacing its cryptographic implementation. It is not a native block-device mount, a new cryptographic library, or a production release. Use disposable data only.

## Desktop
Windows x64, Linux x64 and Apple Silicon are build targets. Create, unlock, inspect, edit, resize and verify AIRCRYPT1/2 vaults using the shared UI. Native Save As streams to an exclusively created new file selected by the user; it refuses existing files rather than overwriting them. Reopen and manually verify every new encrypted copy. On error a partial new file can remain. Explicit plaintext export is supported but may leave traces. The source is not deliberately modified. Actual WebView file selection and native dialogs must be tested on all target OSes.

## Android
The first arm64 debug APK is a **read-only preview**: select a test vault, unlock, view and verify. Save, export and editing controls are restricted pending document-provider testing. Backgrounding requests a lock, deferred until an active operation ends; this does not guarantee memory clearing. File selection, preview behavior, Android Web Crypto and lifecycle must be verified on a real device. No broad storage grants or file IPC capability are provided. No AIRCRYPT3/4 or VeraCrypt .hc compatibility. No Play Store signing.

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
