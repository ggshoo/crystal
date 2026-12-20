import type { Outfit } from "@/components/WearingGrape";
import type { Grape } from "@/lib/grape";

// `old: true` items aren't offered any more, but strips saved with them still show.
export const PHOTO_PROPS = [
  { id: "santa-hat", label: "Santa hat", icon: "🎩", outfit: ["santa"] as Outfit[] },
  { id: "white-beard", label: "White beard", icon: "🧔", outfit: ["beard"] as Outfit[] },
  { id: "merry-sign", label: "Merry Christmas sign", icon: "🪧", outfit: ["sign"] as Outfit[] },
  { id: "round-glasses", label: "Round glasses", icon: "👓", outfit: ["glasses"] as Outfit[] },
  { id: "reindeer-headband", label: "Reindeer headband", icon: "🦌", outfit: ["antlers"] as Outfit[] },
  { id: "red-nose", label: "Reindeer red nose", icon: "🔴", outfit: ["nose"] as Outfit[] },
  { id: "gold-chain", label: "Gold chain", icon: "⛓️", outfit: ["chain"] as Outfit[], old: true },
] as const;
export type PhotoPropId = (typeof PHOTO_PROPS)[number]["id"];
/** The props on offer in the booth. */
export const BOOTH_PROPS = PHOTO_PROPS.filter((item) => !("old" in item));

// Mostly happy faces (2026-12-20). `old: true` faces only show in older strips.
export const PHOTO_EXPRESSIONS = [
  { id: "happy", label: "Happy", emoji: "😊", primary: "happy" },
  { id: "excited", label: "Excited", emoji: "🥳", primary: "anticipation" },
  { id: "cheeky", label: "Cheeky", emoji: "😛", primary: "cheeky" },
  { id: "flirty", label: "Flirty", emoji: "😉", primary: "wink" },
  { id: "trusting", label: "Sweet", emoji: "🤗", primary: "trust" },
  { id: "surprised", label: "Surprised", emoji: "😮", primary: "surprise" },
  { id: "nervous", label: "Nervous", emoji: "😬", primary: "fear" },
  { id: "grumpy", label: "Grumpy", emoji: "😠", primary: "anger" },
  { id: "pensive", label: "Pensive", emoji: "😔", primary: "sad", intensity: "pensiveness", old: true },
  { id: "silly", label: "Silly", emoji: "😝", primary: "disgust", old: true },
] as const;
export type PhotoExpressionId = (typeof PHOTO_EXPRESSIONS)[number]["id"];
type PhotoExpression = (typeof PHOTO_EXPRESSIONS)[number];
/** The faces on offer in the booth. */
export const BOOTH_EXPRESSIONS = PHOTO_EXPRESSIONS.filter((item) => !("old" in item));
export const expressionIntensity = (item: PhotoExpression) => ("intensity" in item ? item.intensity : undefined);
export type PhotoPose = Partial<Pick<Grape, "color" | "sticker" | "x" | "y">> & {
  props: PhotoPropId[];
  expression: PhotoExpressionId;
  /** A friend's display name, so the strip can say who jumped in. */
  name?: string;
};

export type PhotoFrame = PhotoPose & { friends: PhotoPose[] };

/**
 * A saved strip has to stay under the 2,000-byte limit on party_events.data,
 * so each grape's look is stored once and every photo keeps only its props
 * and face (2026-12-20). Older strips stored whole frames; both still read.
 */
type Look = Partial<Pick<Grape, "color" | "sticker" | "x" | "y">> & { name?: string };
type Shot = { p: PhotoPropId[]; e: PhotoExpressionId; f: { p: PhotoPropId[]; e: PhotoExpressionId }[] };
const lookOf = ({ color, sticker, x, y, name }: PhotoPose): Look => ({
  ...(color ? { color } : {}),
  ...(sticker ? { sticker } : {}),
  ...(x == null ? {} : { x: Math.round(x * 100) / 100 }),
  ...(y == null ? {} : { y: Math.round(y * 100) / 100 }),
  ...(name ? { name: name.slice(0, 24) } : {}),
});
export function packPhotoStrip(back: string, frames: PhotoFrame[], friendIds: string[]) {
  const first = frames[0];
  return {
    v: 2,
    back,
    me: first ? lookOf(first) : {},
    pals: (first?.friends ?? []).map(lookOf),
    shots: frames.map((frame): Shot => ({ p: frame.props, e: frame.expression, f: frame.friends.map((f) => ({ p: f.props, e: f.expression })) })),
    friends: friendIds,
    photos: frames.length,
  };
}

function unpack(data: Record<string, unknown>): Record<string, unknown> {
  if (data.v !== 2 || !Array.isArray(data.shots)) return data;
  const me = (data.me ?? {}) as Look;
  const pals = (Array.isArray(data.pals) ? data.pals : []) as Look[];
  const frames = (data.shots as Shot[]).map((shot) => ({
    ...me,
    props: shot?.p,
    expression: shot?.e,
    friends: (Array.isArray(shot?.f) ? shot.f : []).map((f, i) => ({ ...(pals[i] ?? {}), props: f?.p, expression: f?.e })),
  }));
  return { back: data.back, frames };
}

export function readPhotoStrip(raw: Record<string, unknown>) {
  const data = unpack(raw);
  const { back, frames } = data;
  if (typeof back !== "string" || !/^#[a-f0-9]{6}$/i.test(back) || !Array.isArray(frames) || frames.length !== 4) return null;
  const isPose = (value: unknown): value is PhotoPose => {
    if (!value || typeof value !== "object") return false;
    const pose = value as Record<string, unknown>;
    return PHOTO_EXPRESSIONS.some(({ id }) => id === pose.expression)
      && Array.isArray(pose.props) && pose.props.length <= 2
      && pose.props.every((prop) => PHOTO_PROPS.some(({ id }) => id === prop))
      && (pose.color == null || (typeof pose.color === "string" && /^#[a-f0-9]{6}$/i.test(pose.color)))
      && (pose.sticker == null || typeof pose.sticker === "string")
      && (pose.name == null || typeof pose.name === "string")
      && [pose.x, pose.y].every((position) => position == null || (typeof position === "number" && position >= 0 && position <= 1));
  };
  if (!frames.every((frame) => isPose(frame) && "friends" in frame
    && Array.isArray(frame.friends) && frame.friends.length <= 2 && frame.friends.every(isPose))) return null;
  return { back, frames: frames as PhotoFrame[] };
}
