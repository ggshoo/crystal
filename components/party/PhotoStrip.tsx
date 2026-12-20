import { View } from "react-native";

import { WearingGrape } from "@/components/WearingGrape";
import { expressionIntensity, PHOTO_EXPRESSIONS, PHOTO_PROPS, type PhotoFrame, type PhotoPose } from "@/lib/photoStrip";

function Portrait({ pose, size }: { pose: PhotoPose; size: number }) {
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
      emotionPrimary={expression.primary}
      plutchikEmotion={expressionIntensity(expression)}
    />
  );
}

export function PhotoStrip({ frames, back, width }: { frames: PhotoFrame[]; back: string; width: number }) {
  const edge = width * 0.045;
  return (
    <View
      accessible
      accessibilityLabel={`Photo booth strip, ${frames.length} of 4 photos`}
      style={{ width, padding: edge, paddingBottom: edge * 2.3, gap: edge * 0.65, backgroundColor: "#FFF9EC", borderRadius: edge * 0.6 }}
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
                {frame.friends[0] && <Portrait pose={frame.friends[0]} size={width * 0.24} />}
                <Portrait pose={frame} size={width * 0.32} />
                {frame.friends[1] && <Portrait pose={frame.friends[1]} size={width * 0.24} />}
              </>
            )}
          </View>
        );
      })}
    </View>
  );
}
