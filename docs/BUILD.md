# Build the preview

Use a clean checkout. The main HTML already contains its dependencies. The VeraCrypt submodule is unnecessary for AirCrypt builds.

- Browser and CLI source tests use Node 22 or newer. Use Node 26 for native Argon2id and standalone packaging. Run `node scripts/build-native.cjs` with an official distribution on the target host. Inspect dist-native and check the runtime license and SHA256SUMS.txt.
- Desktop and Android use the [app build steps](../app/README.md). Run `npm ci` inside app first. The npm CLI lock is committed. The Rust dependency graph is not frozen yet.
- Serve site/ as the static website document root. Regenerate the screenshot with `node scripts/site-shot.cjs` after installing Playwright and Chromium. The page has no application code or password fields. Update artifact URLs before publication.
- Portable packaging commands are in the portable job of .github/workflows/checks.yml. Confirm the checksum list after unzipping on a clean host.
