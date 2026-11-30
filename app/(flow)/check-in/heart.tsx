import { Text } from "react-native";

import { CheckInStep } from "@/components/CheckInStep";

export default function HeartStep() {
  return (
    <CheckInStep
      step={3}
      dimensionKey="heart_score"
      label="Heart"
      question={
        <>
          How's your <Text className="font-display font-extrabold">heart</Text>?
        </>
      }
      low="Numb. Closed off. Disconnected."
      high="Open. Connected. Warm."
      nextRoute="/emotion/primary"
    />
  );
}
