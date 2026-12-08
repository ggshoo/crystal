import { View } from "react-native";
import { SvgXml } from "react-native-svg";

import { Sticker } from "@/components/Sticker";
import { stickerById } from "@/lib/book";
import type { StickerKind } from "@/lib/stickers";

/**
 * Draws any sticker by id: the new daily, milestone and pack stickers from
 * their SVG art, and the older kinds (physical ★ etc.) with <Sticker>.
 */
export function ArtSticker({ id, size, blurred }: { id: string; size: number; blurred?: boolean }) {
  const art = stickerById(id);
  return (
    <View style={{ width: size, height: size, opacity: blurred ? 0.4 : 1, ...(blurred ? ({ filter: "blur(2.5px) saturate(0.5)" } as object) : {}) }}>
      {art ? <SvgXml xml={art.svg} width={size} height={size} /> : <Sticker kind={id as StickerKind} size={size} cutout />}
    </View>
  );
}
