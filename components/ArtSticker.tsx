import { decorInfo, decorKind, decorSvg, isDecor } from "@/lib/decor";
import { memo, useEffect, useState } from "react";
import { View } from "react-native";
import { SvgXml } from "react-native-svg";

import { PhotoStrip } from "@/components/party/PhotoStrip";
import { NoteCard } from "@/components/NoteCard";
import { Sticker } from "@/components/Sticker";
import { noteInfo } from "@/lib/noteStickers";
import { stickerById } from "@/lib/book";
import { getPhotoStripEvent, partyStickerId } from "@/lib/party";
import { readPhotoStrip } from "@/lib/photoStrip";
import type { StickerKind } from "@/lib/stickers";

/**
 * Draws any sticker by id: the new daily, milestone and pack stickers from
 * their SVG art (each at its own size), and the older kinds (physical ★ etc.) with <Sticker>.
 */
/** How big a piece is drawn: square for stickers, its own shape for decor. */
export function artBox(id: string, size: number, wide = 1): { w: number; h: number } {
  if (isDecor(id)) {
    const d = decorInfo(id);
    return { w: Math.round(size * (d?.stretch ? wide : 1)), h: Math.round(size * (d?.aspect ?? 1)) };
  }
  const s = Math.round(size * (stickerById(id)?.scale ?? 1));
  return { w: s, h: s };
}

// Photo strips load once and stay in memory (2026-12-27). Before, every
// re-render of the sticker book (like dragging another sticker) could remount
// the strip, show the plain fallback, and fetch it again, so it flickered.
const STRIPS = new Map<string, ReturnType<typeof readPhotoStrip>>();
const LOADING = new Map<string, Promise<ReturnType<typeof readPhotoStrip>>>();
function loadStrip(eventId: string) {
  let p = LOADING.get(eventId);
  if (!p) {
    p = getPhotoStripEvent(eventId)
      .then((event) => {
        const strip = event && readPhotoStrip(event.data);
        STRIPS.set(eventId, strip);
        return strip;
      })
      .catch(() => {
        LOADING.delete(eventId);
        return null;
      });
    LOADING.set(eventId, p);
  }
  return p;
}

const SnapshotSticker = memo(function SnapshotSticker({ eventId, size, fallback }: { eventId: string; size: number; fallback: string }) {
  const [loaded, setLoaded] = useState<{ id: string; strip: ReturnType<typeof readPhotoStrip> } | null>(() =>
    STRIPS.has(eventId) ? { id: eventId, strip: STRIPS.get(eventId)! } : null
  );
  useEffect(() => {
    if (STRIPS.has(eventId)) {
      setLoaded((cur) => (cur?.id === eventId ? cur : { id: eventId, strip: STRIPS.get(eventId)! }));
      return;
    }
    let active = true;
    void loadStrip(eventId).then((strip) => {
      if (active) setLoaded({ id: eventId, strip });
    });
    return () => {
      active = false;
    };
  }, [eventId]);

  const strip = loaded?.id === eventId ? loaded.strip : null;
  return strip ? <PhotoStrip {...strip} width={size * 0.44} /> : <SvgXml xml={fallback} width={size} height={size} />;
});

export function ArtSticker({
  id,
  size: base,
  wide,
  bare,
  blurred,
  plain,
  silhouette,
}: {
  id: string;
  size: number;
  /** Decor only: width ratio for strips and frames. */
  wide?: number;
  /** On a page: milestones drop their round gold rim (2026-12-15). */
  bare?: boolean;
  blurred?: boolean;
  plain?: boolean;
  silhouette?: boolean;
}) {
  // Decor (2026-12-15): drawn at its own shape and width.
  if (isDecor(id)) {
    const box = artBox(id, base, wide ?? 1);
    return (
      <View style={{ width: box.w, height: box.h, opacity: silhouette ? 0.22 : blurred ? 0.4 : 1 }}>
        <SvgXml xml={decorSvg(decorKind(id), wide ?? 1)} width={box.w} height={box.h} />
      </View>
    );
  }
  // A friend's note: the message itself on a card (2026-12-09).
  if (id.startsWith("note:") && !silhouette) {
    return (
      <View style={{ opacity: blurred ? 0.4 : 1 }}>
        <NoteCard info={noteInfo(id)} size={Math.round(base * 1.1)} />
      </View>
    );
  }
  const art = stickerById(id);
  // Scenes and big things are drawn larger, small things smaller (unless `plain`).
  const size = Math.round(base * (plain ? 1 : (art?.scale ?? 1)));
  const snapshotPrefix = `${partyStickerId("snapshot")}:`;
  const snapshotEvent = id.startsWith(snapshotPrefix) ? id.slice(snapshotPrefix.length) : null;
  return (
    <View
      style={{
        width: size,
        alignItems: "center",
        justifyContent: "center",
        height: size,
        opacity: silhouette ? 0.22 : blurred ? 0.4 : 1,
        ...(blurred ? ({ filter: "blur(2.5px) saturate(0.5)" } as object) : {}),
        // Not yet earned: just the shape, as a dark outline-free silhouette.
        ...(silhouette ? ({ filter: "brightness(0)" } as object) : {}),
      }}
    >
      {/* overflow visible: a drawing that reaches past its frame isn't cut off (2026-12-15) */}
      {snapshotEvent && art && !silhouette ? <SnapshotSticker eventId={snapshotEvent} size={size} fallback={art.svg} /> : art ? <SvgXml xml={bare ? art.svg.replace(/<circle cx="50" cy="50" r="45" fill="none" stroke="url\(#gold[^"]*\)" stroke-width="5"\/>/, "") : art.svg} width={size} height={size} style={{ overflow: "visible" }} /> : <Sticker kind={id as StickerKind} size={size} cutout />}
    </View>
  );
}
