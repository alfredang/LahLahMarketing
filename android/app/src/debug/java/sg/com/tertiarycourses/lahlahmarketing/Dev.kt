package sg.com.tertiarycourses.lahlahmarketing

import android.content.Intent

/** Launch options for debug builds: --es server URL, --ez reset true, --ez demo true. */
object Dev {
    fun server(intent: Intent): String? = intent.getStringExtra("server")
    fun reset(intent: Intent) = intent.getBooleanExtra("reset", false)
    fun demo(intent: Intent) = intent.getBooleanExtra("demo", false)
}
