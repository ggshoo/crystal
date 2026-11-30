import { Text } from "react-native";

import { CheckInStep } from "@/components/CheckInStep";

export default function BodyStep() {
  return (
    <CheckInStep
      step={2}
      dimensionKey="body_score"
      label="Body"
      question={
        <>
          How's your <Text className="font-display font-extrabold">body</Text>?
        </>
      }
      low="Tense"
      high="Relaxed"
      nextRoute="/check-in/heart"
    />
  );
}
