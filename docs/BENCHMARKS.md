# Native smoke benchmark

Run `node scripts/benchmark.cjs 8 pbkdf2` and repeat with argon2id on a capable runtime. The first argument is random input in MiB, 1 through 1024. The script writes disposable random plaintext and a decrypted copy under the OS temporary directory. Allow at least five times the input size. Set TMPDIR on Linux to choose a test filesystem.

Single observations on AMD EPYC 7763, Linux 6.18.64 x64, tmpfs 0x01021994, Node 24.24.0. One 8 MiB file produced an 8,388,827-byte dynamic vault. Resize target was 9 MiB.

| KDF | Create and verify ms | Open ms | Verify ms | Export ms | Resize and verify ms | Process peak RSS KiB |
|---|---:|---:|---:|---:|---:|---:|
| PBKDF2 | 976 | 225 | 22 | 247 | 889 | 107088 |
| Argon2id | 992 | 441 | 15 | 18 | 1043 | 189160 |

Times include runtime overhead and scheduler noise. These isolated observations cannot rank algorithms or predict USB throughput. Repeat on cold and warm storage, record medians and tails, test many small files, sustained multi-GiB transfers and low-memory hardware before changing supported limits.
