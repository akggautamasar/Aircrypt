# Recover a vault without overwriting anything

1. Stop writing to the affected drive. Keep the original, each backup and any partial output separate. On a readable device copy candidates to a healthy disk under unique names. Use a separate trusted copy of AirCrypt.
2. Start with the last confirmed backup. Select the exact keyfile and password in use when that copy was made. Unlock and run **Verify integrity**. In a terminal use `aircrypt verify backup.aircrypt --keyfile key.bin`. Omit the keyfile option if none was used.
3. A listing only authenticates the manifest. Require full verification including padding. Check a known file and the expected revision too. A valid older vault can pass all checks.
4. Restore to a new filename on a healthy volume. Use **Save encrypted copy** or `aircrypt restore backup.aircrypt recovered.aircrypt` with the same optional keyfile. Lock, reopen, verify and compare the file list. Keep the backup elsewhere.
5. If verification fails, try another independent copy. There is no reset for lost credentials and no repair tool for failed authentication. Never share passwords, keyfiles or private archives in issue reports.

## Interrupted output

The CLI creates a hidden .aircrypt-UUID.partial in the destination directory. After syncing and verifying, it publishes a hard link if supported. A crash can leave the staging name behind. Where hard links fail, exclusive copying may need twice the output size and an interruption may leave a partial final filename. Check both candidates. Never infer completeness from the name. On a trusted filesystem a leftover hard link may share bytes with the final file. Never edit it in place.

A desktop save or plaintext export may leave incomplete data. Browser downloads can be blocked or renamed. Verify the actual file on disk. Sync errors may occur after successful publication. Use a new name for retries. Do not disconnect until the operating system confirms ejection.
