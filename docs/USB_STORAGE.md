# Removable media

Use a separate test drive with independent backups. Check free space in the operating system. The browser cannot reliably determine device type, capacity or free space. A native staged save on a filesystem without hard links may need room for two additional vaults. FAT32 limits one file to 4 GiB minus one byte. Use a smaller capacity if needed. Check actual read/write support before using exFAT or NTFS on another OS.

The browser checks retained handles while idle. A file selected through a basic input may have no persistent handle. The native reader compares descriptor, path, metadata and header. Neither check establishes physical presence under caching. Stop WebDAV, close previews and verify the saved copy before ejecting. If interrupted, follow [recovery](RECOVERY.md).

Acceptance requires separate results per OS, device, filesystem and provider. Test read-only media, full media, interrupted writes, concurrent output names, reconnect and a cold reopen on another machine. Hash the original before and after. Use expendable media for forced disconnect tests.
