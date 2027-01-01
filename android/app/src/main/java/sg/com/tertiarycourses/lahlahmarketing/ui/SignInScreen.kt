package sg.com.tertiarycourses.lahlahmarketing.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.border
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.displayCutout
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.systemBars
import androidx.compose.foundation.layout.union
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.relocation.BringIntoViewRequester
import androidx.compose.foundation.relocation.bringIntoViewRequester
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TextField
import androidx.compose.material3.TextFieldDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.LinkAnnotation
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextLinkStyles
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.withLink
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.launch
import sg.com.tertiarycourses.lahlahmarketing.ApiException
import sg.com.tertiarycourses.lahlahmarketing.AppModel
import sg.com.tertiarycourses.lahlahmarketing.Network

const val PRIVACY = "https://www.tertiaryinfotech.com/privacy"
const val TERMS = "https://www.tertiaryinfotech.com/terms"

private enum class Step { EMAIL, CODE, PASSWORD }

@OptIn(ExperimentalFoundationApi::class)
@Composable
fun SignInScreen(model: AppModel) {
    var step by rememberSaveable { mutableStateOf(Step.EMAIL) }
    var email by rememberSaveable { mutableStateOf("") }
    var code by rememberSaveable { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    var typing by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    val box = remember { FocusRequester() }
    // Not set again after the screen is rebuilt, so turning the phone doesn't bring up the keyboard.
    var moved by remember { mutableStateOf(false) }
    fun go(to: Step) { step = to; moved = true }
    LaunchedEffect(step) { if (moved) box.requestFocus() }

    val ready = when (step) {
        Step.EMAIL -> '@' in email
        Step.CODE -> code.length == 6
        Step.PASSWORD -> '@' in email && password.isNotEmpty()
    }
    fun submit() {
        if (busy) return
        busy = true
        error = null
        scope.launch {
            try {
                when (step) {
                    Step.EMAIL -> { model.api.requestCode(email.trim()); go(Step.CODE) }
                    Step.CODE -> { model.api.verify(email.trim(), code); model.signedIn() }
                    Step.PASSWORD -> { model.api.logIn(email.trim(), password); model.signedIn() }
                }
            } catch (e: ApiException) {
                error = e.message
                // An empty box is ready for another try.
                if (step == Step.CODE) code = ""
            }
            busy = false
        }
    }
    BackHandler(step != Step.EMAIL) { go(Step.EMAIL); error = null; code = "" }

    val welcome = @Composable {
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(Modifier.padding(bottom = 4.dp), Arrangement.spacedBy(10.dp), Alignment.CenterVertically) {
                LogoMark(38.dp)
                Text(buildAnnotatedString {
                    append("LahLah ")
                    withStyle(SpanStyle(MaterialTheme.colorScheme.primary)) { append("Marketing") }
                }, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
            }
            Text("See it go live", Modifier.semantics { heading() }, fontSize = 38.sp, lineHeight = 43.sp, letterSpacing = (-0.8).sp, fontWeight = FontWeight.ExtraBold)
            Text("Follow the videos and posts you send with LahLah Post, and get each YouTube, TikTok and Instagram link once it's up.",
                style = MaterialTheme.typography.bodyLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
    val fields = @Composable {
        Column(Modifier.onFocusChanged { typing = it.hasFocus }, Arrangement.spacedBy(12.dp)) {
            model.signInNotice?.let { Text(it) }
            if (step == Step.CODE) {
                Text("We sent a 6-digit code to ${email.trim()}.")
                SignInBox(code, { new -> code = new.filter(Char::isDigit).take(6); if (code.length == 6) submit() }, "6-digit code", Modifier.focusRequester(box).testTag("code"),
                    KeyboardOptions(keyboardType = KeyboardType.NumberPassword, imeAction = ImeAction.Done))
            } else {
                SignInBox(email, { email = it }, "The email you use for LahLah Post", Modifier.focusRequester(box).testTag("email"),
                    KeyboardOptions(keyboardType = KeyboardType.Email, imeAction = if (step == Step.EMAIL) ImeAction.Done else ImeAction.Next)) { if (ready) submit() }
                if (step == Step.PASSWORD) SignInBox(password, { password = it }, "Password", Modifier.testTag("password"),
                    KeyboardOptions(keyboardType = KeyboardType.Password, imeAction = ImeAction.Done), PasswordVisualTransformation()) { if (ready) submit() }
            }
            error?.let { Problem(it, Modifier.testTag("error")) }
            BigButton(if (step == Step.EMAIL) "Email me a code" else "Sign in", ::submit, Modifier.testTag("submit"), ready, busy)
        }
    }
    val rest = @Composable {
        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
            TextButton({ go(if (step == Step.EMAIL) Step.PASSWORD else Step.EMAIL); error = null; code = "" }, enabled = !busy, contentPadding = PaddingValues(0.dp)) {
                Text(when (step) { Step.EMAIL -> "Use a password instead"; Step.CODE -> "Use another email"; Step.PASSWORD -> "Email me a code instead" })
            }
            TextButton(model::startDemo, Modifier.testTag("demo"), enabled = !busy, contentPadding = PaddingValues(0.dp)) { Text("Look around with sample posts") }
            val link = TextLinkStyles(SpanStyle(color = MaterialTheme.colorScheme.primary, fontWeight = FontWeight.Medium))
            Text(buildAnnotatedString {
                append("New here? Signing in with a code makes your LahLah Post account. By continuing you agree to the ")
                withLink(LinkAnnotation.Url(TERMS, link)) { append("Terms") }
                append(" and ")
                withLink(LinkAnnotation.Url(PRIVACY, link)) { append("Privacy Policy") }
                append(".")
            }, Modifier.padding(top = 8.dp), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }

    BoxWithConstraints(Modifier.fillMaxSize().windowInsetsPadding(WindowInsets.systemBars.union(WindowInsets.displayCutout).only(WindowInsetsSides.Horizontal + WindowInsetsSides.Top))) {
        // Judged by width alone: the height shrinks with the keyboard, and switching then would rebuild the box being typed in.
        val wide = maxWidth >= 840.dp
        val height = maxHeight
        val scroll = rememberScrollState()
        val form = remember { BringIntoViewRequester() }
        // Brings the button above the keyboard too, not just the box being typed in.
        LaunchedEffect(typing, step, scroll.viewportSize) { if (typing) form.bringIntoView() }

        Box(Modifier.fillMaxSize().imePadding().verticalScroll(scroll), Alignment.TopCenter) {
            if (wide) Row(Modifier.widthIn(max = 1000.dp).heightIn(min = height).navigationBarsPadding().padding(32.dp), Arrangement.spacedBy(56.dp), Alignment.CenterVertically) {
                Column(Modifier.weight(1f), Arrangement.spacedBy(20.dp)) {
                    welcome()
                    Box(Modifier.bringIntoViewRequester(form)) { fields() }
                    rest()
                }
                Box(Modifier.weight(1f)) { SamplePostCard() }
            } else Column(Modifier.widthIn(max = 520.dp).navigationBarsPadding().padding(24.dp), Arrangement.spacedBy(20.dp)) {
                welcome()
                SamplePostCard()
                Box(Modifier.bringIntoViewRequester(form)) { fields() }
                rest()
            }
        }
    }
}

/** What the app does, in one picture: a post with its three links up. */
@Composable
private fun SamplePostCard() = Box(Modifier.clearAndSetSemantics { contentDescription = "Example: a video that is live on YouTube, TikTok and Instagram" }) {
    Section("Chilli oil noodles in ten minutes") {
        listOf("youtube", "tiktok", "instagram").forEach { n ->
            Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) {
                NetworkIcon(n, 24.dp)
                Text(Network.nameOf(n), Modifier.weight(1f))
                Icon(Icons.Filled.CheckCircle, null, Modifier.size(18.dp), good)
                Text("Live", color = good, fontWeight = FontWeight.SemiBold)
            }
        }
    }
}

/** A white box with an edge, so it can't be taken for the greyed-out button below it. */
@Composable
private fun SignInBox(value: String, onChange: (String) -> Unit, label: String, modifier: Modifier, keyboard: KeyboardOptions, shown: VisualTransformation = VisualTransformation.None, onDone: () -> Unit = {}) {
    val touch = remember { MutableInteractionSource() }
    val focused by touch.collectIsFocusedAsState()
    val colors = MaterialTheme.colorScheme
    TextField(value, onChange, modifier.fillMaxWidth().border(if (focused) 2.dp else 1.dp, if (focused) colors.primary else colors.outline, RoundedCornerShape(14.dp)),
        label = { Text(label) }, singleLine = true, visualTransformation = shown, keyboardOptions = keyboard, keyboardActions = KeyboardActions(onDone = { onDone() }),
        interactionSource = touch, shape = RoundedCornerShape(14.dp),
        colors = TextFieldDefaults.colors(focusedContainerColor = colors.surfaceContainerLow, unfocusedContainerColor = colors.surfaceContainerLow,
            focusedIndicatorColor = Color.Transparent, unfocusedIndicatorColor = Color.Transparent))
}
