import { Circle, Path, Svg } from "react-native-svg";

/** Icons for getting around the app, in the grape's outline style. */

/** Friends icon: two little grapes side by side. */
export function FriendsIcon() {
  const ink = "#4A3448";
  return (
    <Svg width={24} height={22} viewBox="0 0 24 22">
      <Circle cx="8" cy="12" r="6" fill="#CDB6EA" stroke={ink} strokeWidth={1.6} />
      <Circle cx="16.5" cy="13" r="5.2" fill="#F7A8B8" stroke={ink} strokeWidth={1.6} />
      <Path d="M8 6 c0 -2 1 -3 2 -4 M16.5 7.8 c0 -1.6 0.6 -2.6 1.6 -3.4" stroke={ink} strokeWidth={1.4} strokeLinecap="round" fill="none" />
    </Svg>
  );
}

/** History icon: a glass of grape wine, outlined like the grape. */
export function WineGlassIcon() {
  const ink = "#4A3448";
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      {/* wine */}
      <Path d="M6.6 8.4 H17.4 C17.2 11.6 15 13.6 12 13.6 C9 13.6 6.8 11.6 6.6 8.4 Z" fill="#8E5CB8" />
      {/* bowl, stem and foot */}
      <Path
        d="M6.2 3 H17.8 C18 4.5 18 6 17.6 8.4 C17 11.8 14.8 14 12 14 C9.2 14 7 11.8 6.4 8.4 C6 6 6 4.5 6.2 3 Z"
        stroke={ink}
        strokeWidth={1.8}
        fill="none"
        strokeLinejoin="round"
      />
      <Path d="M12 14 V20 M8 21 H16" stroke={ink} strokeWidth={1.8} strokeLinecap="round" />
      {/* little shine */}
      <Path d="M8.6 5 C8.4 6.2 8.5 7.2 8.8 8" stroke="#FFFFFF" strokeWidth={1.2} strokeLinecap="round" opacity={0.8} />
    </Svg>
  );
}


/** Home icon: a little house with a grape window (2026-12-09). */
export function HomeIcon() {
  const ink = "#4A3448";
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24">
      <Path d="M4 11 L12 4 L20 11 V20 H14.5 V15 H9.5 V20 H4 Z" fill="#F3E6D2" stroke={ink} strokeWidth={1.8} strokeLinejoin="round" />
      <Circle cx="12" cy="11.2" r="2.2" fill="#CDB6EA" stroke={ink} strokeWidth={1.3} />
    </Svg>
  );
}
