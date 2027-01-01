package be.klikniet.app

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import androidx.core.app.NotificationCompat
import java.net.URI
import java.util.Collections

class PhishingNotificationListenerService : NotificationListenerService() {
  companion object {
    const val PREFS_NAME = "klikniet_beta_prefs"
    const val KEY_OPT_IN = "notification_scanner_opt_in"
    private const val CHANNEL_ID = "klikniet_phishing_alerts"
    private const val MAX_DEDUP_SIZE = 100

    private val ALLOWLISTED_PACKAGES = mapOf(
      "com.whatsapp" to "whatsapp",
      "com.whatsapp.w4b" to "whatsapp",
      "com.google.android.apps.messaging" to "sms",
      "com.samsung.android.messaging" to "sms",
      "com.android.mms" to "sms",
      "com.google.android.gm" to "email",
      "com.microsoft.office.outlook" to "email",
    )

    private val URGENCY_KEYWORDS = listOf(
      "dringend", "onmiddellijk", "geblokkeerd", "laatste kans", "verlopen",
      "urgent", "immediately", "blocked", "expires", "immédiatement", "bloqué", "sofort", "gesperrt",
    )
    private val CREDENTIAL_KEYWORDS = listOf(
      "pincode", "wachtwoord", "paswoord", "itsme", "beveiligingscode", "verificatiecode",
      "sms-code", "koppelcode", "8-cijferige code", "password", "verification code", "mot de passe", "passwort",
    )
    private val PAYMENT_KEYWORDS = listOf(
      "overschrijven", "overboeking", "betalen", "betaal", "cadeaukaart", "gift card",
      "boete", "douanekosten", "kluisrekening", "veilige rekening", "payment", "virement", "überweisen",
    )
    private val IMPERSONATION_KEYWORDS = listOf(
      "nieuw nummer", "telefoon stuk", "hoi mam", "hoi pap", "hallo mama", "koerier",
      "bankhelpdesk", "fraudedienst", "anydesk", "teamviewer", "rustdesk",
    )
    private val SUSPICIOUS_TLDS = listOf(".xyz", ".top", ".click", ".cfd", ".sbs", ".icu", ".vip", ".buzz", ".zip", ".mov")
    private val SHORTENERS = listOf("bit.ly", "tinyurl.com", "t.co", "rb.gy", "cutt.ly", "is.gd", "shorturl.at")
    private val TRUSTED_DOMAINS = listOf(
      "belfius.be", "kbc.be", "ing.be", "argenta.be", "itsme.be", "bpost.be", "safeonweb.be",
      "digid.nl", "postnl.nl", "luxtrust.lu", "govcert.lu",
    )
    private val URL_REGEX = Regex("""https?://[^\s)]+|www\.[^\s)]+""", RegexOption.IGNORE_CASE)
  }

  private val seenKeys: MutableSet<String> = Collections.synchronizedSet(LinkedHashSet())

  override fun onNotificationPosted(sbn: StatusBarNotification?) {
    if (sbn == null) return

    // Strictly opt-in: exit immediately unless user explicitly enabled local scanning.
    val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    if (!prefs.getBoolean(KEY_OPT_IN, false)) return

    val source = ALLOWLISTED_PACKAGES[sbn.packageName] ?: return
    val extras = sbn.notification?.extras ?: return
    val title = extras.getCharSequence("android.title")?.toString().orEmpty()
    val bigText = extras.getCharSequence("android.bigText")?.toString().orEmpty()
    val text = extras.getCharSequence("android.text")?.toString().orEmpty()
    val textLines = extras.getCharSequenceArray("android.textLines")
      ?.joinToString("\n") { it.toString() }
      .orEmpty()
    val body = when {
      bigText.isNotBlank() -> bigText
      textLines.isNotBlank() -> textLines
      else -> text
    }
    val combined = "$title\n$body".trim()
    if (combined.length < 8) return

    val dedupKey = "${sbn.key}:${combined.hashCode()}"
    val shouldSkip = synchronized(seenKeys) {
      if (!seenKeys.add(dedupKey)) {
        true
      } else {
        if (seenKeys.size > MAX_DEDUP_SIZE) {
          val iterator = seenKeys.iterator()
          if (iterator.hasNext()) {
            iterator.next()
            iterator.remove()
          }
        }
        false
      }
    }
    if (shouldSkip) return

    if (!isLikelyPhishing(combined)) return
    val alertId = "${sbn.packageName}:${sbn.id}:${sbn.tag.orEmpty()}".hashCode()
    postCalmAlert(combined, source, alertId)
  }

  private fun isLikelyPhishing(text: String): Boolean {
    val lower = text.lowercase()
    var score = 0
    if (URGENCY_KEYWORDS.any { lower.contains(it) }) score += 1
    if (CREDENTIAL_KEYWORDS.any { lower.contains(it) }) score += 2
    if (PAYMENT_KEYWORDS.any { lower.contains(it) }) score += 2
    if (IMPERSONATION_KEYWORDS.any { lower.contains(it) }) score += 2

    for (match in URL_REGEX.findAll(text)) {
      val raw = match.value
      val normalized = if (raw.startsWith("http", ignoreCase = true)) raw else "https://$raw"
      val host = try {
        URI(normalized).host?.lowercase()?.removePrefix("www.") ?: continue
      } catch (_: Exception) {
        continue
      }
      if (TRUSTED_DOMAINS.any { host == it || host.endsWith(".$it") }) continue
      if (SHORTENERS.any { host == it || host.endsWith(".$it") }) score += 1
      if (SUSPICIOUS_TLDS.any { host.endsWith(it) }) score += 2
    }

    return score >= 3
  }

  private fun postCalmAlert(snippet: String, source: String, notificationId: Int) {
    val manager = getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val channel = NotificationChannel(
        CHANNEL_ID,
        "KlikNiet meldingencontrole",
        NotificationManager.IMPORTANCE_HIGH,
      ).apply {
        description = "Lokale waarschuwingen bij vermoedelijke phishingberichten"
      }
      manager.createNotificationChannel(channel)
    }

    val safeSnippet = if (snippet.length > 1000) snippet.substring(0, 1000) else snippet
    val deepLink = Uri.Builder()
      .scheme("klikniet")
      .authority("share")
      .appendQueryParameter("text", safeSnippet)
      .appendQueryParameter("source", source)
      .appendQueryParameter("shareId", System.nanoTime().toString())
      .build()

    val intent = Intent(Intent.ACTION_VIEW, deepLink).apply {
      setPackage(packageName)
      flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
    }
    val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    } else {
      PendingIntent.FLAG_UPDATE_CURRENT
    }
    val pendingIntent = PendingIntent.getActivity(this, notificationId, intent, flags)

    val notification = NotificationCompat.Builder(this, CHANNEL_ID)
      .setSmallIcon(android.R.drawable.ic_dialog_alert)
      .setContentTitle("KlikNiet: mogelijk verdacht bericht")
      .setContentText("Tik om dit bericht veilig te controleren in KlikNiet.")
      .setPriority(NotificationCompat.PRIORITY_HIGH)
      .setAutoCancel(true)
      .setContentIntent(pendingIntent)
      .build()

    manager.notify(notificationId, notification)
  }
}
