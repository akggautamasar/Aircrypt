# AIRCRYPT1 prototype format

All integers are unsigned big-endian. All strings use UTF-8. The format is experimental and subject to change.

Header: ASCII AIRCRYPT1 (9 bytes), random salt (16 bytes), encrypted manifest byte length (4 bytes). Password credential bytes: password byte length (u32), UTF-8 password bytes, keyfile digest byte length (u32), optional SHA-256 digest of keyfile (32 bytes or empty). PBKDF2-HMAC-SHA256, 600,000 iterations, derives a nonextractable AES-256-GCM key from the credential and salt. A new random salt and hence new derived key are generated for each save; never reuse a salt with the same credential and record sequence.

Manifest: encrypted UTF-8 JSON array of objects with path (relative slash-separated string), dir (boolean), size (integer, zero for dirs). GCM tag is 16 bytes. Manifest nonce is 12 bytes: 4 zero bytes followed by u64 record sequence 0. Data records follow in manifest order, split into at most 1 MiB plaintext chunks. Each data record has the same nonce layout with sequential counter starting at 1; each ciphertext has a 16-byte tag. AAD for every record is the entire 29-byte header followed by its nonce. Empty files and directories have no data records. The manifest authenticates paths, lengths and ordering. The reader checks exact archive length and validates relative path structure. It authenticates data records on read; Verify scans all records. Maximum manifest plaintext size 16 MiB and maximum entries 100,000.

The format leaks total archive length and manifest length. It does not hide existence of the archive, guarantee rollback resistance, provide secure deletion, or protect against a malicious browser or host. No VeraCrypt compatibility. No cryptographic audit has been conducted. Use test data only.

Future format versions must use a different magic/version and specify KDF parameters, bounds, algorithm IDs and migration; do not silently change these constants for existing archives.
