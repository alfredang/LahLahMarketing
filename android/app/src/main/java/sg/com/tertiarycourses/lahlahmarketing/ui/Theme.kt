package sg.com.tertiarycourses.lahlahmarketing.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Public
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.max
import sg.com.tertiarycourses.lahlahmarketing.Network
import sg.com.tertiarycourses.lahlahmarketing.R

// The LahLah family look: warm paper, dark ink and one ember accent, with white cards.

/** The brand ember, for button fills. Its text is dark ink: white is too faint on it. */
val Ember = Color(0xFFE8743B)
val Ink = Color(0xFF1C1B19)
/** A deeper ember that carries white text in light and dark. */
val EmberDeep = Color(0xFFB24A18)
val GoodOnDark = Color(0xFF6FD69B)

private val Light = lightColorScheme(
    primary = EmberDeep, onPrimary = Color.White, primaryContainer = Color(0xFFFBDCC8), onPrimaryContainer = Color(0xFF5C2611), inversePrimary = Color(0xFFF2935F),
    secondary = Color(0xFF7C300E), onSecondary = Color.White, secondaryContainer = Color(0xFFFBDCC8), onSecondaryContainer = Color(0xFF5C2611),
    tertiary = EmberDeep, onTertiary = Color.White, tertiaryContainer = Color(0xFFFBDCC8), onTertiaryContainer = Color(0xFF5C2611),
    background = Color(0xFFF3F1EB), onBackground = Ink, surface = Color(0xFFF3F1EB), onSurface = Ink,
    surfaceVariant = Color(0xFFECE9E0), onSurfaceVariant = Color(0xFF595750), outline = Color(0xFF868277), outlineVariant = Color(0xFFDDD9CD),
    inverseSurface = Ink, inverseOnSurface = Color(0xFFF3F1EB), surfaceTint = EmberDeep, surfaceBright = Color.White, surfaceDim = Color(0xFFDDD9CD),
    surfaceContainerLowest = Color.White, surfaceContainerLow = Color.White, surfaceContainer = Color.White,
    surfaceContainerHigh = Color(0xFFFBF9F4), surfaceContainerHighest = Color(0xFFECE9E0), error = Color(0xFFB3261E),
)
private val Dark = darkColorScheme(
    primary = Color(0xFFF2935F), onPrimary = Ink, primaryContainer = Color(0xFF64321A), onPrimaryContainer = Color(0xFFFBDCC8), inversePrimary = EmberDeep,
    secondary = Color(0xFFF3AE86), onSecondary = Ink, secondaryContainer = Color(0xFF64321A), onSecondaryContainer = Color(0xFFFBDCC8),
    tertiary = Color(0xFFF2935F), onTertiary = Ink, tertiaryContainer = Color(0xFF64321A), onTertiaryContainer = Color(0xFFFBDCC8),
    background = Ink, onBackground = Color(0xFFF3F1EB), surface = Ink, onSurface = Color(0xFFF3F1EB),
    surfaceVariant = Color(0xFF403D38), onSurfaceVariant = Color(0xFFB8B4AA), outline = Color(0xFF8F8B80), outlineVariant = Color(0xFF454239),
    inverseSurface = Color(0xFFF3F1EB), inverseOnSurface = Ink, surfaceTint = Color(0xFFF2935F), surfaceBright = Color(0xFF403D38), surfaceDim = Ink,
    surfaceContainerLowest = Color(0xFF2D2B28), surfaceContainerLow = Color(0xFF2D2B28), surfaceContainer = Color(0xFF2D2B28),
    surfaceContainerHigh = Color(0xFF353330), surfaceContainerHighest = Color(0xFF403D38), error = Color(0xFFFFB4AB),
)

@Composable
fun AppTheme(content: @Composable () -> Unit) =
    MaterialTheme(colorScheme = if (isSystemInDarkTheme()) Dark else Light) {
        Surface(color = MaterialTheme.colorScheme.background, content = content)
    }

val good @Composable get() = if (isSystemInDarkTheme()) GoodOnDark else Color(0xFF137A43)

private val play = Path().apply { moveTo(3.5f, 8f); lineTo(13.5f, 14f); lineTo(3.5f, 20f); close() }
private val climb = Path().apply { moveTo(13.5f, 14f); lineTo(21f, 4.5f); moveTo(14.8f, 4.5f); lineTo(21f, 4.5f); lineTo(21f, 10.7f) }

/** The mark from the app icon, drawn on the same 24-point grid: a play shape meeting a path that climbs.
 *  ios/scripts/icon/make_icon.swift draws the same points. */
@Composable
fun MarketingMark(size: Dp) = Canvas(Modifier.size(size)) {
    val line = Stroke(2f, cap = StrokeCap.Round, join = StrokeJoin.Round)
    scale(this.size.width / 24, Offset.Zero) {
        drawPath(play, Ember)
        drawPath(play, Ink, style = line)
        drawPath(climb, Ink, style = line)
    }
}

/** The logo: the same disc, ember ring and mark as the app icon. */
@Composable
fun LogoMark(size: Dp) = Box(
    Modifier.size(size).background(Color.White, CircleShape).border(max(1.5.dp, size * 0.067f), Ember, CircleShape),
    contentAlignment = Alignment.Center,
) { MarketingMark(size * 0.585f) }

@Composable
fun NetworkIcon(platform: String, size: Dp) {
    val known = Network.of(platform)
    if (known != null) Image(painterResource(known.icon), null, Modifier.size(size))
    else Icon(Icons.Outlined.Public, null, Modifier.size(size), MaterialTheme.colorScheme.onSurfaceVariant)
}

@Composable
fun Section(title: String? = null, content: @Composable ColumnScope.() -> Unit) =
    Surface(shape = RoundedCornerShape(20.dp), color = MaterialTheme.colorScheme.surfaceContainerLow, modifier = Modifier.fillMaxWidth()) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            title?.let { Text(it, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, modifier = Modifier.semantics { heading() }) }
            content()
        }
    }

@Composable
fun BigButton(text: String, onClick: () -> Unit, modifier: Modifier = Modifier, enabled: Boolean = true, busy: Boolean = false) =
    Button(onClick, modifier.fillMaxWidth().heightIn(min = 52.dp), enabled = enabled && !busy, shape = RoundedCornerShape(16.dp),
        colors = ButtonDefaults.buttonColors(Ember, Ink, MaterialTheme.colorScheme.onSurface.copy(alpha = 0.12f), MaterialTheme.colorScheme.onSurfaceVariant)) {
        if (busy) CircularProgressIndicator(Modifier.size(22.dp), strokeWidth = 2.dp) else Text(text, style = MaterialTheme.typography.titleMedium)
    }

@Composable
fun Quiet(text: String, modifier: Modifier = Modifier) =
    Text(text, modifier, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)

@Composable
fun Problem(text: String, modifier: Modifier = Modifier) = Text(text, modifier, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.error)
