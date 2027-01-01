package sg.com.tertiarycourses.lahlahmarketing

import android.app.Application
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import java.time.Instant
import kotlinx.coroutines.delay

enum class Phase { SIGNED_OUT, SIGNED_IN, DEMO }
enum class Tab(val label: String) { POSTS("Posts"), SETTINGS("Settings") }

class AppModel(app: Application) : AndroidViewModel(app) {
    lateinit var api: Api private set
    private val notices = Notices(app)

    var phase by mutableStateOf(Phase.SIGNED_OUT); private set
    var email by mutableStateOf(""); private set
    /** Null until the first answer arrives. */
    var posts by mutableStateOf<List<Post>?>(null); private set
    var updated by mutableStateOf<Instant?>(null); private set
    /** Why the last look failed. The list keeps what it had. */
    var problem by mutableStateOf<String?>(null); private set
    /** Shown once on the sign-in screen after a session ends by itself. */
    var signInNotice by mutableStateOf<String?>(null); private set
    /** Whether the user wants notifications. Null until they choose. */
    var notify by mutableStateOf(notices.wanted); private set
    var tab by mutableStateOf(Tab.POSTS)
    /** The post on screen, by id. */
    var open by mutableStateOf<String?>(null)

    private var demoStart = Instant.now()
    private var demoSeen: List<String>? = null
    /** Changes on every sign-in and sign-out, so a late answer can't land in the wrong account. */
    private var session = 0

    /** Called each time the activity is made; only the first one counts. */
    fun start(reset: Boolean, demo: Boolean, makeApi: () -> Api) {
        if (::api.isInitialized) return
        api = makeApi()
        if (reset) { api.forget(); notices.forget(); notices.wanted = null; notify = null }
        if (demo) startDemo() else if (api.isSignedIn) phase = Phase.SIGNED_IN
    }

    fun post(id: String) = posts?.firstOrNull { it.id == id }

    fun show(id: String) { if (phase != Phase.SIGNED_OUT) { tab = Tab.POSTS; open = id } }

    // Account

    fun signedIn() { clear(); phase = Phase.SIGNED_IN }

    fun startDemo() {
        clear()
        demoStart = Instant.now()
        phase = Phase.DEMO
        posts = DemoPosts.make(demoStart, demoStart).also { demoSeen = LinkWatch.look(null, it).first }
        updated = demoStart
    }

    fun signOut(notice: String? = null) {
        if (phase == Phase.SIGNED_IN) api.forget()
        notices.forget()
        clear()
        phase = Phase.SIGNED_OUT
        signInNotice = notice
    }

    /** Returns the message to show if it didn't work. */
    suspend fun deleteAccount(): String? =
        try { api.deleteAccount(); signOut(); null } catch (e: SignedOutException) { expire(); null } catch (e: ApiException) { e.message }

    private fun clear() {
        session++
        posts = null; updated = null; problem = null; signInNotice = null; email = ""; open = null; tab = Tab.POSTS
    }

    private fun expire() = signOut("You've been signed out. Sign in to carry on.")

    // Looking for changes

    /** Keeps the list fresh for as long as the app is open. */
    suspend fun watch() {
        while (phase != Phase.SIGNED_OUT) {
            load()
            delay(if (problem == null) Board.nextLook(posts.orEmpty(), Instant.now()).toMillis() else 30_000)
        }
    }

    suspend fun load() {
        if (phase == Phase.DEMO) {
            val fresh = DemoPosts.make(demoStart, Instant.now())
            val (seen, news) = LinkWatch.look(demoSeen, fresh)
            demoSeen = seen
            posts = fresh
            updated = Instant.now()
            notices.tell(news)
            return
        }
        val mine = session
        try {
            val fresh = api.posts()
            if (mine != session) return
            posts = fresh
            updated = Instant.now()
            problem = null
            notices.tell(notices.look(fresh))
            if (email.isEmpty()) try { api.email().let { if (mine == session) email = it } } catch (e: SignedOutException) { throw e } catch (e: ApiException) { /* asked again next time */ }
        } catch (e: SignedOutException) {
            if (mine == session) expire()
        } catch (e: ApiException) {
            if (mine == session) problem = e.message
        }
    }

    // Notifications

    val notifyAllowed get() = notices.allowed

    fun setNotify(on: Boolean) {
        notices.wanted = on
        notify = on
        if (!on) notices.stopChecks()
    }

    /** Catches permission taken away in the phone's own settings. */
    fun checkPermission() { if (notify == true && !notices.allowed) setNotify(false) }

    /** When the app leaves the screen. */
    fun scheduleCheck() { if (phase == Phase.SIGNED_IN) notices.scheduleCheck(Board.nextBackgroundCheck(posts.orEmpty(), Instant.now())) }
}
