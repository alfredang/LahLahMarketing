package sg.com.tertiarycourses.lahlahmarketing.ui

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.ContextWrapper
import android.content.Intent
import android.net.Uri
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material.icons.outlined.VideoLibrary
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.repeatOnLifecycle
import java.time.Instant
import kotlinx.coroutines.delay
import sg.com.tertiarycourses.lahlahmarketing.AppModel
import sg.com.tertiarycourses.lahlahmarketing.Phase
import sg.com.tertiarycourses.lahlahmarketing.Tab

@Composable
fun App(model: AppModel) {
    if (model.phase == Phase.SIGNED_OUT) return SignInScreen(model)

    // Looks for changes while the app is on screen, and stops when it leaves.
    val owner = LocalLifecycleOwner.current
    LaunchedEffect(model.phase) { owner.repeatOnLifecycle(Lifecycle.State.STARTED) { model.watch() } }

    // Kept here so that coming back from a post finds the list where it was.
    val list = rememberLazyListState()
    BackHandler(model.tab != Tab.POSTS || model.open != null) { if (model.tab != Tab.POSTS) model.tab = Tab.POSTS else model.open = null }
    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        bottomBar = {
            NavigationBar(containerColor = MaterialTheme.colorScheme.surfaceContainer) {
                Tab.entries.forEach { t ->
                    // A second tap on Posts goes back to the list.
                    NavigationBarItem(model.tab == t, { if (model.tab == t) model.open = null; model.tab = t }, label = { Text(t.label) },
                        icon = { Icon(if (t == Tab.POSTS) Icons.Outlined.VideoLibrary else Icons.Outlined.Settings, null) })
                }
            }
        },
    ) { pad ->
        val open = model.open
        when {
            model.tab == Tab.SETTINGS -> SettingsScreen(model, pad)
            open != null -> PostScreen(model, open, pad)
            else -> PostsScreen(model, list, pad)
        }
    }
}

/** The time, moving on every 20 seconds so countdowns do too. */
@Composable
fun rememberNow(): Instant {
    var now by remember { mutableStateOf(Instant.now()) }
    LaunchedEffect(Unit) { while (true) { delay(20_000); now = Instant.now() } }
    return now
}

@Composable
fun Confirm(question: String, detail: String, action: String, onDismiss: () -> Unit, onConfirm: () -> Unit) =
    AlertDialog(onDismiss, title = { Text(question) }, text = { Text(detail) },
        dismissButton = { TextButton(onDismiss) { Text("Cancel") } },
        confirmButton = { TextButton({ onDismiss(); onConfirm() }) { Text(action, color = MaterialTheme.colorScheme.error) } })

@Composable
fun Notice(title: String, detail: String, onDismiss: () -> Unit) =
    AlertDialog(onDismiss, title = { Text(title) }, text = { Text(detail) }, confirmButton = { TextButton(onDismiss) { Text("OK") } })

fun Context.findActivity(): Activity? = this as? Activity ?: (this as? ContextWrapper)?.baseContext?.findActivity()

fun Context.openLink(url: String) {
    try { startActivity(Intent(if (url.startsWith("mailto:")) Intent.ACTION_SENDTO else Intent.ACTION_VIEW, Uri.parse(url))) } catch (e: ActivityNotFoundException) { /* no app for it */ }
}

fun Context.share(url: String, title: String) =
    startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, url).putExtra(Intent.EXTRA_SUBJECT, title), null))
