# AirCrypt 0.7 integration preview

Main remains v0.5 at c2b556d. This branch combines [#4](../../pull/4) and [#5](../../pull/5). Use disposable data only.

Local Linux validation on Node 24.24 and headless Chromium includes the independent Argon2id vector, native-to-browser-to-native AIRCRYPT4/3 with keyfile, AIRCRYPT1/2, source-change locking, WebDAV and failure injection. Staged publication uses an exclusive copy fallback on filesystems without hard links. Verify all copies before removing originals.

Pending acceptance includes real WebViews, Android providers, device removal, signing, dependency and licensing review, independent cryptographic review and cross-platform CI. Android remains read-only. No OS drive driver or VeraCrypt reader. See [Actions](https://github.com/akggautamasar/Aircrypt/actions) for preview artifacts.
