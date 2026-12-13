# Filesystem access

Run `aircrypt serve test.aircrypt` in a private terminal. Use the printed loopback URL and one-session credentials with a compatible WebDAV client. Close the client and press Ctrl+C when done. The service stops after five idle minutes. Do not forward the port or share the terminal. Clients may cache plaintext.

This adapter is read-only. It validates Host, rejects Origin and serves authenticated byte ranges. It does not implement write locking or filesystem transactions. Browser file browsing has no operating-system mount point.

WinFsp, Linux FUSE and macFUSE are candidate native interfaces. Each requires OS-specific installation and permission checks. Start with a read-only snapshot bound to one verified source descriptor, reject ambiguous platform names, invalidate handles on source change and test busy unmounts. Writable support requires an exclusive writer, authenticated copy-on-write generations, crash-tested commit and flush semantics, and discontinuation of stale sessions. None of these drivers ships here.

The pinned VeraCrypt source is separate. Use trusted upstream software to open a supported .hc volume. To migrate test files, import the accessible directory into a new AirCrypt vault and verify every file before unmounting. No direct container conversion is provided.
