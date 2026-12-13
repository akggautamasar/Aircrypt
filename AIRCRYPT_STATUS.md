# AirCrypt 0.7 integration preview

Main remains v0.5 at c2b556d. This branch combines [#4](../../pull/4) and [#5](../../pull/5). Use disposable data only.

Local Linux validation on Node 24.24 and headless Chromium includes the independent Argon2id vector, native-to-browser-to-native AIRCRYPT4/3 with keyfile, AIRCRYPT1/2, source-change locking, WebDAV and failure injection. Staged publication uses an exclusive copy fallback on filesystems without hard links. Verify all copies before removing originals.

Pending acceptance includes real WebViews, Android providers, device removal, signing, dependency and licensing review, independent cryptographic review and cross-platform CI. Android remains read-only. No OS drive driver or VeraCrypt reader. See [Actions](https://github.com/akggautamasar/Aircrypt/actions) for preview artifacts.

## Integration checkpoint

[PR #6](https://github.com/akggautamasar/Aircrypt/pull/6) and [acceptance issue #7](https://github.com/akggautamasar/Aircrypt/issues/7) track this preview. At 876c2c9 the three core jobs passed. The browser test hit a CSP restriction in Playwright polling. This revision switches to visible status checks, retains CSP, adds verified backup, restore and keyfile rotation, cancellation at progress callbacks, drag and drop, system color schemes, pinned actions and package notices. Recheck CI for this revision. The MIT proposal covers original AirCrypt code only and needs maintainer rights confirmation. The pinned VeraCrypt submodule is excluded.
