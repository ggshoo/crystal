import { memo } from "react";
import { Text, View } from "react-native";

import { WearingGrape } from "@/components/WearingGrape";
import { expressionIntensity, PHOTO_EXPRESSIONS, PHOTO_PROPS, type PhotoFrame, type PhotoPose } from "@/lib/photoStrip";

function Portrait({ pose, size, signSide }: { pose: PhotoPose; size: number; signSide?: "left" | "right" }) {
  const expression = PHOTO_EXPRESSIONS.find(({ id }) => id === pose.expression) ?? PHOTO_EXPRESSIONS[0];
  const outfit = pose.props.flatMap((prop) => PHOTO_PROPS.find(({ id }) => id === prop)?.outfit ?? []);
  return (
    <WearingGrape
      color={pose.color}
      sticker={pose.sticker?.startsWith("party:") ? undefined : pose.sticker}
      x={pose.x}
      y={pose.y}
      size={size}
      outfit={outfit}
      signSide={signSide}
      emotionPrimary={expression.primary}
      plutchikEmotion={expressionIntensity(expression)}
    />
  );
}

/** Memoized (2026-12-27): up to 12 grapes, so it should only redraw when its own strip changes. */
export const PhotoStrip = memo(function PhotoStrip({ frames, back, width }: { frames: PhotoFrame[]; back: string; width: number }) {
  const edge = width * 0.045;
  // Who jumped in, written along the bottom like a photo booth stamp.
  const names = (frames[0]?.friends ?? []).map((f) => f.name?.trim()).filter(Boolean) as string[];
  const caption = width >= 100 && names.length ? `with ${names.join(" & ")}` : "";
  return (
    <View
      accessible
      accessibilityLabel={`Photo booth strip, ${frames.length} of 4 photos`}
      style={{ width, padding: edge, paddingBottom: edge * (width >= 100 ? 3.2 : 2.3), gap: edge * 0.65, backgroundColor: "#FFF9EC", borderRadius: edge * 0.6 }}
    >
      {Array.from({ length: 4 }, (_, index) => {
        const frame = frames[index];
        return (
          <View
            key={index}
            style={{ height: width * 0.49, backgroundColor: frame ? back : "#E7DFD2", borderRadius: edge * 0.2, overflow: "hidden", flexDirection: "row", justifyContent: "center", alignItems: "flex-end" }}
          >
            {frame && (
              <>
                {frame.friends[0] && <Portrait pose={frame.friends[0]} size={width * 0.24} signSide="left" />}
                <Portrait pose={frame} size={width * 0.32} />
                {frame.friends[1] && <Portrait pose={frame.friends[1]} size={width * 0.24} />}
              </>
            )}
          </View>
        );
      })}
      {!!caption && (
        <Text numberOfLines={1} style={{ position: "absolute", left: edge, right: edge, bottom: edge * 0.45, textAlign: "center", fontSize: Math.max(9, width * 0.055), fontWeight: "800", color: "#6B5B4E" }}>
          {caption}
        </Text>
      )}
    </View>
  );
});
