package sg.com.tertiarycourses.lahlahmarketing.ui

import android.Manifest
import android.os.Build
import android.text.format.DateFormat
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlinx.coroutines.launch
import sg.com.tertiarycourses.lahlahmarketing.AppModel
import sg.com.tertiarycourses.lahlahmarketing.Board
import sg.com.tertiarycourses.lahlahmarketing.Group
import sg.com.tertiarycourses.lahlahmarketing.Network
import sg.com.tertiarycourses.lahlahmarketing.Phase
import sg.com.tertiarycourses.lahlahmarketing.Post
import sg.com.tertiarycourses.lahlahmarketing.summary

/** In the phone's own time zone and order; [parts] are the fields to show, as in "EEEdMMMjmm". */
fun Instant.shown(parts: String): String =
    atZone(ZoneId.systemDefault()).format(DateTimeFormatter.ofPattern(DateFormat.getBestDateTimePattern(Locale.getDefault(), parts)))

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun Refreshing(model: AppModel, pad: PaddingValues, content: @Composable () -> Unit) {
    var pulling by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    PullToRefreshBox(pulling, { pulling = true; scope.launch { model.load(); pulling = false } }, Modifier.fillMaxSize().padding(pad)) { content() }
}

@Composable
fun PostsScreen(model: AppModel, list: LazyListState, pad: PaddingValues) = Refreshing(model, pad) {
    val now = rememberNow()
    val scope = rememberCoroutineScope()
    val posts = model.posts
    val board = Board.of(posts.orEmpty())
    val waiting = board.firstOrNull { it.first == Group.ATTENTION }?.second?.size ?: 0
    val problem = model.problem

    Box(Modifier.fillMaxSize(), Alignment.TopCenter) {
        LazyColumn(Modifier.widthIn(max = 640.dp).fillMaxSize().testTag("posts"), list, PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            item("title") { Text("Posts", Modifier.semantics { heading() }, style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold) }
            if (posts == null) {
                item("state") {
                    if (problem == null) Row(Modifier.padding(vertical = 40.dp), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) { CircularProgressIndicator(Modifier.size(24.dp), strokeWidth = 2.dp); Text("Getting your posts") }
                    else Section("Can't get your posts") { Quiet(problem); BigButton("Try again", { scope.launch { model.load() } }) }
                }
                return@LazyColumn
            }
            if (model.phase == Phase.DEMO) item("sample") { SampleNotice(model::signOut) }
            if (problem != null) item("problem") { Problem("$problem This is how things were at ${model.updated?.shown("jmm")}.") }
            if (waiting > 0 && board.size > 1) item("attention") {
                // That group is last, so a long list would hide it.
                AttentionBanner(waiting) { scope.launch { list.animateScrollToItem((list.layoutInfo.totalItemsCount - waiting - 2).coerceAtLeast(0)) } }
            }
            if (model.notify == null && board.isNotEmpty()) item("offer") { NotifyOffer(model) }
            board.forEach { (group, found) ->
                item(group.name) { Text(group.label, Modifier.padding(top = 10.dp).semantics { heading() }, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold) }
                items(found, { it.id }) { PostRow(it, group, now) { model.open = it.id } }
            }
            item("foot") {
                if (board.isEmpty()) Section("Nothing sent yet") { Quiet("Send or schedule a video with LahLah Post, and it shows up here with its links.") }
                else Quiet("Your 30 newest posts. Times are in your phone's time zone.")
            }
        }
    }
}

@Composable
private fun PostRow(post: Post, group: Group, now: Instant, onClick: () -> Unit) {
    val whole = post.date.shown("EEEdMMMjmm")
    val summary = post.summary(now)
    Surface(onClick, Modifier.fillMaxWidth().testTag("post-${post.id}"), shape = RoundedCornerShape(20.dp), color = MaterialTheme.colorScheme.surfaceContainerLow) {
        Row(Modifier.padding(16.dp).clearAndSetSemantics { contentDescription = "${post.heading}. ${Network.list(post.platforms)}. $summary. $whole" }, Arrangement.spacedBy(12.dp)) {
            Column(Modifier.weight(1f), Arrangement.spacedBy(8.dp)) {
                Text(post.heading, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold, maxLines = 3, overflow = TextOverflow.Ellipsis)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) { post.platforms.forEach { NetworkIcon(it, 20.dp) } }
                Text(summary, style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.SemiBold, color = when (group) {
                    Group.COMING_UP, Group.PUBLISHING -> MaterialTheme.colorScheme.primary
                    Group.LIVE -> good
                    Group.ATTENTION -> MaterialTheme.colorScheme.error
                })
                Quiet(whole)
            }
            if (group == Group.PUBLISHING) CircularProgressIndicator(Modifier.size(20.dp), strokeWidth = 2.dp)
            Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, null, tint = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

@Composable
private fun AttentionBanner(count: Int, onClick: () -> Unit) {
    val red = MaterialTheme.colorScheme.error
    Surface(onClick, Modifier.fillMaxWidth().testTag("attention"), shape = RoundedCornerShape(14.dp), color = red.copy(alpha = 0.12f), contentColor = red) {
        Row(Modifier.padding(14.dp), Arrangement.spacedBy(10.dp), Alignment.CenterVertically) {
            Icon(Icons.Filled.Warning, null)
            Text(if (count == 1) "1 post needs attention" else "$count posts need attention", Modifier.weight(1f), fontWeight = FontWeight.SemiBold)
            Icon(Icons.Filled.KeyboardArrowDown, null)
        }
    }
}

@Composable
private fun SampleNotice(onSignIn: () -> Unit) =
    Surface(Modifier.fillMaxWidth(), shape = RoundedCornerShape(14.dp), color = Ember.copy(alpha = 0.16f)) {
        Row(Modifier.padding(start = 14.dp, end = 4.dp), verticalAlignment = Alignment.CenterVertically) {
            Text("These are sample posts.", Modifier.weight(1f), style = MaterialTheme.typography.bodyMedium)
            TextButton(onSignIn, Modifier.testTag("leave-demo")) { Text("Sign in") }
        }
    }

/** Returns what to call to turn notifications on, asking the phone first if it has to be asked.
 *  [onBlocked] runs when the phone says no. */
@Composable
fun rememberTurnOn(model: AppModel, onBlocked: () -> Unit): () -> Unit {
    val ask = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { model.setNotify(model.notifyAllowed); if (!model.notifyAllowed) onBlocked() }
    return {
        when {
            model.notifyAllowed -> model.setNotify(true)
            Build.VERSION.SDK_INT >= 33 -> ask.launch(Manifest.permission.POST_NOTIFICATIONS)
            else -> { model.setNotify(false); onBlocked() }
        }
    }
}

/** Asked once, in the app's own words, before the phone's own question. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun NotifyOffer(model: AppModel) = Section("Hear when a link is up?") {
    val turnOn = rememberTurnOn(model) {}
    Quiet("A notification when your video goes live. Your phone decides when this app may check, so it can come some time after.")
    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        Button(turnOn, Modifier.testTag("notify-yes"), colors = ButtonDefaults.buttonColors(EmberDeep, androidx.compose.ui.graphics.Color.White)) { Text("Notify me") }
        TextButton({ model.setNotify(false) }, Modifier.testTag("notify-no")) { Text("Not now") }
    }
}
