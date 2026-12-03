import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * Which mailed stickers the user has opened. Letters themselves are worked
 * out from history (see stickerStats().mail); only "how many opened" is kept,
 * on this device.
 */
const key = (userId: string) => `crystal.mailOpened.${userId}`;

export async function getMailOpened(userId: string): Promise<number> {
  try {
    const v = await AsyncStorage.getItem(key(userId));
    return v ? Number(v) || 0 : 0;
  } catch {
    return 0;
  }
}

export async function setMailOpened(userId: string, n: number): Promise<void> {
  try {
    await AsyncStorage.setItem(key(userId), String(n));
  } catch {
    // best effort
  }
}
