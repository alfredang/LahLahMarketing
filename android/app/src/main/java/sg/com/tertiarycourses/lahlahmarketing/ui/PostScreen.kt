package sg.com.tertiarycourses.lahlahmarketing.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.OpenInNew
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material.icons.outlined.ContentCopy
import androidx.compose.material.icons.outlined.Schedule
import androidx.compose.material.icons.outlined.Share
import androidx.compose.material.icons.outlined.Upload
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.delay
import sg.com.tertiarycourses.lahlahmarketing.Api
import sg.com.tertiarycourses.lahlahmarketing.AppModel
import sg.com.tertiarycourses.lahlahmarketing.Group
import sg.com.tertiarycourses.lahlahmarketing.LAHLAH_POST
import sg.com.tertiarycourses.lahlahmarketing.Network
import sg.com.tertiarycourses.lahlahmarketing.Phase
import sg.com.tertiarycourses.lahlahmarketing.Post
import sg.com.tertiarycourses.lahlahmarketing.PostLink
import sg.com.tertiarycourses.lahlahmarketing.State
import sg.com.tertiarycourses.lahlahmarketing.summary

@Composable
fun PostScreen(model: AppModel, id: String, pad: PaddingValues) = Refreshing(model, pad) {
    val context = LocalContext.current
    val post = model.post(id)
    Box(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).testTag("post"), Alignment.TopCenter) {
        Column(Modifier.widthIn(max = 640.dp).fillMaxWidth().padding(16.dp), Arrangement.spacedBy(12.dp)) {
            // Moved over so the arrow lines up with the title.
            IconButton({ model.open = null }, Modifier.offset(x = (-12).dp)) { Icon(Icons.AutoMirrored.Filled.ArrowBack, "Back to your posts") }
            if (post == null) {
                // Opened from a notification, before the list has arrived.
                if (model.posts == null && model.problem == null) CircularProgressIndicator(Modifier.align(Alignment.CenterHorizontally))
                else Section("This post isn't in your newest 30") { Quiet("Look for it in History on the LahLah Post website.") }
                return@Column
            }
            Text(post.heading, Modifier.semantics { heading() }, style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
            Column(Modifier.padding(bottom = 8.dp), Arrangement.spacedBy(4.dp)) {
                Text(post.summary(rememberNow()), fontWeight = FontWeight.SemiBold)
                Quiet("${if (post.scheduledDate == null) "Sent" else "Scheduled for"} ${post.date.shown("EEEEdMMMMyyyyjmm")}")
            }
            post.platforms.forEach { NetworkCard(post, it, model.phase == Phase.DEMO) }
            if (Group.of(post) == Group.ATTENTION) TextButton({ context.openLink(LAHLAH_POST) }, contentPadding = PaddingValues(0.dp)) { Text("Open LahLah Post to send it again") }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun NetworkCard(post: Post, platform: String, demo: Boolean) = Section {
    val context = LocalContext.current
    val clipboard = LocalClipboardManager.current
    val result = post.results.getValue(platform)
    val name = Network.nameOf(platform)
    val link = post.link(platform)
    var copied by remember { mutableStateOf(false) }
    var sample by remember { mutableStateOf(false) }
    LaunchedEffect(copied) { if (copied) { delay(4000); copied = false } }

    val (label, icon, colour) = look(result.state)
    Row(Modifier.semantics(mergeDescendants = true) {}, Arrangement.spacedBy(12.dp), Alignment.CenterVertically) {
        NetworkIcon(platform, 28.dp)
        Column {
            Text(name, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                Icon(icon, null, Modifier.size(18.dp), colour)
                Text(label, color = colour, style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.SemiBold)
            }
        }
    }
    if (result.state == State.FAILED) Text(Api.forPhone(result.error) ?: "$name didn't say why.", style = MaterialTheme.typography.bodyMedium)
    if (link != null) {
        if (link.isProfileOnly) Quiet("TikTok hasn't given this video its own link yet. This one opens your profile.")
        Text(link.url, style = MaterialTheme.typography.bodySmall, fontFamily = FontFamily.Monospace, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 2, overflow = TextOverflow.Ellipsis)
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            val inside = PaddingValues(horizontal = 14.dp)
            Button({ if (demo) sample = true else context.openLink(link.url) }, Modifier.testTag("open-$platform").semantics { contentDescription = "Open on $name" },
                colors = ButtonDefaults.buttonColors(EmberDeep, Color.White), contentPadding = inside) { Labelled(Icons.AutoMirrored.Filled.OpenInNew, "Open") }
            FilledTonalButton({ clipboard.setText(AnnotatedString(link.url)); copied = true }, Modifier.testTag("copy-$platform"), contentPadding = inside) {
                if (copied) Labelled(Icons.Filled.Check, "Copied") else Labelled(Icons.Outlined.ContentCopy, "Copy link")
            }
            FilledTonalButton({ context.share(link.url, post.heading) }, Modifier.testTag("share-$platform"), contentPadding = inside) { Labelled(Icons.Outlined.Share, "Share") }
        }
    } else if (result.state == State.LIVE) {
        Quiet(if (result.url == null || platform in PostLink.hosts) "$name hasn't given a link to this post. Look for it in the $name app." else "Open this one from History on the LahLah Post website.")
    }
    if (sample) Notice("This is a sample post", "With your own posts, this opens $name.") { sample = false }
}

@Composable
private fun Labelled(icon: ImageVector, text: String) = Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
    Icon(icon, null, Modifier.size(18.dp))
    Text(text)
}

@Composable
private fun look(state: State): Triple<String, ImageVector, Color> = when (state) {
    State.WAITING -> Triple("Waiting", Icons.Outlined.Schedule, MaterialTheme.colorScheme.onSurfaceVariant)
    State.PUBLISHING -> Triple("Publishing", Icons.Outlined.Upload, MaterialTheme.colorScheme.primary)
    State.LIVE -> Triple("Live", Icons.Filled.CheckCircle, good)
    State.FAILED -> Triple("Failed", Icons.Filled.Warning, MaterialTheme.colorScheme.error)
}
