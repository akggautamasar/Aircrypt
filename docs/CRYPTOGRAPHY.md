# Cryptography review notes

[Wire format](format.md) defines all serialized fields. PBKDF2 is the compatibility default. Argon2id has a fixed cost. Hardware-dependent tuning would require a versioned, authenticated description with bounds checked before allocation. No automatic downgrade or benchmark-selected parameter changes occur.

The portable HTML embeds the MIT-licensed hash-wasm 4.12.0 dist/argon2.umd.min.js file, SHA-256 dcec617a2e1b700fa132d1583a186cb70611113395e869f2dd6cc82b415d3094. The worker receives length-prefixed credentials, returns 32 bytes and terminates. Web Crypto imports the output as a nonextractable key. For resaving, the unlocked session keeps the Argon2id input encrypted under a transient nonextractable wrapping key. Same-context malicious code could use that key. Buffer clearing is best effort. The CSP permits WebAssembly and blob workers. General string evaluation remains disabled.

The native test builds an authenticated record using a stored independent Argon2id vector. The Chromium test exercises both engines with a keyfile. Neither constitutes a security audit. Before dependency upgrades compare source and distribution, confirm licenses, regenerate the embedded worker, update the digest and rerun both suites. Never reuse a salt on rewrite or reset record numbering under an existing key.
