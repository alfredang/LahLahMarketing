package sg.com.tertiarycourses.lahlahmarketing

import android.content.Context
import java.io.IOException
import java.util.concurrent.TimeUnit
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonObjectBuilder
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import okhttp3.Call
import okhttp3.Callback
import okhttp3.CookieJar
import okhttp3.HttpUrl
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response

const val LAHLAH_POST = "https://lahlahpost.tertiaryinfotech.com"

/** A failure with words the user can act on. */
open class ApiException(message: String) : Exception(message)
class SignedOutException : ApiException("Please sign in again.")

/** The session, in this app's private storage, which backup leaves out. */
class SessionStore(context: Context, server: String) {
    private val prefs = context.getSharedPreferences("session", Context.MODE_PRIVATE)
    private val key = "token@$server"
    var token: String?
        get() = prefs.getString(key, null)
        set(value) = prefs.edit().run { if (value == null) remove(key) else putString(key, value) }.apply()
}

class Api(private val store: SessionStore, private val server: HttpUrl) {
    private val json = Json { ignoreUnknownKeys = true; coerceInputValues = true }
    private val client = OkHttpClient.Builder()
        .cookieJar(CookieJar.NO_COOKIES)
        .connectTimeout(20, TimeUnit.SECONDS).readTimeout(25, TimeUnit.SECONDS)
        .build()

    val isSignedIn get() = store.token != null
    fun forget() { store.token = null }

    suspend fun requestCode(email: String) { send("POST", "api/auth/request-otp", body = body { put("email", email) }) }
    suspend fun verify(email: String, code: String) { send("POST", "api/auth/verify-otp", body = body { put("email", email); put("code", code) }) }
    suspend fun logIn(email: String, password: String) { send("POST", "api/auth/login", body = body { put("email", email); put("password", password) }) }

    /** The address the user signed in with. */
    suspend fun email(): String {
        @Serializable data class R(val email: String)
        return get<R>("api/internal/profiles").email
    }
    suspend fun deleteAccount() { send("DELETE", "api/internal/account") }

    /** The 30 newest posts; the server sends no more than that. */
    suspend fun posts(): List<Post> {
        @Serializable data class R(val posts: List<Post>)
        return get<R>("api/internal/posts").posts
    }

    // Plumbing

    private fun body(build: JsonObjectBuilder.() -> Unit): RequestBody =
        buildJsonObject(build).let(JsonObject::toString).toRequestBody("application/json".toMediaType())

    private fun url(path: String, query: Map<String, String> = emptyMap()) =
        server.newBuilder().addPathSegments(path).apply { query.forEach { (k, v) -> addQueryParameter(k, v) } }.build()

    private suspend inline fun <reified T> get(path: String, query: Map<String, String> = emptyMap()): T = decode(send("GET", path, query))

    private inline fun <reified T> decode(text: String): T = try {
        json.decodeFromString<T>(text)
    } catch (e: IllegalArgumentException) {
        throw ApiException("LahLah Post sent an answer this version doesn't understand. Update the app and try again.")
    }

    private suspend fun send(method: String, path: String, query: Map<String, String> = emptyMap(), body: RequestBody? = null): String {
        val request = Request.Builder().url(url(path, query)).method(method, body)
            .apply { store.token?.let { header("Cookie", "sp_session=$it") } }.build()
        return sendRequest(request, signIn = path.startsWith("api/auth/")).decodeToString()
    }

    private suspend fun sendRequest(request: Request, signIn: Boolean): ByteArray =
        withContext(Dispatchers.IO) {
            val (response, bytes) = try {
                val r = client.newCall(request).await()
                r to r.use { it.body?.bytes() ?: ByteArray(0) }
            } catch (e: IOException) {
                throw ApiException("Can't reach LahLah Post. Check your connection and try again.")
            }
            if (response.isSuccessful) {
                if (signIn) response.headers("Set-Cookie").firstNotNullOfOrNull(::sessionToken)?.let { store.token = it }
                return@withContext bytes
            }
            if (response.code == 401 && !signIn) throw SignedOutException()
            @Serializable data class E(val error: String? = null)
            val error = runCatching { json.decodeFromString<E>(bytes.decodeToString()).error }.getOrNull()
            throw ApiException(forPhone(error) ?: "LahLah Post had a problem (${response.code}). Try again in a moment.")
        }

    companion object {
        fun sessionToken(header: String): String? = Regex("sp_session=([^;,\\s]+)").find(header)?.groupValues?.get(1)

        /** Server messages are written for the website; plans and the Users page aren't in the app. */
        fun forPhone(text: String?): String? = text?.takeIf { it.isNotEmpty() }
            ?.replace(Regex("\\s*Upgrade[^.]*\\."), "")?.replace("on the Users page", "on the LahLah Post website")

        /** The server used last: always LahLah Post itself, except in debug builds started with another. */
        fun saved(context: Context, override: String? = null): Api {
            val prefs = context.getSharedPreferences("dev", Context.MODE_PRIVATE)
            if (BuildConfig.DEBUG && override != null) prefs.edit().putString("server", override).apply()
            val server = ((if (BuildConfig.DEBUG) override ?: prefs.getString("server", null) else null) ?: LAHLAH_POST).toHttpUrl()
            return Api(SessionStore(context, server.host), server)
        }
    }
}

private suspend fun Call.await(): Response = suspendCancellableCoroutine { c ->
    c.invokeOnCancellation { cancel() }
    enqueue(object : Callback {
        override fun onResponse(call: Call, response: Response) = c.resume(response)
        override fun onFailure(call: Call, e: IOException) { if (!c.isCancelled) c.resumeWithException(e) }
    })
}
