import AsyncStorage from "@react-native-async-storage/async-storage";

export const GRAPE_COLORS = [
  { id: "lavender", label: "lavender", fill: "#CDB6EA", shade: "#A98BD4" },
  { id: "pink", label: "pink", fill: "#F2B4C6", shade: "#D887A1" },
  { id: "mint", label: "mint", fill: "#B8DCCB", shade: "#86B9A1" },
  { id: "blue", label: "blue", fill: "#AFC9E7", shade: "#7F9FC7" },
] as const;

export type GrapeColorId = (typeof GRAPE_COLORS)[number]["id"];

const key = (userId: string) => `crystal:grape-color:${userId}`;

export async function loadGrapeColor(userId: string): Promise<GrapeColorId> {
  const saved = await AsyncStorage.getItem(key(userId)).catch(() => null);
  return GRAPE_COLORS.some((color) => color.id === saved)
    ? (saved as GrapeColorId)
    : "lavender";
}

export async function saveGrapeColor(
  userId: string,
  colorId: GrapeColorId,
): Promise<void> {
  await AsyncStorage.setItem(key(userId), colorId).catch(() => {});
}
