# Threat model

The intended adversary has a copy of a locked archive. Password guessing is possible offline. Use a unique high-entropy passphrase and keep a separately backed-up keyfile on another device. Names and contents are encrypted. Archive size, manifest length, version, filesystem timestamps and the presence of backups can be visible.

A modified chunk fails when read. A full verification is required to check unread data. A complete older valid vault can be substituted without detection. Keep an independent record of expected revisions. Concurrent hostile directory mutation, compromised code, malicious extensions, keyloggers, memory dumps, caches, physical removal and deletion are outside the protection offered. Avoid shared write directories and untrusted HTML.

Export writes plaintext. A WebDAV client may retain copies or credentials. A lock releases application references but cannot erase previously displayed or exported data. A running operation can delay locking. Lock manually before handing over a device.
