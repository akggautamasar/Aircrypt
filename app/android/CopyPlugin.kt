package com.aircrypt.editor

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.SystemClock
import android.provider.DocumentsContract
import androidx.activity.result.ActivityResult
import app.tauri.annotation.ActivityCallback
import android.content.ContentValues
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import app.tauri.annotation.Command
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.Plugin
import java.security.MessageDigest
import java.util.UUID
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.concurrent.thread

// No user-supplied filename, path, source URI or overwrite command.
@TauriPlugin
class CopyPlugin(private val host: Activity) : Plugin(host) {
    private val writing = AtomicBoolean(false)

    @Command
    fun publish(invoke: Invoke) {
        if (Build.VERSION.SDK_INT < 29 || !writing.compareAndSet(false, true)) {
            invoke.reject("Android 10 or later and an idle writer are required")
            return
        }
        writeCopy(invoke, null)
    }

    private val authority = "com.android.externalstorage.documents"
    private var deadline = 0L

    @Command
    fun chooseFolder(invoke: Invoke) {
        if (!writing.compareAndSet(false, true)) {
            invoke.reject("Writer busy")
            return
        }
        host.runOnUiThread {
            try {
                val intent = Intent(Intent.ACTION_OPEN_DOCUMENT_TREE).apply {
                    putExtra(Intent.EXTRA_LOCAL_ONLY, true)
                    putExtra(DocumentsContract.EXTRA_INITIAL_URI,
                        DocumentsContract.buildDocumentUri(authority, "primary:Documents"))
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION)
                }
                deadline = SystemClock.elapsedRealtime() + 60000L
                startActivityForResult(invoke, intent, "folderSelected")
            } catch (_: Exception) {
                writing.set(false)
                invoke.reject("Document picker unavailable")
            }
        }
    }

    @ActivityCallback
    fun folderSelected(invoke: Invoke, result: ActivityResult) {
        if (result.resultCode != Activity.RESULT_OK || SystemClock.elapsedRealtime() >= deadline) {
            writing.set(false)
            invoke.resolveObject("cancelled")
            return
        }
        val tree = result.data?.data
        if (tree == null || tree.scheme != "content" || tree.authority != authority ||
            !DocumentsContract.isTreeUri(tree)) {
            writing.set(false)
            invoke.resolveObject("unsupported")
            return
        }
        // Use only this picker result. Never request persistent access.
        writeCopy(invoke, tree)
    }

    private fun writeChecked(uri: Uri, bytes: ByteArray, expected: ByteArray, folder: Boolean): String {
        val resolver = host.contentResolver
        checkNotNull(resolver.openFileDescriptor(uri, if (folder) "rw" else "w")).let { descriptor ->
            android.os.ParcelFileDescriptor.AutoCloseOutputStream(descriptor).use { out ->
                if (folder) check(descriptor.statSize == 0L)
                out.write(bytes)
                out.flush()
                out.fd.sync()
            }
        }
        val hash = MessageDigest.getInstance("SHA-256")
        checkNotNull(resolver.openInputStream(uri)).use { input ->
            val buffer = ByteArray(65536)
            var total = 0
            while (true) {
                val n = input.read(buffer)
                if (n < 0) break
                require(n > 0 && n <= bytes.size - total)
                hash.update(buffer, 0, n)
                total += n
            }
            check(total == bytes.size && MessageDigest.isEqual(hash.digest(), expected))
        }
        return checkNotNull(resolver.query(uri, arrayOf(MediaStore.MediaColumns.DISPLAY_NAME), null, null, null)).use {
            check(it.moveToFirst())
            it.getString(0)
        }
    }

    private fun writeCopy(invoke: Invoke, tree: Uri?) {
        thread(name = "AirCrypt-copy") {
            try {
                val args = invoke.getArgs()
                val encoded = args.getString("encoded")
                require(encoded.length in 60..11184812)
                val bytes = Base64.decode(encoded, Base64.NO_WRAP)
                require(bytes.size in 45..8388608)
                require(String(bytes, 0, 9, Charsets.US_ASCII).matches(Regex("AIRCRYPT[1-4]")))
                val expected = MessageDigest.getInstance("SHA-256").digest(bytes)
                require(Base64.encodeToString(expected, Base64.NO_WRAP) == args.getString("digest"))
                val resolver = host.contentResolver
                val name = "AirCrypt-" + UUID.randomUUID() + ".aircrypt"
                if (tree != null) {
                    val parent = DocumentsContract.buildDocumentUriUsingTree(tree,
                        DocumentsContract.getTreeDocumentId(tree))
                    val child = checkNotNull(DocumentsContract.createDocument(
                        resolver, parent, "application/octet-stream", name))
                    check(child.authority == authority && child != parent)
                    // Reject providers returning another name, an existing non-empty file,
                    // or a stream whose initial size cannot be determined.
                    val id = DocumentsContract.getDocumentId(child)
                    check(id.substringAfterLast('/').substringAfterLast(':') == name)
                    val actual = writeChecked(child, bytes, expected, true)
                    check(actual == name)
                    invoke.resolveObject(actual)
                    return@thread
                }
                val values = ContentValues().apply {
                    put(MediaStore.MediaColumns.DISPLAY_NAME, name)
                    put(MediaStore.MediaColumns.MIME_TYPE, "application/octet-stream")
                    put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/AirCrypt/")
                    put(MediaStore.MediaColumns.IS_PENDING, 1)
                }
                val uri = checkNotNull(resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values))
                var publishing = false
                try {
                    val actual = writeChecked(uri, bytes, expected, false)
                    // A failed acknowledgement can follow successful publication.
                    // Never delete once publication has been attempted.
                    publishing = true
                    val ready = ContentValues().apply { put(MediaStore.MediaColumns.IS_PENDING, 0) }
                    check(resolver.update(uri, ready, null, null) == 1)
                    invoke.resolveObject(actual)
                } finally {
                    if (!publishing) runCatching { resolver.delete(uri, null, null) }
                }
            } catch (_: Exception) {
                invoke.reject("Could not confirm the new encrypted copy. Keep the original.")
            } finally {
                writing.set(false)
            }
        }
    }
}
