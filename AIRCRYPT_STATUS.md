# AirCrypt 0.7 integration preview

**Experimental. Use disposable files.** Main remains v0.5 at c2b556d. [Draft PR 6](https://github.com/akggautamasar/Aircrypt/pull/6) combines [native Argon2id PR 4](https://github.com/akggautamasar/Aircrypt/pull/4) and [app PR 5](https://github.com/akggautamasar/Aircrypt/pull/5). Keep those branches until integration review completes.

## Evidence

- [3b51c12](https://github.com/akggautamasar/Aircrypt/commit/3b51c1270e53ce02b93626eac9df45fc99f3f191) is the latest verified engine revision. [Core, Chromium, portable and standalone CI](https://github.com/akggautamasar/Aircrypt/actions/runs/49070652083) passed. [Application build results and artifacts](https://github.com/akggautamasar/Aircrypt/actions/runs/49070652154) are separate from device acceptance. The initial browser CI failure at 876c2c9 was Playwright evaluating a string under CSP. Visible status checks fixed it without relaxing the policy.
- [Portable ZIP](https://github.com/akggautamasar/Aircrypt/actions/runs/49070652083/artifacts/16656974807), [Windows CLI](https://github.com/akggautamasar/Aircrypt/actions/runs/49070652083/artifacts/16658450221), [Linux CLI](https://github.com/akggautamasar/Aircrypt/actions/runs/49070652083/artifacts/16658286186), [macOS CLI](https://github.com/akggautamasar/Aircrypt/actions/runs/49070652083/artifacts/16657976933). These unsigned preview artifacts expire. See [current CI](https://github.com/akggautamasar/Aircrypt/actions?query=branch%3Aaircrypt-integration) for the later documentation, independent fixtures and HTML SBOM changes.
- Linux x64 Node 24.24 and Chromium passed core, native, WebDAV, independent Argon2id vector, keyfile AIRCRYPT4 to AIRCRYPT3 offline round trip, overwrite refusal, browser editing, five app tests, simulated desktop save and Android background lock. Independent Python wire digests passed on all four formats. Site screenshot loaded at widths 360 and 1280. See [benchmarks](docs/BENCHMARKS.md).
- Failure injection covered ENOSPC, permission failure, sync failure, competing creation, process exit during staging, lack of hard links and successful reopen. These tests do not simulate controller caches or actual power loss.

## Current behavior and next work

The browser and native CLI read all four formats on capable runtimes. Desktop saves use exclusive creation and manual verification. Android is read-only. Native backup, restore, resize and credential changes use verified new copies. WebDAV is loopback read-only. The site is static source, pending deployment. No driver, direct VeraCrypt reader, writable Android provider, PWA, biometric unlock, signed updater or stable release is available.

1. Test recovery and source preservation on physical media and Android providers. Filesystems without hard links can leave partial new names. External browser writers can race empty-file checks. Locks can be delayed during operations.
2. Validate real app IPC, WebViews, clean installs, primary devices, low memory and large files. Add fuzzing, browser termination, concurrency and platform tests. See [compatibility](docs/COMPATIBILITY.md).
3. Complete independent review, Rust locking, full dependency inventory and scanning, rights confirmation for proposed MIT terms, signing and provenance. The website and packages require review before publication.
4. Track acceptance in [issue 7](https://github.com/akggautamasar/Aircrypt/issues/7). Follow [testing](docs/TESTING.md) and [release gates](docs/RELEASE.md). No independent review or real-device sign-off has occurred.

## Android Editor experiment after f4addc9

Separate Android 10+ ARM64 debug variant with app ID com.aircrypt.editor. The original read-only variant remains available. Editor supports small encrypted new copies in Downloads/AirCrypt, with pre-save authentication and native readback hashing. Automated Chromium bridge simulation passed creation, picker return, failure retention, backup, resize, native interoperability, reopen and lock. See docs/ANDROID.md and the current Actions checks for build status. Release gates include Android IPC, storage exhaustion, interruption and real device verification. The editor now offers **Save to USB or folder** through Android’s system external-storage provider. Physical OTG testing remains open. Plaintext export is disabled.

PR #8 tracks the editor separately from integration PR #6. The Android storage integration workflow builds an ephemeral x86_64 emulator test and checks output with the native reader. Consult the workflow conclusion independently of ARM64 APK packaging. Never distribute the instrumented build.

### Folder-save milestone

Base dcfe1d9 passed Android API 34 emulator Downloads verification. The folder-save revision adds temporary Storage Access Framework selection, new empty output checks, sync and digest verification. Chromium simulation passed cancellation, unsupported provider, failed write retention, retry, reopen and native readback. The emulator job now selects Documents and checks a pre-existing sentinel plus three authenticated files. See PR #8 for current run links. Physical USB removal, vendor providers and ARM64 phone testing remain outstanding.
