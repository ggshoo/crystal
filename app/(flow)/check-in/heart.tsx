import { CheckInStep } from "@/components/CheckInStep";

export default function HeartStep() {
  return (
    <CheckInStep
      step={3}
      dimensionKey="heart_score"
      label="Heart"
      question="How open do you feel?"
      lowWord="Closed"
      highWord="Open"
      low="Numb. Closed off. Disconnected."
      high="Open. Connected. Warm."
      nextRoute="/emotion/primary"
    />
  );
}
