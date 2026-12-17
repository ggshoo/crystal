import Svg, { Circle, Ellipse, G, Path, Rect } from "react-native-svg";

/** The Christmas Sticker Craft booth illustration. */
export function CraftTableArt({
  width,
  height,
}: {
  width: number;
  height: number;
}) {
  return (
    <Svg width={width} height={height} viewBox="-90 -90 180 150">
      <Circle r="62" fill="#FFD86B" opacity={0.22} />

      {/* Little market canopy */}
      <G stroke="#2A1E30" strokeWidth={2.5} strokeLinejoin="round">
        <Path d="M-56 -10 L0 -48 L56 -10 Z" fill="#B5443A" />
        <Path
          d="M-56 -10 L0 -48 L56 -10"
          fill="none"
          stroke="#FFF3DD"
          strokeWidth={4}
        />
        <Path d="M-48 -10 H48 V2 H-48 Z" fill="#FFF3DD" />
        <Path d="M-48 -10 L-32 -21 V2 H-48 Z" fill="#B5443A" />
        <Path d="M-16 -31 L0 -42 V2 H-16 Z" fill="#B5443A" />
        <Path d="M16 -31 L32 -21 V2 H16 Z" fill="#B5443A" />
      </G>

      {/* Back wall and craft shelves */}
      <G stroke="#2A1E30" strokeWidth={2.5} strokeLinejoin="round">
        <Rect x={-42} y={2} width={84} height={40} fill="#A8764E" />
        <Rect x={-34} y={8} width={68} height={20} rx={2} fill="#FFF3DD" />
        <Path d="M-28 22 H28" stroke="#E2D7C4" strokeWidth={2} />
        <Path
          d="M-20 8 V28 M0 8 V28 M20 8 V28"
          stroke="#E2D7C4"
          strokeWidth={2}
        />
      </G>

      {/* Finished stickers on the shelf */}
      <G stroke="#2A1E30" strokeWidth={1.8} strokeLinejoin="round">
        <Circle cx={-20} cy={16} r={7} fill="#F2A7BD" />
        <Path
          d="M-20 11 L-18 15 L-14 16 L-17 19 L-16 23 L-20 21 L-24 23 L-23 19 L-26 16 L-22 15 Z"
          fill="#FFD86B"
        />
        <Circle cx={0} cy={16} r={7} fill="#A9CFEA" />
        <Path
          d="M0 10 L2 14 L6 15 L3 18 L4 22 L0 20 L-4 22 L-3 18 L-6 15 L-2 14 Z"
          fill="#4E7E5C"
        />
        <Circle cx={20} cy={16} r={7} fill="#CDB6EA" />
        <Path
          d="M20 10 L22 14 L26 15 L23 18 L24 22 L20 20 L16 22 L17 18 L14 15 L18 14 Z"
          fill="#B5443A"
        />
      </G>

      {/* Worktable and supplies */}
      <G stroke="#2A1E30" strokeWidth={2.5} strokeLinejoin="round">
        <Path d="M-52 34 H52 L44 48 H-44 Z" fill="#8A6446" />
        <Path d="M-40 48 L-46 54 M40 48 L46 54" fill="none" />
        <Rect x={-26} y={24} width={22} height={9} rx={2} fill="#F2D27A" />
        <Path d="M-20 24 V33 M-10 24 V33" stroke="#B5443A" />
        <Ellipse cx={17} cy={28} rx={10} ry={5} fill="#E0603C" />
        <Path d="M10 28 Q17 17 24 28" fill="none" />
        <Path
          d="M28 25 l12 8 M40 25 l-12 8"
          fill="none"
          stroke="#8FC1E3"
          strokeWidth={3}
        />
      </G>

      <Path
        d="M-30 -1 q-5 -7 0 -13 q5 -6 0 -12 M30 -1 q-5 -7 0 -13 q5 -6 0 -12"
        stroke="#FFF3DD"
        strokeWidth={2.5}
        fill="none"
        strokeLinecap="round"
      />
    </Svg>
  );
}
