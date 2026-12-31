package be.klikniet.app

import android.net.Uri
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions

class KlikNietOcrModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "KlikNietOcr"

  @ReactMethod
  fun recognizeText(uri: String, promise: Promise) {
    try {
      val image = InputImage.fromFilePath(reactContext, Uri.parse(uri))
      val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
      recognizer.process(image)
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
