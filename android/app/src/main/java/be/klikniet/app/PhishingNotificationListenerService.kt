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
      "dringend", "dringende", "dringender", "dringendes", "dringenden",
      "onmiddellijk", "onmiddellijke",
      "geblokkeerd", "geblokkeerde",
      "laatste kans", "verlopen",
      "urgent", "urgente", "urgents", "urgentes", "urgently",
      "immediately", "blocked", "expires", "expired", "expiring",
      "immédiatement", "immédiat", "immédiate", "immédiats", "immédiates",
      "bloqué", "bloquée", "bloqués", "bloquées",
      "sofort", "sofortige", "sofortiger", "sofortiges",
      "gesperrt", "gesperrte", "gesperrter", "gesperrtes", "gesperrten",
      "expire", "expiré", "expirée", "expirés", "expirées",
    )
    private val CREDENTIAL_KEYWORDS = listOf(
      "pincode", "wachtwoord", "paswoord", "itsme-code", "itsme code", "beveiligingscode", "verificatiecode",
      "sms-code", "password", "verification code", "mot de passe", "passwort",
    )
    private val PAYMENT_KEYWORDS = listOf(
      "overschrijven", "overboeking", "betalen", "betaal", "boete", "payment", "virement", "überweisen",
    )
    private val IMPERSONATION_KEYWORDS = listOf(
      "nieuw nummer", "telefoon stuk", "hoi mam", "hoi pap", "hallo mama", "koerier",
      "bankhelpdesk", "fraudedienst", "anydesk", "teamviewer", "rustdesk",
      "koppelcode", "8-cijferige code", "kluisrekening", "veilige rekening",
      "cadeaukaart", "gift card", "douanekosten",
    )
    private val ACTION_REQUEST_KEYWORDS = listOf(
      "geef", "stuur", "voer", "vul", "koop", "maak over", "klik", "bevestig", "verifieer",
      "send", "enter", "click", "verify", "buy",
      "envoyez", "cliquez", "saisissez", "achetez",
      "senden", "klicken", "eingeben", "kaufen",
    )
    private val SHARE_REQUEST_KEYWORDS = listOf("deel", "share", "partagez", "teilen")
    private val NO_ACTION_PHRASES = listOf(
      "geen actie nodig", "u hoeft niets te doen", "je hoeft niets te doen",
      "no action needed", "no action required",
      "aucune action requise", "vous n'avez rien à faire",
      "keine aktion erforderlich", "sie müssen nichts tun",
    )
    private val SAFETY_WARNING_REGEXES = listOf(
      Regex("""\b(?:deel|geef|stuur)\b.*\b(?:nooit|niet)\b|\b(?:nooit|niet)\b.*\b(?:delen|doorgeven|doorsturen|geven)\b""", RegexOption.IGNORE_CASE),
      Regex("""\b(?:never|do\s+not|don't)\b.*\b(?:share|give|send|tell)\b|\b(?:share|give|send)\b.*\b(?:never|nobody|no\s+one)\b""", RegexOption.IGNORE_CASE),
      Regex("""\bne\b.*\b(?:partagez|communiquez|donnez|envoyez)\b.*\b(?:jamais|pas)\b|\bjamais\b.*\b(?:partager|communiquer|donner)\b""", RegexOption.IGNORE_CASE),
      Regex("""\b(?:teilen|geben|senden)\b.*\b(?:niemals|nie|nicht)\b|\b(?:niemals|nie|nicht)\b.*\b(?:teilen|weitergeben|senden)\b""", RegexOption.IGNORE_CASE),
    )
    private val SUSPICIOUS_TLDS = listOf(".xyz", ".top", ".click", ".cfd", ".sbs", ".icu", ".vip", ".buzz", ".zip", ".mov")
    private val SHORTENERS = listOf("bit.ly", "tinyurl.com", "t.co", "rb.gy", "cutt.ly", "is.gd", "shorturl.at")
    private val TRUSTED_DOMAINS = listOf(
      "belfius.be", "kbc.be", "kbc.com", "ing.be", "ing.nl", "argenta.be", "itsme.be", "itsme-id.com",
      "payconiq.be", "payconiq.com", "bpost.be", "safeonweb.be", "dhl.com", "bol.com",
      "vinted.be", "2dehands.be", "paypal.com", "digid.nl", "postnl.nl",
      "rabobank.nl", "abnamro.nl", "luxtrust.com", "luxtrust.lu", "spuerkeess.lu", "govcert.lu",
    )
    private val URL_REGEX = Regex("""https?://[^\s)]+|www\.[^\s)]+""", RegexOption.IGNORE_CASE)
    private val CLAUSE_SPLIT_REGEX = Regex("""[.!?\n;]+""")
    private val SAFETY_WARNING_SEGMENT_SPLIT_REGEX = Regex(
      """[.!?\n;,]+|\b(?:maar|but|mais|aber|echter|however|toutefois|jedoch|and|en|et|und)\b""",
      RegexOption.IGNORE_CASE,
    )
    private val NEGATED_LIST_CONTINUATION_REGEX = Regex(
      """^(?:or|of|ou|oder|nor|noch)\b""",
      RegexOption.IGNORE_CASE,
    )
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

  private fun containsAnyWord(text: String, keywords: List<String>): Boolean {
    return keywords.any { term ->
      val escaped = Regex.escape(term.lowercase().trim())
      Regex("""(?:^|[^\p{L}\p{N}])$escaped(?:$|[^\p{L}\p{N}])""", RegexOption.IGNORE_CASE)
        .containsMatchIn(text)
    }
  }

  private fun isSafetyWarningClause(clause: String): Boolean {
    return SAFETY_WARNING_REGEXES.any { it.containsMatchIn(clause) }
  }

  private fun stripSafetyWarningClauses(text: String): String {
    val actionable = mutableListOf<String>()
    for (clause in text.split(CLAUSE_SPLIT_REGEX)) {
      if (clause.isBlank()) continue
      if (!isSafetyWarningClause(clause)) {
        actionable.add(clause)
        continue
      }
      for (segment in clause.split(SAFETY_WARNING_SEGMENT_SPLIT_REGEX)) {
        val trimmed = segment.trim()
        if (trimmed.isEmpty() || NEGATED_LIST_CONTINUATION_REGEX.containsMatchIn(trimmed)) continue
        if (!isSafetyWarningClause(trimmed)) {
          actionable.add(trimmed)
        }
      }
    }
    return actionable.joinToString(" ")
  }

  private fun isLikelyPhishing(text: String): Boolean {
    var score = 0
    var hasUntrustedUrl = false

    for (match in URL_REGEX.findAll(text)) {
      val raw = match.value
      val normalized = if (raw.startsWith("http", ignoreCase = true)) raw else "https://$raw"
      val host = try {
        URI(normalized).host?.lowercase()?.removePrefix("www.") ?: continue
      } catch (_: Exception) {
        continue
      }
      if (TRUSTED_DOMAINS.any { host == it || host.endsWith(".$it") }) continue
      hasUntrustedUrl = true
      if (SHORTENERS.any { host == it || host.endsWith(".$it") }) score += 1
      if (SUSPICIOUS_TLDS.any { host.endsWith(it) }) score += 2
    }

    val hasImpersonation = containsAnyWord(text, IMPERSONATION_KEYWORDS)
    val clauses = text.split(CLAUSE_SPLIT_REGEX)
    val hasSafetyWarning = clauses.any { isSafetyWarningClause(it) }
    val hasNoAction = containsAnyWord(text, NO_ACTION_PHRASES)
    val nonWarningText = stripSafetyWarningClauses(text)
    val hasActionRequest =
      containsAnyWord(nonWarningText, ACTION_REQUEST_KEYWORDS) ||
      containsAnyWord(nonWarningText, SHARE_REQUEST_KEYWORDS)

    if ((hasSafetyWarning || hasNoAction) && !hasUntrustedUrl && !hasImpersonation && !hasActionRequest) {
      return false
    }

    val hasUrgency = containsAnyWord(text, URGENCY_KEYWORDS)
    val hasCredentials = containsAnyWord(text, CREDENTIAL_KEYWORDS)
    val hasPayment = containsAnyWord(text, PAYMENT_KEYWORDS)

    if (hasUrgency) score += 1
    if (hasImpersonation) {
      score += if (hasUrgency || hasPayment || hasCredentials || hasUntrustedUrl) 3 else 2
    }
    if (hasCredentials) {
      score += if (hasActionRequest || hasUntrustedUrl || hasImpersonation) 2 else 1
    }
    if (hasPayment) {
      score += if (hasActionRequest || hasUntrustedUrl || hasImpersonation) 2 else 1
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
