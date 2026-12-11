import { Text, View } from "react-native";
import { Circle, Path, Svg } from "react-native-svg";

/** Icons for getting around the app, in the grape's outline style. */

/** Friends icon: two little grapes side by side. */
export function FriendsIcon({ size = 24 }: { size?: number }) {
  const ink = "#4A3448";
  return (
    <Svg width={size} height={Math.round(size * 0.92)} viewBox="0 0 24 22">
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

/**
 * Sticker book icon (2026-12-09): a lilac binder seen from the front, with
 * its rings down the left edge and the grape stuck on the cover.
 */
export function StickerBookIcon({ size = 26 }: { size?: number }) {
  const ink = "#4A3448";
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32">
      {/* pages peeking out */}
      <Path d="M8 4.5 H26.5 C27.6 4.5 28.5 5.4 28.5 6.5 V26.5 C28.5 27.6 27.6 28.5 26.5 28.5 H8" fill="#FFFDF6" stroke={ink} strokeWidth={1.4} />
      {/* cover */}
      <Path d="M6 3 H24.5 C25.6 3 26.5 3.9 26.5 5 V27 C26.5 28.1 25.6 29 24.5 29 H6 Z" fill="#B79BE0" stroke={ink} strokeWidth={1.8} strokeLinejoin="round" />
      {/* spine */}
      <Path d="M6 3 V29" stroke={ink} strokeWidth={1.8} />
      <Path d="M3.5 3 H6 V29 H3.5 C2.7 29 2 28.3 2 27.5 V4.5 C2 3.7 2.7 3 3.5 3 Z" fill="#8E5CB8" stroke={ink} strokeWidth={1.6} strokeLinejoin="round" />
      {/* binder rings */}
      {[8, 16, 24].map((y) => (
        <Path key={y} d={`M3.2 ${y} C3.2 ${y - 2.2} 8.8 ${y - 2.2} 8.8 ${y}`} fill="none" stroke="#E9E2D6" strokeWidth={2.2} strokeLinecap="round" />
      ))}
      {[8, 16, 24].map((y) => (
        <Path key={`o${y}`} d={`M3.2 ${y} C3.2 ${y - 2.2} 8.8 ${y - 2.2} 8.8 ${y}`} fill="none" stroke={ink} strokeWidth={0.9} strokeLinecap="round" />
      ))}
      {/* grape sticker on the cover: white sticker edge, then the grape */}
      <Circle cx="17.5" cy="17" r="6.6" fill="#FFFFFF" stroke="#EADFD0" strokeWidth={0.8} />
      <Path d="M17.5 11.4 c0 -1.4 0.4 -2.3 1.1 -2.9" stroke={ink} strokeWidth={1.1} strokeLinecap="round" fill="none" />
      <Path d="M18.4 9 c1.3 -1.2 3 -1 3.7 -0.2 c-1 1 -2.7 1.2 -3.7 0.2 z" fill="#8DBB78" stroke={ink} strokeWidth={0.8} />
      <Circle cx="17.5" cy="17.4" r="4.8" fill="#CDB6EA" stroke={ink} strokeWidth={1.2} />
      <Circle cx="15.9" cy="17.6" r="0.65" fill={ink} />
      <Circle cx="19.1" cy="17.6" r="0.65" fill={ink} />
      <Path d="M16.9 19 q0.6 0.6 1.2 0" stroke={ink} strokeWidth={0.7} fill="none" strokeLinecap="round" />
      <Circle cx="15" cy="18.9" r="0.7" fill="#F5A7B8" />
      <Circle cx="20" cy="18.9" r="0.7" fill="#F5A7B8" />
    </Svg>
  );
}

/** A cute mailbox with its red flag up, for unread notes. */
export function MailboxIcon({ size = 42 }: { size?: number }) {
  const ink = "#4A3448";
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      {/* post */}
      <Path d="M22 30 V45 M17 45 H27" stroke={ink} strokeWidth={2.4} strokeLinecap="round" />
      {/* box */}
      <Path d="M8 30 V19 C8 13 12 9 18 9 H34 C39 9 42 13 42 18 V30 Z" fill="#CDB6EA" stroke={ink} strokeWidth={2.4} strokeLinejoin="round" />
      {/* door */}
      <Path d="M8 19 C8 13 12 9 18 9 C24 9 28 13 28 19 V30 H8 Z" fill="#B79BE0" stroke={ink} strokeWidth={2.4} strokeLinejoin="round" />
      {/* a letter peeking out */}
      <Path d="M12 25 L13 17 L25 18.5 L24 26.5 Z" fill="#FFFDF6" stroke={ink} strokeWidth={1.6} strokeLinejoin="round" />
      <Path d="M17 21.5 c-1 -1.4 -3 -0.4 -2 1.2 l2 2 l2 -2 c1 -1.6 -1 -2.6 -2 -1.2 z" fill="#F5A7B8" />
      {/* flag up */}
      <Path d="M36 22 V6" stroke={ink} strokeWidth={2.2} strokeLinecap="round" />
      <Path d="M36 6 H44 V12 H36 Z" fill="#E8826F" stroke={ink} strokeWidth={2} strokeLinejoin="round" />
    </Svg>
  );
}


/** Small red count, for things waiting (friend requests). */
export function CountBadge({ n }: { n: number }) {
  if (n <= 0) return null;
  return (
    <View
      pointerEvents="none"
      style={{
        position: "absolute",
        top: -4,
        right: -4,
        minWidth: 19,
        height: 19,
        paddingHorizontal: 4,
        borderRadius: 10,
        backgroundColor: "#E8826F",
        borderWidth: 2,
        borderColor: "#FFF6E3",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text style={{ color: "#fff", fontSize: 10, fontWeight: "800" }}>{n > 9 ? "9+" : n}</Text>
    </View>
  );
}
