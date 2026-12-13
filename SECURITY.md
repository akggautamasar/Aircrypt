# Security policy

AirCrypt is an experimental project. Do not use it to protect irreplaceable or sensitive information until the format, browser code and native integration have undergone independent security review and release testing.

Report suspected vulnerabilities privately to the repository maintainer. Do not post real vaults, credentials or confidential filenames in public issues.

Threat model: offline theft of encrypted archive; detects authenticated ciphertext changes during read/verification. Out of scope: hostile operating systems or browsers, modified unlocker, deletion or formatting, rollback, traffic analysis, physical attacks, side channels, secure erasure and forensic recovery of plaintext exports or caches.

Always keep a verified encrypted backup. Verify the unlocker from a trusted source before entering a password.

## Integration review

See the [threat model](docs/THREAT_MODEL.md), [format](docs/format.md) and [recovery procedure](docs/RECOVERY.md). This is an internal engineering assessment. The open risks include hostile path changes during local operations, provider-specific write semantics, interrupted publication on media without hard links, delayed lock during long operations, mutable runtime dependencies and unsigned distribution. The browser SBOM covers the embedded WebAssembly library only.

Use the repository Security tab to report privately when available. Otherwise request a confidential contact channel without publishing technical details. Include the affected commit, OS, limited synthetic reproduction and expected outcome. The maintainer should confirm receipt, reproduce with disposable data, coordinate a fix and regression test, and publish an advisory after affected users have a safe upgrade path.
