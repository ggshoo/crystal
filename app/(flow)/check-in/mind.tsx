import { Text } from "react-native";

import { CheckInStep } from "@/components/CheckInStep";

export default function MindStep() {
  return (
    <CheckInStep
      step={1}
      dimensionKey="mind_score"
      label="Mind"
      question={
        <>
          How's your <Text className="font-display font-extrabold">mind</Text>?
        </>
      }
      low="Worried. Racing thoughts. Foggy brain. Cluttered. Distracted."
      high="Focused. Thinking clearly."
      nextRoute="/check-in/body"
    />
  );
}
