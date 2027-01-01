package sg.com.tertiarycourses.lahlahmarketing

import android.Manifest
import android.annotation.SuppressLint
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import java.time.Duration
import java.time.Instant
import java.util.concurrent.TimeUnit

/** Notifications the phone shows by itself. There is no push server: they appear when a check finds a new link. */
class Notices(private val context: Context) {
    private val prefs = context.getSharedPreferences("notices", Context.MODE_PRIVATE)

    /** What the user chose. Null until they choose. */
    var wanted: Boolean?
        get() = if (prefs.contains("wanted")) prefs.getBoolean("wanted", false) else null
        set(value) = prefs.edit().run { if (value == null) remove("wanted") else putBoolean("wanted", value) }.apply()

    /** Whether the phone lets this app show them. */
    val allowed get() = NotificationManagerCompat.from(context).areNotificationsEnabled() &&
        (Build.VERSION.SDK_INT < 33 || ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED)

    @SuppressLint("MissingPermission") // [allowed] checks it
    fun tell(news: List<News>) {
        if (wanted != true || !allowed) return
        val manager = NotificationManagerCompat.from(context)
        manager.createNotificationChannel(NotificationChannel(CHANNEL, "New links", NotificationManager.IMPORTANCE_DEFAULT).apply { description = "When your video or post goes live" })
        news.forEach { n ->
            val open = Intent(context, MainActivity::class.java).putExtra(MainActivity.POST, n.post.id).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            val tap = PendingIntent.getActivity(context, n.post.id.hashCode(), open, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
            manager.notify("${n.post.id}|${n.platforms.joinToString(",")}", 1, NotificationCompat.Builder(context, CHANNEL)
                .setSmallIcon(R.drawable.ic_notify).setColor(0xFFB24A18.toInt()).setContentTitle(n.title).setContentText(n.post.heading)
                .setContentIntent(tap).setAutoCancel(true).build())
        }
    }

    /** Remembers the links in [posts] and returns the new ones. They are remembered even with
     *  notifications off, so turning them on doesn't announce old ones. */
    fun look(posts: List<Post>): List<News> = synchronized(lock) {
        val seen = prefs.getString("seen", null)?.split('\n')?.filter(String::isNotEmpty)
        val (now, news) = LinkWatch.look(seen, posts)
        prefs.edit().putString("seen", now.joinToString("\n")).commit()
        news
    }

    /** On signing out: the next account starts afresh. */
    fun forget() {
        prefs.edit().remove("seen").apply()
        stopChecks()
        NotificationManagerCompat.from(context).cancelAll()
    }

    fun stopChecks() { WorkManager.getInstance(context).cancelUniqueWork(WORK) }

    /** Asks the phone to look again later. The phone picks the moment. */
    fun scheduleCheck(wait: Duration, policy: ExistingWorkPolicy = ExistingWorkPolicy.REPLACE) {
        if (wanted != true) return
        WorkManager.getInstance(context).enqueueUniqueWork(WORK, policy, OneTimeWorkRequestBuilder<CheckWorker>()
            .setInitialDelay(wait.toMillis(), TimeUnit.MILLISECONDS)
            .setBackoffCriteria(BackoffPolicy.LINEAR, 30, TimeUnit.MINUTES)
            .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()).build())
    }

    private companion object {
        const val CHANNEL = "live"
        const val WORK = "check"
        val lock = Any()
    }
}

/** One look for new links while the app is closed. */
class CheckWorker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {
    override suspend fun doWork(): Result {
        val notices = Notices(applicationContext)
        val api = Api.saved(applicationContext)
        if (!api.isSignedIn || notices.wanted != true) return Result.success()
        val posts = try { api.posts() } catch (e: SignedOutException) { return Result.success() } catch (e: ApiException) { return Result.retry() }
        notices.tell(notices.look(posts))
        // Added behind this one: replacing it would stop the work that is running.
        notices.scheduleCheck(Board.nextBackgroundCheck(posts, Instant.now()), ExistingWorkPolicy.APPEND_OR_REPLACE)
        return Result.success()
    }
}
