package sg.com.tertiarycourses.lahlahmarketing

import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.assertIsOn
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.createEmptyComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performScrollToNode
import androidx.compose.ui.test.performTextInput
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import java.io.File
import org.junit.Assume.assumeTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

/** Instrumentation arguments: server (ios/scripts/fake_server.py), theme (LIGHT or DARK), shots (a name put before each screenshot). */
@RunWith(AndroidJUnit4::class)
class FollowFlowTest {
    @get:Rule val compose = createEmptyComposeRule()
    private val instrumentation = InstrumentationRegistry.getInstrumentation()
    private val context = instrumentation.targetContext
    private val args = InstrumentationRegistry.getArguments()

    private fun await(m: SemanticsMatcher, millis: Long = 20_000) = compose.waitUntil(millis) { compose.onAllNodes(m).fetchSemanticsNodes().isNotEmpty() }
    private fun gone(m: SemanticsMatcher, millis: Long) = compose.waitUntil(millis) { compose.onAllNodes(m).fetchSemanticsNodes().isEmpty() }
    private fun tag(t: String) = compose.onNodeWithTag(t)
    private fun text(t: String) = compose.onNodeWithText(t)

    private fun shot(name: String) {
        val before = args.getString("shots") ?: return
        compose.waitForIdle()
        Thread.sleep(700)
        val file = File(context.getExternalFilesDir(null), "$before-$name.png")
        instrumentation.uiAutomation.takeScreenshot()?.let { b -> file.outputStream().use { b.compress(Bitmap.CompressFormat.PNG, 100, it) } }
    }

    @Before fun look() {
        context.getSharedPreferences("look", Context.MODE_PRIVATE).edit().putString("theme", args.getString("theme") ?: "LIGHT").commit()
        if (android.os.Build.VERSION.SDK_INT >= 33) instrumentation.uiAutomation.grantRuntimePermission(context.packageName, android.Manifest.permission.POST_NOTIFICATIONS)
    }

    private fun open(server: String? = null, block: () -> Unit) {
        val intent = Intent(context, MainActivity::class.java).putExtra("reset", true).putExtra("server", server)
        ActivityScenario.launch<MainActivity>(intent).use { await(hasTestTag("email")); block() }
    }

    @Test fun samplePosts() = open {
        tag("submit").assertIsNotEnabled()
        shot("sign-in")
        tag("demo").performScrollTo().performClick()
        await(hasText("Coming up"))
        shot("posts")
        tag("notify-yes").performClick()
        gone(hasTestTag("notify-yes"), 5_000)
        tag("posts").performScrollToNode(hasTestTag("post-demo-noodles"))
        tag("post-demo-noodles").performClick()
        await(hasTestTag("open-tiktok"))
        compose.onNodeWithTag("open-youtube").assertDoesNotExist()
        shot("post-publishing")
        await(hasTestTag("open-youtube"), 70_000) // the link appears without a pull to refresh
        shot("post-live")
        tag("open-youtube").performScrollTo().performClick()
        text("This is a sample post").assertIsDisplayed()
        text("OK").performClick()
        compose.onNodeWithText("Posts").performClick()
        await(hasTestTag("posts"))
        tag("posts").performScrollToNode(hasTestTag("attention"))
        tag("attention").performClick()
        await(hasTestTag("post-demo-laksa"))
        shot("posts-attention")
        tag("post-demo-laksa").performClick()
        text("Instagram needs you to connect your account again.").performScrollTo().assertIsDisplayed()
        shot("post-failed")
        text("Settings").performClick()
        tag("notify").performScrollTo().assertIsOn()
        shot("settings")
        // Last, because Android covers the corner with what was copied.
        text("Posts").performClick()
        await(hasTestTag("copy-youtube"))
        tag("copy-youtube").performScrollTo().performClick()
        text("Copied").assertExists()
    }

    /** The real sign-in and list, against the fake server. */
    @Test fun signInAgainstAServer() {
        val server = args.getString("server")
        assumeTrue("no server given", server != null)
        open(server) {
            tag("email").performTextInput("sunny@example.com")
            tag("submit").performScrollTo().performClick()
            await(hasTestTag("code"))
            tag("code").performTextInput("000000")
            await(hasTestTag("error"))
            tag("code").performTextInput("123456")
            await(hasTestTag("posts"))
            await(hasText("Publishing now"))
            compose.onNodeWithTag("post-d1").assertDoesNotExist()
            tag("notify-no").performClick()
            gone(hasText("Publishing now"), 50_000)
            tag("posts").performScrollToNode(hasTestTag("post-l1"))
            tag("post-l1").performClick()
            await(hasTestTag("open-tiktok"))
            compose.onNodeWithTag("open-youtube").assertDoesNotExist()
            compose.onNodeWithTag("open-instagram").assertDoesNotExist()
            shot("post-odd-links")
            text("Settings").performClick()
            await(hasText("sunny@example.com"))
            tag("sign-out").performClick()
            text("Sign out now").performClick()
            await(hasTestTag("email"))
        }
    }
}
