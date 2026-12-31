package be.klikniet.app

import android.os.Build
import android.os.Bundle
import android.content.Intent
import android.net.Uri

import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate

import expo.modules.ReactActivityDelegateWrapper

class MainActivity : ReactActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    // Set the theme to AppTheme BEFORE onCreate to support
    // coloring the background, status bar, and navigation bar.
    // This is required for expo-splash-screen.
    setTheme(R.style.AppTheme);
    intent = normalizeShareIntent(intent)
    super.onCreate(null)
  }

  override fun onNewIntent(intent: Intent) {
    val launchIntent = normalizeShareIntent(intent)
    super.onNewIntent(launchIntent)
    setIntent(launchIntent)
  }

  private fun readSharedStreamAsText(intent: Intent): String? {
    val uri = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java)
    } else {
      @Suppress("DEPRECATION")
      intent.getParcelableExtra<Uri>(Intent.EXTRA_STREAM)
    } ?: return null

    return try {
      val maxBytes = 256 * 1024
      contentResolver.openInputStream(uri)?.use { stream ->
        val buffer = ByteArray(maxBytes)
        var total = 0
        while (total < maxBytes) {
          val read = stream.read(buffer, total, maxBytes - total)
          if (read <= 0) break
          total += read
        }
        if (total == 0) null else String(buffer, 0, total, Charsets.UTF_8)
      }
    } catch (_: Exception) {
      null
    }
  }

  private fun normalizeShareIntent(intent: Intent): Intent {
    if (intent.action != Intent.ACTION_SEND) return intent
    val type = intent.type ?: return intent
    val (key, value) = when {
      type.startsWith("image/") -> {
        val uri = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
          intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java)
        } else {
          @Suppress("DEPRECATION")
          intent.getParcelableExtra<Uri>(Intent.EXTRA_STREAM)
        }
        "imageUri" to uri?.toString()
      }
      type == "message/rfc822" || type.startsWith("text/") -> {
        val inline = intent.getCharSequenceExtra(Intent.EXTRA_TEXT)?.toString()
        val resolved = if (!inline.isNullOrBlank()) inline else readSharedStreamAsText(intent)
        "text" to resolved
      }
      else -> return intent
    }
    if (value.isNullOrBlank()) return intent
    return Intent(intent).apply {
      action = Intent.ACTION_VIEW
      data = Uri.Builder().scheme("klikniet").authority("share")
        .appendQueryParameter(key, value)
        .appendQueryParameter("shareId", System.nanoTime().toString())
        .build()
    }
  }

  /**
   * Returns the name of the main component registered from JavaScript. This is used to schedule
   * rendering of the component.
   */
  override fun getMainComponentName(): String = "main"

  /**
   * Returns the instance of the [ReactActivityDelegate]. We use [DefaultReactActivityDelegate]
   * which allows you to enable New Architecture with a single boolean flags [fabricEnabled]
   */
  override fun createReactActivityDelegate(): ReactActivityDelegate {
    return ReactActivityDelegateWrapper(
          this,
          BuildConfig.IS_NEW_ARCHITECTURE_ENABLED,
          object : DefaultReactActivityDelegate(
              this,
              mainComponentName,
              fabricEnabled
          ){})
  }

  /**
    * Align the back button behavior with Android S
    * where moving root activities to background instead of finishing activities.
    * @see <a href="https://developer.android.com/reference/android/app/Activity#onBackPressed()">onBackPressed</a>
    */
  override fun invokeDefaultOnBackPressed() {
      if (Build.VERSION.SDK_INT <= Build.VERSION_CODES.R) {
          if (!moveTaskToBack(false)) {
              // For non-root activities, use the default implementation to finish them.
              super.invokeDefaultOnBackPressed()
          }
          return
      }

      // Use the default back button implementation on Android S
      // because it's doing more than [Activity.moveTaskToBack] in fact.
      super.invokeDefaultOnBackPressed()
  }
}
