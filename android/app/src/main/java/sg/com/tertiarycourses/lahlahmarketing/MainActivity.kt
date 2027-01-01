package sg.com.tertiarycourses.lahlahmarketing

import android.content.Context
import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import sg.com.tertiarycourses.lahlahmarketing.ui.App
import sg.com.tertiarycourses.lahlahmarketing.ui.AppTheme

class MainActivity : ComponentActivity() {
    private val model: AppModel by viewModels()

    override fun attachBaseContext(base: Context) {
        super.attachBaseContext(base)
        // The whole activity follows the chosen theme: colours, status bar and window.
        ThemeChoice.saved(base).override?.let(::applyOverrideConfiguration)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        ThemeChoice.saved(this).tellSystem(this)
        // Launch options for development; Dev has none in release builds.
        model.start(Dev.reset(intent), Dev.demo(intent)) { Api.saved(applicationContext, Dev.server(intent)) }
        if (savedInstanceState == null) answer(intent)
        setContent { AppTheme { App(model) } }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        answer(intent)
    }

    /** A tapped notification opens its post. */
    private fun answer(intent: Intent) { intent.getStringExtra(POST)?.let(model::show) }

    override fun onResume() {
        super.onResume()
        model.checkPermission()
    }

    override fun onStop() {
        super.onStop()
        if (!isChangingConfigurations) model.scheduleCheck()
    }

    companion object { const val POST = "post" }
}
