import { View } from "react-native";
import { SvgXml } from "react-native-svg";

import { Sticker } from "@/components/Sticker";
import { stickerById } from "@/lib/book";
import type { StickerKind } from "@/lib/stickers";

/**
 * Draws any sticker by id: the new daily, milestone and pack stickers from
 * their SVG art (each at its own size), and the older kinds (physical ★ etc.) with <Sticker>.
 */
export function ArtSticker({ id, size: base, blurred, plain, silhouette }: { id: string; size: number; blurred?: boolean; plain?: boolean; silhouette?: boolean }) {
  const art = stickerById(id);
  // Scenes and big things are drawn larger, small things smaller (unless `plain`).
  const size = Math.round(base * (plain ? 1 : (art?.scale ?? 1)));
  return (
    <View
      style={{
        width: size,
        height: size,
        opacity: silhouette ? 0.22 : blurred ? 0.4 : 1,
        ...(blurred ? ({ filter: "blur(2.5px) saturate(0.5)" } as object) : {}),
        // Not yet earned: just the shape, as a dark outline-free silhouette.
        ...(silhouette ? ({ filter: "brightness(0)" } as object) : {}),
      }}
    >
      {art ? <SvgXml xml={art.svg} width={size} height={size} /> : <Sticker kind={id as StickerKind} size={size} cutout />}
    </View>
  );
}
