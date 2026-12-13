# Regression and acceptance

From the repository root on Node 26 run each command and stop on error.

```sh
node tests/crypto-test.cjs
node tests/native-test.cjs
node tests/argon2-test.cjs
node tests/fixtures-test.cjs
node tests/recovery-test.cjs
node tests/dav-test.cjs
node native/cli.cjs self-test
npm install --no-save --package-lock=false playwright@1.51.1
npx playwright install chromium
node tests/browser-test.cjs
node tests/browser-argon.cjs
cd app
npm ci
npm test
node tests/ui.cjs
```

Use CHROMIUM_PATH for an installed test browser. The tests block HTTP requests. Desktop IPC is mocked and Android lifecycle events are simulated. Node 22 tests explicit refusal of unsupported Argon2id. Run the independent vector and migration on an Argon2id runtime too.

Record the commit and environment. Test app builds on clean systems with offline networking, provider errors and interrupted writes. Compare exported file hashes with known samples and verify earlier encrypted copies remain unchanged. See [USB checklist](USB_STORAGE.md). Outstanding coverage includes real hardware, fuzzing, power interruption, browser shutdown and long-running concurrency.

The frozen AIRCRYPT1–4 fixtures use synthetic credentials and public test keys. The Python generator uses argon2-cffi 25.1.0 and cryptography 51.0.1. Run `python tests/reference.py` only to compare a regenerated fixture set. Investigate any diff before accepting changes. The Node reader reconstructs fixed padding and checks the complete independent SHA-256 digest before opening each file.
