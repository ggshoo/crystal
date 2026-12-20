import type { Outfit } from "@/components/WearingGrape";
import type { Grape } from "@/lib/grape";

export const PHOTO_PROPS = [
  { id: "santa-hat", label: "Santa hat", icon: "🎩", outfit: ["santa"] as Outfit[] },
  { id: "gold-chain", label: "Gold chain", icon: "⛓️", outfit: ["chain"] as Outfit[] },
  { id: "round-glasses", label: "Round glasses", icon: "👓", outfit: ["glasses"] as Outfit[] },
  { id: "reindeer-headband", label: "Reindeer headband", icon: "🦌", outfit: ["antlers"] as Outfit[] },
  { id: "red-nose", label: "Reindeer red nose", icon: "🔴", outfit: ["nose"] as Outfit[] },
] as const;
export type PhotoPropId = (typeof PHOTO_PROPS)[number]["id"];

export const PHOTO_EXPRESSIONS = [
  { id: "happy", label: "Happy", emoji: "😊", primary: "happy" },
  { id: "excited", label: "Excited", emoji: "🥳", primary: "anticipation" },
  { id: "surprised", label: "Surprised", emoji: "😮", primary: "surprise" },
  { id: "trusting", label: "Trusting", emoji: "🤗", primary: "trust" },
  { id: "nervous", label: "Nervous", emoji: "😬", primary: "fear" },
  { id: "grumpy", label: "Grumpy", emoji: "😠", primary: "anger" },
  { id: "pensive", label: "Pensive", emoji: "😔", primary: "sad", intensity: "pensiveness" },
  { id: "silly", label: "Silly", emoji: "😝", primary: "disgust" },
] as const;
export type PhotoExpressionId = (typeof PHOTO_EXPRESSIONS)[number]["id"];
type PhotoExpression = (typeof PHOTO_EXPRESSIONS)[number];
export const expressionIntensity = (item: PhotoExpression) => ("intensity" in item ? item.intensity : undefined);
export type PhotoPose = Partial<Pick<Grape, "color" | "sticker" | "x" | "y">> & {
  props: PhotoPropId[];
  expression: PhotoExpressionId;
  /** A friend's display name, so the strip can say who jumped in. */
  name?: string;
};

export type PhotoFrame = PhotoPose & { friends: PhotoPose[] };

export function readPhotoStrip(data: Record<string, unknown>) {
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
