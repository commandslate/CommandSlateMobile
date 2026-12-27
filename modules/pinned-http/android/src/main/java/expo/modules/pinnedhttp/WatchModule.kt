package expo.modules.pinnedhttp

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val WATCHING = "watching"
private const val ALERTS = "alerts"
private const val WATCH_ID = 1

private fun manager(context: Context) = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

/** Opens the app, as its own icon does. */
private fun opens(context: Context): PendingIntent? {
  val launch = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: return null
  return PendingIntent.getActivity(context, 0, launch, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
}

private fun channels(context: Context, watching: String, alerts: String) {
  val all = manager(context)
  // Quiet: it only says the app is listening.
  all.createNotificationChannel(NotificationChannel(WATCHING, watching, NotificationManager.IMPORTANCE_MIN).apply { setShowBadge(false) })
  all.createNotificationChannel(NotificationChannel(ALERTS, alerts, NotificationManager.IMPORTANCE_HIGH))
}

/**
 * Keeps the app's process alive while it is off screen, so the stream from
 * the computer stays open and an alert can be raised with no push service.
 * It does no work of its own: the app's own code listens.
 */
class WatchService : Service() {
  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val words = intent?.getStringExtra("words") ?: ""
    val shown = Notification.Builder(this, WATCHING)
      .setSmallIcon(android.R.drawable.stat_notify_sync_noanim)
      .setContentTitle(words)
      .setOngoing(true)
      .setContentIntent(opens(this))
      .build()
    if (Build.VERSION.SDK_INT >= 34) startForeground(WATCH_ID, shown, ServiceInfo.FOREGROUND_SERVICE_TYPE_REMOTE_MESSAGING)
    else startForeground(WATCH_ID, shown)
    // Killed for memory, it is not brought back with nothing listening behind it.
    return START_NOT_STICKY
  }
}

/** Alerts raised on this phone alone: the listening service, and one notice per thread. */
class WatchModule : Module() {
  private val context: Context
    get() = requireNotNull(appContext.reactContext) { "No context." }

  override fun definition() = ModuleDefinition {
    Name("Watch")

    /** Starts listening off screen, shown as [words]; the channels are named [watching] and [alerts] in the system's settings. */
    Function("start") { words: String, watching: String, alerts: String ->
      channels(context, watching, alerts)
      context.startForegroundService(Intent(context, WatchService::class.java).putExtra("words", words))
    }

    Function("stop") {
      context.stopService(Intent(context, WatchService::class.java))
    }

    /** Whether the system lets this app show notifications at all. */
    Function("allowed") {
      manager(context).areNotificationsEnabled()
    }

    /** One notice for [key], replacing the last one for it. */
    Function("alert") { key: String, title: String, body: String ->
      val shown = Notification.Builder(context, ALERTS)
        .setSmallIcon(android.R.drawable.stat_notify_chat)
        .setContentTitle(title)
        .setContentText(body)
        .setStyle(Notification.BigTextStyle().bigText(body))
        .setAutoCancel(true)
        .setContentIntent(opens(context))
        .build()
      manager(context).notify(key, 2, shown)
    }

    /** Takes down every notice but the listening one. */
    Function("clear") {
      val all = manager(context)
      for (one in all.activeNotifications) if (one.id == 2) all.cancel(one.tag, one.id)
    }
  }
}
