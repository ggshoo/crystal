import { G, Path, Svg } from "react-native-svg";

/**
 * A saved seed (2026-12-15): a small brown seed, drawn so it doesn't look
 * like a sprout (there's no seed emoji). Used beside the streak, in the
 * streak care popup and on covered days.
 */
export function SeedIcon({ size = 16 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityLabel="seed">
      <G transform="rotate(28 12 12)">
        <Path d="M12 2.2 C16.6 5.6 17.6 13.4 12 21.8 C6.4 13.4 7.4 5.6 12 2.2 Z" fill="#9C6B3C" stroke="#5E3D1E" strokeWidth={1.3} strokeLinejoin="round" />
        <Path d="M12 4.6 C13.6 9.2 13.6 14.6 12 19.2 C10.4 14.6 10.4 9.2 12 4.6 Z" fill="#E6C58E" />
        <Path d="M9.6 7.2 C9.1 8.6 9 10 9.2 11.2" fill="none" stroke="#F6E3BE" strokeWidth={1} strokeLinecap="round" opacity={0.8} />
      </G>
    </Svg>
  );
}
