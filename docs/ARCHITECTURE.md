# Architecture

The portable index.html contains the format engine, an embedded worker and the UI. The session holds a decrypted manifest and references to imported File objects. Existing entries point to encrypted offsets until read. Planning recomputes the outgoing layout separately from the original record map. A direct save adopts the new source only after reopening and verification. Browser downloads and desktop saves require manual reopening.

The app preparation script generates a Tauri frontend from this HTML, substitutes an exclusive output implementation for desktop, and removes write controls on Android. Browser File APIs handle input. The WebView is a trust boundary. Review generated output and both capability files after any UI change.

The independent Node implementation reads from an open file descriptor and checks the original pathname. A range decrypts complete intersecting records before returning bytes. WebDAV delegates to that reader. Native rewriting does a full source verification, re-encrypts with fresh salt, synchronizes and verifies staged ciphertext, then publishes under a new name. See [recovery](RECOVERY.md) for fallback behavior. No background remote service is needed.
