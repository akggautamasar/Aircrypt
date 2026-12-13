# AirCrypt

**Plug in. Unlock. Access. Anywhere.**  
Made with ❤️ by Air.

AirCrypt is an experimental offline-first encrypted USB archive and native disk-encryption project. It has two deliberately distinct storage modes.

## Browser mode (preview 0.7)

1. Download `index.html` from this repository and rename it `Open-AirCrypt.html` if desired.
2. Open the trusted HTML copy in a modern browser. No network or installation is required if local-file Web Crypto is supported.
3. Choose a long unique password, optionally select a keyfile, confirm the password and create a vault.
4. Import files or folders and choose **Save encrypted copy**. Save the resulting .aircrypt file on the USB drive.
5. Keep the HTML and encrypted file on the USB. On another trusted computer, open the HTML, select the vault, enter its credentials and unlock.
6. Save changes under a new name, reopen and verify the new vault before deleting/replacing an older copy. Keep an independent backup.

Features implemented: password/keyfile credentials, encrypted names and folder structure, authenticated AES-256-GCM chunks, add/import/delete/rename, folder navigation, search, image/audio/video/text previews (PDF support depends on browser), plaintext export, encrypted copy backup, verification, credential rotation for new copies, inactivity lock. Desktop Chromium browsers with File System Access API can stream new output directly to user-chosen files. Other browsers use a bounded 256 MiB download fallback. Preview cap: 64 MiB. Choose dynamic size or a fixed capacity (1 MiB to 64 GiB), including a 3 GiB preset. Fixed archives reserve their full selected file length with authenticated padding. Direct saves are reopened and verified, and then become the current working copy; downloads require manual verification. A best-effort availability check locks the vault if a directly saved handle becomes unreadable or changes; this is not universal USB unplug detection. Fixed-size updates require room for a second full copy. FAT32 has a 4 GiB minus one byte maximum file size.

### Resize an existing vault

Unlock a vault, click **Resize vault**, then enter the desired capacity in MiB (3072 for 3 GiB; 0 for dynamic). AirCrypt rejects sizes that cannot contain the current files and authentication overhead. Save to a new file and verify it before deleting the original. Resizing re-encrypts the archive rather than changing it in place; enough free space for a separate copy is required. Both AIRCRYPT1 and AIRCRYPT2 remain compatible with the native CLI. **Verify integrity** now authenticates the entire original archive even after files are removed from the working copy.

## Standalone native executable (preview)

The Actions workflow builds separate Windows x64, Linux x64 and macOS arm64 single executables with Node.js 26's built-in SEA generator. The intended end-user experience requires no separately installed Node.js or npm packages. Download the matching artifact from a successful workflow run, extract it to a trusted location, and compare its SHA-256 checksum with the supplied manifest obtained from a trusted source. Run the executable from a terminal:

```sh
./aircrypt --help
./aircrypt self-test
./aircrypt list private.aircrypt
./aircrypt serve private.aircrypt
```

On Windows use `aircrypt.exe` (PowerShell: `./aircrypt.exe`). On Linux/macOS the executable bit may need to be restored with `chmod +x aircrypt` after extracting or copying. The self-test creates and removes only disposable sample files in the system temporary directory. Existing archives are unchanged and the native commands remain compatible with the browser format.

Build locally from trusted source using an official Node.js 26+ distribution: `node scripts/build-native.cjs`. No third-party bundler is required. Build output is in `dist-native/`; the executable must pass its embedded self-test before packaging. The runtime license and checksums accompany the executable. Windows builds are unsigned; macOS builds use an ad-hoc signature, not Developer ID signing or notarization. Do not bypass managed computer policies or security warnings. These are experimental CI artifacts, not a signed production release. Operating-system library requirements and executable permission policies still apply; Android and other CPU architectures are not included.

## Native AirCrypt CLI (preview)

When running directly from source with Node.js 22+ installed, open the very same browser-created .aircrypt vault from Windows, Linux or macOS. No npm dependencies. Passwords are entered through a masked interactive terminal, not command-line arguments.

```sh
node native/cli.cjs create ./my-files private.aircrypt --capacity-mib 3072
node native/cli.cjs resize private.aircrypt larger.aircrypt --capacity-mib 4096
node native/cli.cjs serve private.aircrypt
node native/cli.cjs list private.aircrypt
node native/cli.cjs verify private.aircrypt
node native/cli.cjs export private.aircrypt folder/file.pdf new-file.pdf --allow-plaintext
```

Native `resize` requires an explicit capacity in MiB (0 for dynamic). It authenticates the entire source and streams directly into a new encrypted file without staging plaintext, refuses existing output paths, then reopens and verifies the output. Keep the source until you have verified recovery. Add `--keyfile path/to/keyfile` when necessary. Create and export refuse existing output paths; keep the encrypted output outside the input directory. Export creates plaintext. Native CLI supports authenticated random-range reads internally, but it is not a filesystem driver. Browser/native interoperability is tested both ways in CI.

### Read-only local filesystem access (WebDAV preview)

Run `node native/cli.cjs serve private.aircrypt` and enter the vault password. If required, supply `--keyfile FILE`. The command prints a loopback URL, username and random session-only password. Use these in a trusted WebDAV client on the same computer; clients capable of mounting WebDAV may expose the vault as a read-only network location. The adapter provides basic discovery (OPTIONS, PROPFIND depth 0/1), GET/HEAD and single byte ranges, decrypting requested chunks directly without a plaintext staging folder.

The server binds only to IPv4 loopback, rejects nonmatching Host and browser cross-origin requests, requires authentication and refuses writes. Ctrl+C, five minutes without authenticated activity, or a detected source-file change/unavailability closes the server and drops the native vault key. The adapter polls the open file and its original pathname about once a second and checks before authenticated requests. Native reads and verification also fail closed on detected source changes or cryptographic read errors. Detection is best effort: operating-system caching, device errors and filesystem metadata behavior can delay or prevent detection of a physical unplug. Do not remove a drive while using it; lock and safely eject first. Do not expose, proxy or forward this HTTP endpoint; Basic authentication is not encrypted in transit. Use a trusted host and do not save or share the session credentials. Clients and operating systems may cache plaintext. Some clients disallow Basic authentication over HTTP or require more WebDAV features; do not weaken OS security settings to force compatibility. This is a protocol adapter, not a kernel filesystem driver. Actual OS mount compatibility and removable-media behavior require manual validation.

## Argon2id password protection (native v0.6 preview)

Native executables with the newer runtime support opt-in memory-hard Argon2id (64 MiB, 3 passes, 4 lanes) using versioned AIRCRYPT3/4 formats. Source execution of this feature requires a Node runtime exposing crypto.argon2Sync (use Node 26). Both browser and native defaults remain PBKDF2 for interoperability. Existing AIRCRYPT1/2 vaults are still readable.

```sh
./aircrypt create ./my-files strong.aircrypt --kdf argon2id
./aircrypt migrate private.aircrypt strong-copy.aircrypt --kdf argon2id
./aircrypt verify strong-copy.aircrypt
```

Migration preserves capacity, uses the same password and optional keyfile, verifies the original and new copy, and never overwrites an existing file. Resizing preserves the source KDF unless explicitly changed. The offline browser uses an embedded hash-wasm 4.12.0 worker for Argon2id. WebAssembly, worker support and sufficient memory are required. Keep independent backups. For Windows substitute `aircrypt.exe`. Use test data only until independently audited.

## Native disk mode (VeraCrypt)

VeraCrypt is referenced as a pinned Git submodule under `vendor/VeraCrypt` for native disk mounting and future desktop integration. Clone recursively to fetch the upstream code:
```sh
git clone --recurse-submodules https://github.com/akggautamasar/Aircrypt.git
```

`native/windows.ps1` is a basic optional launcher for an installed, trusted VeraCrypt executable. `native/linux.sh` is the corresponding Linux/macOS GUI launcher. The VeraCrypt launchers support VeraCrypt's existing volume format and driver, not .aircrypt files. Refer to upstream instructions and its License.txt before building, modifying or distributing the upstream software. No upstream binaries are bundled here.

**The two formats are not interchangeable.** AirCrypt archives can be accessed through the browser, native AirCrypt CLI or experimental read-only WebDAV adapter, but are not yet native block-device drives, and browsers do not currently open VeraCrypt .hc volumes. Implementing browser-compatible VeraCrypt sector decryption and filesystem parsing or a native filesystem adapter for .aircrypt is separate work.

## Security status

This is a working-intent development preview, not audited production software. Use disposable test data only. The browser uses standard Web Crypto AES-GCM and PBKDF2-HMAC-SHA256 (600,000 iterations), not the VeraCrypt crypto engine. Argon2id is experimental in both editions. Encryption prevents unauthorized reading, not deletion, formatting, rollback, malicious host software or modified unlocking pages. Plaintext exports, previews, OS caches and browser memory can leave traces. JavaScript cannot guarantee memory zeroization. Locking discards unsaved changes. Never trust the USB's HTML blindly on an unfamiliar system.

## Development

`node tests/crypto-test.cjs` runs core tests with Node 22+; the browser also includes a self-test. GitHub Actions is configured to run the Node tests, including `node tests/dav-test.cjs` for the local WebDAV protocol adapter. A real local-file Chromium integration test is included; automated simulated file-change/removal tests are included, but actual removable-media tests and independent cryptographic review remain outstanding.

Roadmap: verified release packaging, automated browser tests, direct USB update workflow with recovery, USB disconnect detection where feasible, native .aircrypt filesystem driver, existing VeraCrypt volume import/export, trusted code signing and notarization, additional executable architectures, Android support and independent security review.

See [format specification](docs/format.md), [security policy](SECURITY.md) and [VeraCrypt](https://github.com/veracrypt/VeraCrypt).

## Integration preview

[Build status](AIRCRYPT_STATUS.md) · [Compatibility](docs/COMPATIBILITY.md) · [Recovery](docs/RECOVERY.md) · [Graphical applications](app/README.md)

The CLI now supports the following new-file operations. Include `--keyfile FILE` for the current keyfile. Rekey retains it by default. To change it use `--new-keyfile FILE`, or explicitly drop it with `--remove-keyfile`. Passwords are prompted in a terminal. Each command authenticates the source, preserves capacity and KDF, and checks the encrypted result.

```sh
aircrypt backup original.aircrypt backup.aircrypt
aircrypt restore backup.aircrypt restored.aircrypt
aircrypt rekey original.aircrypt rotated.aircrypt
```

Use a trusted private directory. Native saving may require room for two new copies on removable media. Full verification costs an additional read. Direct browser saves reject nonempty files, but browser APIs cannot guarantee exclusion against external writers. Avoid concurrent edits.

[Project website source](site/index.html) · [User guide](docs/USER_GUIDE.md) · [Build](docs/BUILD.md) · [Testing](docs/TESTING.md) · [Release gates](docs/RELEASE.md) · [Changes](CHANGELOG.md) · [Roadmap](ROADMAP.md)

The proposed MIT license applies to original AirCrypt code. Embedded hash-wasm retains its own notice. The separately licensed VeraCrypt submodule is excluded.
