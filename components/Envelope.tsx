import { G, Path, Rect, Svg } from "react-native-svg";

const LINE = "#4A3448";

/** A little outlined envelope with a heart seal. `open` lifts the flap. */
export function Envelope({ size = 120, open = false }: { size?: number; open?: boolean }) {
  return (
    <Svg width={size} height={size * 0.8} viewBox="0 0 100 80">
      {open && <Path d="M 8 26 L 50 2 L 92 26 Z" fill="#F7E1C8" stroke={LINE} strokeWidth={2.4} strokeLinejoin="round" />}
      <Rect x="8" y="24" width="84" height="52" rx="6" fill="#FBEBD8" stroke={LINE} strokeWidth={2.6} />
      <Path d="M 8 74 L 42 48 M 92 74 L 58 48" stroke={LINE} strokeWidth={2} strokeLinecap="round" />
      {!open && (
        <G>
          <Path d="M 9 27 L 50 54 L 91 27" fill="#F7E1C8" stroke={LINE} strokeWidth={2.4} strokeLinejoin="round" />
          <Path d="M 50 46 c -6 -6 -12 -1 -8 4 l 8 7 l 8 -7 c 4 -5 -2 -10 -8 -4 z" fill="#E8826F" stroke={LINE} strokeWidth={1.8} strokeLinejoin="round" />
        </G>
      )}
    </Svg>
  );
}
