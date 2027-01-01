package be.klikniet.app

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.provider.Settings
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class NotificationScannerModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "KlikNietNotificationScanner"

  @ReactMethod
  fun getStatus(promise: Promise) {
    try {
      val prefs = reactContext.getSharedPreferences(
        PhishingNotificationListenerService.PREFS_NAME,
        Context.MODE_PRIVATE,
      )
      val optIn = prefs.getBoolean(PhishingNotificationListenerService.KEY_OPT_IN, false)
      val enabledListeners = Settings.Secure.getString(
        reactContext.contentResolver,
        "enabled_notification_listeners",
      ).orEmpty()
      val component = ComponentName(reactContext, PhishingNotificationListenerService::class.java)
      val granted = enabledListeners.contains(component.flattenToString()) ||
        enabledListeners.contains(component.flattenToShortString())

      val map = Arguments.createMap().apply {
        putBoolean("supported", true)
        putBoolean("optIn", optIn)
        putBoolean("systemPermissionGranted", granted)
      }
      promise.resolve(map)
    } catch (e: Exception) {
      promise.reject("SCANNER_STATUS_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun setOptIn(enabled: Boolean, promise: Promise) {
    try {
      val prefs = reactContext.getSharedPreferences(
        PhishingNotificationListenerService.PREFS_NAME,
        Context.MODE_PRIVATE,
      )
      prefs.edit().putBoolean(PhishingNotificationListenerService.KEY_OPT_IN, enabled).apply()
      promise.resolve(null)
    } catch (e: Exception) {
      promise.reject("SCANNER_OPTIN_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun openNotificationListenerSettings(promise: Promise) {
    try {
      val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      reactContext.startActivity(intent)
      promise.resolve(null)
    } catch (e: Exception) {
      promise.reject("SCANNER_SETTINGS_ERROR", e.message, e)
    }
  }
}
