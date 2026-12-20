import { ReactNode } from "react";
import { Text, View } from "react-native";
import { Circle, Ellipse, G, Path, Rect, Svg } from "react-native-svg";

import { shadeHex } from "@/lib/color";
import { ItemSlug } from "@/lib/inventory";

/**
 * Crystal — the grape companion.
 *
 * Look "Inked" with Mochi eyes (chosen 2026-12-02): a soft, flat pastel
 * grape with a warm hand-drawn outline, like a sticker or picture book.
 * Small dot eyes sit low and wide, with rosy cheeks. No glossy 3D shading.
 * Each mood changes only the brows, eyes and mouth, so it stays calm.
 *
 * Drawn in a 100 × 130 box (the size prop is the width).
 */

const FILL = "#CDB6EA"; // flat pastel lavender
const SHADE = "#A98BD4"; // the soft lower curve inside the body
const LINE = "#4A3448"; // warm outline and face ink
const BLUSH = "#F5A7B8";
const LEAF = "#8DBB78";
const TEAR = "#8EC5E8";

// Body outline, shared by the fill and the outline stroke.
const BODY =
  "M 50 30 C 78 30 94 54 94 80 C 94 106 74 122 50 122 C 26 122 6 106 6 80 C 6 54 22 30 50 30 Z";

type Mood =
  | "default"
  | "happy"
  | "sadnessLow" // pensiveness — a quiet, soft sadness
  | "sadness" // sadness / grief — with a tear
  | "fear"
  | "surprise"
  | "anger"
  | "disgust"
  | "trust"
  | "bad"
  | "anticipation"
  | "cheeky"
  | "wink";

type Props = {
  emotionPrimary?: string;
  /**
   * Specific Plutchik intensity word (e.g. "pensiveness", "sadness", "grief").
   * Low-intensity sadness (pensiveness) gets a softer face than grief.
   */
  plutchikEmotion?: string;
  size?: number;
  message?: string;
  /** Backpack items equipped on the grape (e.g. "hat" → knit beanie). */
  equipped?: ItemSlug[];
  /** The person's chosen grape color (2026-12-16). Defaults to lavender. */
  color?: string | null;
  /** Skip the gentle float (for small grapes in lists). */
  still?: boolean;
};

function moodFromPrimary(primary?: string, intensity?: string): Mood {
  switch (primary) {
    case "happy":
    case "joy":
      return "happy";
    case "sad":
    case "sadness":
      if (intensity === "pensiveness") return "sadnessLow";
      return "sadness";
    case "fear":
    case "fearful":
      return "fear";
    case "surprise":
    case "surprised":
      return "surprise";
    case "anger":
    case "angry":
      return "anger";
    case "disgust":
    case "disgusted":
      return "disgust";
    case "trust":
      return "trust";
    case "bad":
      return "bad";
    case "anticipation":
      return "anticipation";
    // Photo booth faces (2026-12-20).
    case "cheeky":
      return "cheeky";
    case "wink":
      return "wink";
    default:
      return "default";
  }
}

export function GrapeCompanion({
  emotionPrimary,
  plutchikEmotion,
  size = 80,
  message,
  equipped,
  color,
  still,
}: Props) {
  const fill = color && /^#[0-9a-fA-F]{6}$/.test(color) ? color : FILL;
  const shade = color && /^#[0-9a-fA-F]{6}$/.test(color) ? shadeHex(color, 30) : SHADE;
  const hasHat = !!equipped?.includes("hat");
  const mood = moodFromPrimary(emotionPrimary, plutchikEmotion);

  return (
    <View className="items-center">
      {message && (
        <View
          className="grape-message mb-2 rounded-tile bg-surface px-3 py-1.5"
          style={{
            shadowColor: "#2D2520",
            shadowOpacity: 0.08,
            shadowRadius: 8,
            shadowOffset: { width: 0, height: 2 },
            borderWidth: 1,
            borderColor: LINE + "22",
          }}
        >
          <Text className="font-body text-xs font-medium text-ink">{message}</Text>
        </View>
      )}

      <View className={still ? undefined : "grape-float"}>
        <Svg width={size} height={size * 1.3} viewBox="0 0 100 130">
          {/* Stem and leaf (hidden under the hat) */}
          {!hasHat && (
            <G>
              <Path
                d="M 50 32 C 50 24 51 20 54 15"
                stroke={LINE}
                strokeWidth={3}
                fill="none"
                strokeLinecap="round"
              />
              <Path
                d="M 54 17 C 61 9 71 10 75 15 C 69 20 60 21 54 17 Z"
                fill={LEAF}
                stroke={LINE}
                strokeWidth={2.4}
                strokeLinejoin="round"
              />
            </G>
          )}

          {/* Cream sticker edge behind the outline, so the grape reads on
              dark night skies as well as light ones */}
          <Path d={BODY} fill="none" stroke="#FFF6E3" strokeWidth={8} opacity={0.6} strokeLinejoin="round" />

          {/* Body: flat fill, a soft lower curve, one small shine, outline */}
          <Path d={BODY} fill={fill} />
          <Path
            d="M 22 104 C 32 114 42 117 50 117 C 60 117 70 113 78 104"
            stroke={shade}
            strokeWidth={9}
            fill="none"
            strokeLinecap="round"
            opacity={0.55}
          />
          <Ellipse
            cx="30"
            cy="52"
            rx="8"
            ry="5"
            fill="#FFFFFF"
            opacity={0.5}
            transform="rotate(-30 30 52)"
          />
          <Path d={BODY} fill="none" stroke={LINE} strokeWidth={3} strokeLinejoin="round" />

          {hasHat && <Beanie />}

          {/* Cheeks */}
          <Ellipse cx="24" cy="96" rx="7.5" ry="4.2" fill={BLUSH} opacity={0.9} />
          <Ellipse cx="76" cy="96" rx="7.5" ry="4.2" fill={BLUSH} opacity={0.9} />

          {face(mood)}
        </Svg>
      </View>
    </View>
  );
}

// ─── Face ───────────────────────────────────────────────────────────────────
// Dot eyes at (37, 86) and (63, 86); mouth around y 96. SVG y grows downward.

const stroke = (w = 2.6) => ({
  stroke: LINE,
  strokeWidth: w,
  fill: "none",
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
});

const dots = (r = 4.2, y = 86): ReactNode => (
  <>
    <Circle cx="37" cy={y} r={r} fill={LINE} />
    <Circle cx="63" cy={y} r={r} fill={LINE} />
  </>
);

function face(mood: Mood): ReactNode {
  switch (mood) {
    case "happy":
      return (
        <>
          <Path d="M 31 88 Q 37 80 43 88" {...stroke(3)} />
          <Path d="M 57 88 Q 63 80 69 88" {...stroke(3)} />
          <Path d="M 43 94 Q 50 104 57 94 Z" fill={LINE} />
        </>
      );
    case "trust":
      return (
        <>
          {dots()}
          <Path d="M 43 95 Q 50 102 57 95" {...stroke()} />
        </>
      );
    case "anticipation":
      return (
        <>
          {dots(4.4)}
          <Circle cx="38.4" cy="84.6" r="1.4" fill="#FFFFFF" />
          <Circle cx="64.4" cy="84.6" r="1.4" fill="#FFFFFF" />
          <Path d="M 45 95 Q 50 100 55 95" {...stroke()} />
        </>
      );
    case "cheeky":
      return (
        <>
          {dots(4.2)}
          <Path d="M 42 94 Q 50 101 58 94" {...stroke(2.6)} />
          {/* tongue out */}
          <Path d="M 47 97.5 Q 47 104 51 104 Q 55 104 55 97" fill="#E8738A" stroke={LINE} strokeWidth={2} strokeLinejoin="round" />
        </>
      );
    case "wink":
      return (
        <>
          {/* left eye closed in a wink, right eye open, a sly smile */}
          <Path d="M 31 87 Q 37 92 43 87" {...stroke(3)} />
          <Path d="M 30 79 Q 36 76 42 79" {...stroke(2.2)} />
          <Circle cx="63" cy="86" r={4.2} fill={LINE} />
          <Path d="M 44 96 Q 51 101 58 94" {...stroke(2.8)} />
        </>
      );
    case "sadnessLow":
      return (
        <>
          {dots(3.8, 88)}
          <Path d="M 30 79 L 40 77" {...stroke(2.2)} />
          <Path d="M 70 79 L 60 77" {...stroke(2.2)} />
          <Path d="M 46 98 L 54 98" {...stroke(2.4)} />
        </>
      );
    case "sadness":
      return (
        <>
          {dots(3.8, 88)}
          <Path d="M 30 80 L 41 76" {...stroke(2.4)} />
          <Path d="M 70 80 L 59 76" {...stroke(2.4)} />
          <Path d="M 45 100 Q 50 95 55 100" {...stroke()} />
          {/* tear */}
          <Path d="M 34 93 Q 31 99 34 101 Q 37 99 34 93 Z" fill={TEAR} />
        </>
      );
    case "fear":
      return (
        <>
          {dots(3.4, 87)}
          <Path d="M 31 79 Q 36 75 42 78" {...stroke(2.2)} />
          <Path d="M 69 79 Q 64 75 58 78" {...stroke(2.2)} />
          <Path d="M 43 99 Q 46.5 96 50 99 Q 53.5 102 57 99" {...stroke(2.4)} />
        </>
      );
    case "surprise":
      return (
        <>
          {dots(4.4)}
          <Path d="M 31 76 Q 37 72 43 76" {...stroke(2.2)} />
          <Path d="M 57 76 Q 63 72 69 76" {...stroke(2.2)} />
          <Ellipse cx="50" cy="99" rx="3.6" ry="4.4" fill={LINE} />
        </>
      );
    case "anger":
      return (
        <>
          {dots(3.8, 88)}
          <Path d="M 30 77 L 42 82" {...stroke(2.8)} />
          <Path d="M 70 77 L 58 82" {...stroke(2.8)} />
          <Path d="M 45 100 Q 50 96 55 100" {...stroke(2.8)} />
        </>
      );
    case "disgust":
      return (
        <>
          <Circle cx="37" cy="86" r={3.8} fill={LINE} />
          <Path d="M 58 86 L 68 86" {...stroke(2.8)} />
          <Path d="M 31 79 L 42 80" {...stroke(2.2)} />
          <Path d="M 57 78 L 69 81" {...stroke(2.2)} />
          <Path d="M 44 98 Q 48 95 51 98 Q 54 101 57 97" {...stroke(2.4)} />
        </>
      );
    case "bad":
      return (
        <>
          {/* tired: half-closed lids over the dots */}
          {dots(3.8, 88)}
          <Path d="M 32 85 L 42 85" {...stroke(2.6)} />
          <Path d="M 58 85 L 68 85" {...stroke(2.6)} />
          <Path d="M 46 98 Q 50 97 54 98" {...stroke(2.4)} />
        </>
      );
    default:
      return (
        <>
          {dots()}
          <Path d="M 46 95 Q 50 99 54 95" {...stroke()} />
        </>
      );
  }
}

// ─── Equipped: knit beanie (outlined to match) ─────────────────────────────
function Beanie() {
  return (
    <G>
      <Path
        d="M 26 40 Q 26 16 50 16 Q 74 16 74 40 Z"
        fill="#D9767A"
        stroke={LINE}
        strokeWidth={2.6}
        strokeLinejoin="round"
      />
      <Rect
        x="23"
        y="36"
        width="54"
        height="9"
        rx="4.5"
        fill="#C25E63"
        stroke={LINE}
        strokeWidth={2.6}
      />
      <Path d="M 38 36 L 38 21" stroke={LINE} strokeWidth={1} opacity={0.25} />
      <Path d="M 50 36 L 50 18" stroke={LINE} strokeWidth={1} opacity={0.25} />
      <Path d="M 62 36 L 62 21" stroke={LINE} strokeWidth={1} opacity={0.25} />
      <Circle cx="50" cy="14" r="6" fill="#FFF6E3" stroke={LINE} strokeWidth={2.4} />
    </G>
  );
}
