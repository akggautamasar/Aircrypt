# Browser edition

Use a trusted local index.html or Open-AirCrypt.html. Run the self-test and use the [first vault guide](USER_GUIDE.md). For Argon2id the embedded worker needs WebAssembly. If unsupported, open the vault on another capable device. Do not lower protection to work around a runtime failure.

Direct saving checks for an empty destination and requests exclusive mode. Browser support varies. A download is limited to 256 MiB and the application cannot confirm that it reached the desired location. Reopen and verify it manually. Preview limit is 64 MiB. Large fixed copies authenticate all old padding and write the full requested size. Cancellation is cooperative during progress callbacks and may leave new output requiring verification. Locking discards unsaved edits. Browser storage is not a device mount.
