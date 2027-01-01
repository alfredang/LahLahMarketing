package sg.com.tertiarycourses.lahlahmarketing

import android.content.Intent

/** Release builds have no launch options. */
@Suppress("UNUSED_PARAMETER")
object Dev {
    fun server(intent: Intent): String? = null
    fun reset(intent: Intent) = false
    fun demo(intent: Intent) = false
}
