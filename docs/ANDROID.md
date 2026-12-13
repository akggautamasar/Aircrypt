# Android preview

The ARM64 debug APK is for disposable tests. Select a vault through the Android picker. Check a wrong password, correct credentials, preview and full verification. Switch apps and confirm the session locks after any active operation finishes. Repeat on local and USB OTG providers. Check the provider can supply stable random reads. There are no editing, plaintext export, biometric or save controls in this preview.

Before enabling writes, implement scoped document creation, stream to a new document, close, reopen the returned URI and authenticate every record. Test revoked grants, picking the source, background termination, disk exhaustion and removal. Keep the old document and report incomplete copies.

For production use a separate protected signing environment. Set a unique versionCode, generate a release build without the debug flag, align the unsigned APK with zipalign, sign it with apksigner using the protected release key, and run apksigner verify --verbose --print-certs on the final APK. Compare the certificate fingerprint with the pinned release identity. Store keys outside Git, back them up securely and test a same-identity upgrade on devices. Never treat the debug key as a release identity.
