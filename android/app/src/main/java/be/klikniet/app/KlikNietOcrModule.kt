package be.klikniet.app

import android.net.Uri
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.TextRecognizer
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import java.io.File

class KlikNietOcrModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  private var recognizer: TextRecognizer? = null

  private fun getRecognizer(): TextRecognizer {
    return recognizer ?: TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS).also {
      recognizer = it
    }
  }

  override fun getName(): String = "KlikNietOcr"

  override fun invalidate() {
    recognizer?.close()
    recognizer = null
    super.invalidate()
  }

  @ReactMethod
  fun recognizeText(uri: String, promise: Promise) {
    try {
      val parsedUri = if (uri.startsWith("/")) Uri.fromFile(File(uri)) else Uri.parse(uri)
      val image = InputImage.fromFilePath(reactContext, parsedUri)
      getRecognizer().process(image)
        .addOnSuccessListener { visionText ->
          val blocks = Arguments.createArray()
          for (block in visionText.textBlocks) {
            val cleaned = block.text.trim()
            if (cleaned.isNotEmpty()) {
              blocks.pushString(cleaned)
            }
          }
          val result = Arguments.createMap().apply {
            putString("text", visionText.text ?: "")
            putArray("blocks", blocks)
          }
          promise.resolve(result)
        }
        .addOnFailureListener { e ->
          promise.reject("OCR_FAILED", e.message, e)
        }
    } catch (e: Exception) {
      val empty = Arguments.createMap().apply {
        putString("text", "")
        putArray("blocks", Arguments.createArray())
      }
      promise.resolve(empty)
    }
  }
}
