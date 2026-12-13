# Android preview

The ARM64 debug APK is for disposable tests. Select a vault through the Android picker. Check a wrong password, correct credentials, preview and full verification. Switch apps and confirm the session locks after any active operation finishes. Repeat on local and USB OTG providers. Check the provider can supply stable random reads. There are no editing, plaintext export, biometric or save controls in this preview.

Before enabling writes, implement scoped document creation, stream to a new document, close, reopen the returned URI and authenticate every record. Test revoked grants, picking the source, background termination, disk exhaustion and removal. Keep the old document and report incomplete copies.

For production use a separate protected signing environment. Set a unique versionCode, generate a release build without the debug flag, align the unsigned APK with zipalign, sign it with apksigner using the protected release key, and run apksigner verify --verbose --print-certs on the final APK. Compare the certificate fingerprint with the pinned release identity. Store keys outside Git, back them up securely and test a same-identity upgrade on devices. Never treat the debug key as a release identity.

## Optional Android Editor

The android-editor build is a separate application and does not enable writes in the read-only build. Android 10 or newer is required. The standard save and backup buttons create new MediaStore Downloads entries. The writer receives a base64 encoded encrypted archive and its SHA-256 digest, without a destination path or source URI. After authentication in the shared UI, the native bridge checks length, format signature and digest, writes and syncs a pending item, reads it back in 64 KiB blocks, and publishes only after a full digest match. Neither the hash nor the format marker replaces AES-GCM authentication. A compromised WebView is outside the protection model. A crash can leave a pending item, and a lost publication acknowledgement can leave a valid file. Never remove the older copy during recovery.

To reproduce the editor job, use a disposable checkout and the Android toolchain in apps-preview.yml. Set AIRCRYPT_APP_TARGET=android-editor for **all** steps in app/. Run npm ci, then node scripts/editor-build.cjs configure before npm run tauri -- android init --ci. Run node scripts/editor-build.cjs install after initialization. Generate icons, build the ARM64 debug APK, package and run node scripts/check-apk.cjs per the workflow. Configuration changes the application identifier in that checkout. Use a clean checkout for the standard read-only variant.

Acceptance requires Android 10 and a recent Android device. Create both formats, check 1 and 8 MiB fixed sizes, resize a dynamic copy, verify wrong passwords and keyfiles, test import cancellation and timeout, and compare reopened files with a native reader. Test full storage, force-stop before publication, reconnect, a revoked source grant, USB copy via Files, and loss of the publication acknowledgement. Confirm the read-only variant has no writer. Watch for IPC memory pressure near the limit. Do not treat simulated tests as device acceptance.

### Save to USB or folder

1. Connect an OTG drive and confirm it appears in Android Files. Create a dedicated subfolder on the drive for test vaults. Do not format the device.
2. Open or create a disposable vault in Android Editor. Tap **Save to USB or folder**. Select the drive in the system picker, enter the subfolder, tap **Use this folder** and approve the folder grant within 60 seconds. Selecting Documents on the phone saves to the phone.
3. Wait for **Verified new copy in the selected folder**. Lock and reopen that file from the drive and run **Verify integrity**. Keep the independent original. Eject through Android before disconnecting.

This path requires the Android system external-storage document provider and an already mounted volume. It does not claim raw USB access. Some vendor or third-party providers are unsupported. There is no automatic fallback to another location. The picker requests temporary directory access without persisting a grant. The WebView cannot supply a filesystem path or document URI. The app generates a UUID filename, requires a new empty file with that name, writes without truncation, syncs the descriptor and compares the entire readback by SHA-256 against the authenticated encrypted bytes. The editor works from memory after saving. Physical disconnect detection is not guaranteed.

Unlike the pending Downloads mechanism, the chosen folder may show a partial new file while saving. On cancellation, failure or device removal never rely on a new filename alone. Keep the source, check the result separately and retry to a new name. The picker temporarily hides the editor. A timeout can lock the session and discard unsaved edits. Save a local backup before testing removable media. The 8 MiB limit includes all encrypted records.
