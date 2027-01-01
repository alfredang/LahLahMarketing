package sg.com.tertiarycourses.lahlahmarketing.ui

import android.content.Intent
import android.provider.Settings
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.launch
import sg.com.tertiarycourses.lahlahmarketing.AppModel
import sg.com.tertiarycourses.lahlahmarketing.BuildConfig
import sg.com.tertiarycourses.lahlahmarketing.Phase
import sg.com.tertiarycourses.lahlahmarketing.ThemeChoice

/** Where the Mac and Windows app is downloaded from. */
private const val DESKTOP = "https://github.com/alfredang/LahLahMarketing/releases/latest"
private const val SUPPORT = "mailto:enquiry@tertiaryinfotech.com?subject=LahLah%20Marketing%20app"

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SettingsScreen(model: AppModel, pad: PaddingValues) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var signingOut by remember { mutableStateOf(false) }
    var deleting by remember { mutableStateOf(false) }
    var blocked by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    val turnOn = rememberTurnOn(model) { blocked = true }

    Box(Modifier.fillMaxSize().padding(pad).verticalScroll(rememberScrollState()).testTag("settings"), Alignment.TopCenter) {
        Column(Modifier.widthIn(max = 640.dp).padding(16.dp), Arrangement.spacedBy(14.dp)) {
            Text("Settings", Modifier.semantics { heading() }, style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold)
            Section("Account") {
                if (model.phase == Phase.DEMO) {
                    Text("You're looking at sample posts.")
                    OutlinedButton({ model.signOut() }, Modifier.fillMaxWidth()) { Text("Sign in with your own account") }
                } else {
                    Text(model.email.ifEmpty { "Signed in" })
                    OutlinedButton({ signingOut = true }, Modifier.fillMaxWidth().testTag("sign-out")) { Text("Sign out") }
                }
            }
            Section("Theme") {
                var theme by remember { mutableStateOf(ThemeChoice.saved(context)) }
                SingleChoiceSegmentedButtonRow(Modifier.fillMaxWidth()) {
                    ThemeChoice.entries.forEachIndexed { i, t ->
                        SegmentedButton(theme == t, { theme = t; context.findActivity()?.let(t::use) }, SegmentedButtonDefaults.itemShape(i, ThemeChoice.entries.size), icon = {}) { Text(t.label, maxLines = 1) }
                    }
                }
            }
            Section("Notifications") {
                Row(Modifier.fillMaxWidth().heightIn(min = 48.dp).testTag("notify").toggleable(model.notify == true, role = Role.Switch) { if (it) turnOn() else model.setNotify(false) },
                    Arrangement.spacedBy(12.dp), Alignment.CenterVertically) {
                    Text("Tell me when a link is live", Modifier.weight(1f))
                    Switch(model.notify == true, null)
                }
                Quiet("While the app is closed, your phone decides when it may check for new links. That can be minutes or hours after your video goes up. Open the app to check right away.")
            }
            Section("LahLah Marketing on your computer") {
                Quiet("Find an idea, write the script, make the video and schedule it there. Follow it here.")
                Column {
                    LinkRow("Get it for Mac or Windows") { context.openLink(DESKTOP) }
                    LinkRow("Send the link to your computer") { context.share(DESKTOP, "LahLah Marketing for Mac and Windows") }
                }
            }
            Section("About") {
                Text("LahLah Marketing shows what LahLah Post has sent and where it went live. Made by Tertiary Infotech Academy in Singapore.")
                Column {
                    LinkRow("Privacy Policy") { context.openLink(PRIVACY) }
                    LinkRow("Terms") { context.openLink(TERMS) }
                    LinkRow("Email support") { context.openLink(SUPPORT) }
                }
                Quiet("Version ${BuildConfig.VERSION_NAME}")
            }
            if (model.phase == Phase.SIGNED_IN) Section {
                TextButton({ deleting = true }, Modifier.fillMaxWidth().testTag("delete-account")) { Text("Delete account", color = MaterialTheme.colorScheme.error) }
                Quiet("This deletes your whole LahLah Post account: connected channels, scheduled posts and history. Posts already on your channels stay there.")
            }
        }
    }
    if (signingOut) Confirm("Sign out of LahLah Marketing?", "Scheduled posts still go out.", "Sign out now", { signingOut = false }) { model.signOut() }
    if (deleting) Confirm("Delete your account?", "Your LahLah Post account, channels, scheduled posts and history are deleted now. This can't be undone.", "Delete my account", { deleting = false }) { scope.launch { error = model.deleteAccount() } }
    error?.let { Notice("That didn't work", it) { error = null } }
    if (blocked) AlertDialog({ blocked = false }, title = { Text("Notifications are blocked") }, text = { Text("Allow them for LahLah Marketing in your phone's settings, then turn this on.") },
        dismissButton = { TextButton({ blocked = false }) { Text("Not now") } },
        confirmButton = { TextButton({ blocked = false; context.startActivity(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)) }) { Text("Open phone settings") } })
}

@Composable
private fun LinkRow(label: String, onClick: () -> Unit) =
    Box(Modifier.fillMaxWidth().heightIn(min = 48.dp).clickable(onClick = onClick), Alignment.CenterStart) { Text(label, color = MaterialTheme.colorScheme.primary) }
