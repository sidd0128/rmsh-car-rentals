package com.rmshrentals

import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.os.ParcelFileDescriptor
import android.util.Base64
import com.facebook.react.BaseReactPackage
import com.facebook.react.bridge.*
import com.facebook.react.module.model.ReactModuleInfo
import com.facebook.react.module.model.ReactModuleInfoProvider
import java.io.ByteArrayOutputStream
import java.io.File
import java.net.URL
import java.util.concurrent.Executors
import javax.net.ssl.HttpsURLConnection

private const val NAME = "AgreementPdf"

class AgreementPdfPackage : BaseReactPackage() {
  override fun getModule(name: String, context: ReactApplicationContext): NativeModule? =
    if (name == NAME) AgreementPdfModule(context) else null

  override fun getReactModuleInfoProvider() = ReactModuleInfoProvider {
    mapOf(NAME to ReactModuleInfo(NAME, AgreementPdfModule::class.java.name, false, false, false, false))
  }
}

class AgreementPdfModule(context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
  override fun getName() = NAME
  private val worker = Executors.newSingleThreadExecutor()
  private val documents = mutableMapOf<String, PdfRenderer>()

  // Keep the seekable descriptor open, but unlink the private file immediately.
  private fun download(uri: String): PdfRenderer {
    val connection = URL(uri).openConnection() as HttpsURLConnection
    connection.connectTimeout = 15000
    connection.readTimeout = 20000
    connection.useCaches = false
    connection.instanceFollowRedirects = false
    val file = File.createTempFile("agreement", ".pdf", reactApplicationContext.cacheDir)
    try {
      check(connection.responseCode == 200)
      connection.inputStream.use { input ->
        java.io.RandomAccessFile(file, "rw").use { output ->
          check(file.delete())
          val buffer = ByteArray(16384)
          var total = 0
          while (true) {
            val count = input.read(buffer)
            if (count < 0) break
            total += count
            check(total <= 32 * 1024 * 1024)
            output.write(buffer, 0, count)
          }
          output.seek(0)
          val descriptor = ParcelFileDescriptor.dup(output.fd)
          try {
            return PdfRenderer(descriptor)
          } catch (error: Exception) {
            descriptor.close()
            throw error
          }
        }
      }
    } finally {
      connection.disconnect()
      file.delete()
    }
  }

  @ReactMethod
  fun open(id: String, uri: String, promise: Promise) {
    worker.execute {
      try {
        val pdf = download(uri)
        documents.put(id, pdf)?.close()
        promise.resolve(pdf.pageCount)
      } catch (_: Exception) {
        promise.reject("PDF_OPEN", "Could not open agreement")
      }
    }
  }

  @ReactMethod
  fun render(id: String, index: Int, promise: Promise) {
    worker.execute {
      try {
        val pdf = checkNotNull(documents[id])
        pdf.openPage(index).use { page ->
          val scale = 2048.0 / maxOf(page.width, page.height)
          val bitmap = Bitmap.createBitmap((page.width * scale).toInt(),
            (page.height * scale).toInt(), Bitmap.Config.ARGB_8888)
          try {
            bitmap.eraseColor(Color.WHITE)
            page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
            val bytes = ByteArrayOutputStream()
            check(bitmap.compress(Bitmap.CompressFormat.JPEG, 92, bytes))
            promise.resolve("data:image/jpeg;base64," + Base64.encodeToString(bytes.toByteArray(), Base64.NO_WRAP))
          } finally {
            bitmap.recycle()
          }
        }
      } catch (_: Exception) {
        promise.reject("PDF_RENDER", "Could not render agreement")
      }
    }
  }

  @ReactMethod
  fun close(id: String) {
    worker.execute { documents.remove(id)?.close() }
  }

  override fun invalidate() {
    worker.execute {
      documents.values.forEach { it.close() }
      documents.clear()
    }
    worker.shutdown()
    super.invalidate()
  }
}
