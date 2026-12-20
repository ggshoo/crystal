/** The shared, user-facing numbers for the Christmas market economy.
 *
 * The database migration is authoritative for enforcement; keeping these
 * values here keeps the reward copy and shop UI in sync with it.
 */
export const PARTY_ECONOMY = {
  dailyGameCap: 120,
  /** Every game costs this to play (migration 032). */
  gameEntry: 10,
  /** A sticker donation at the Soup Kitchen gives this many points, plus $1 from Crystal. */
  stickerDonationPoints: 50,
  triviaEntry: 10,
  triviaEasyPerAnswer: 5,
  triviaHardPerAnswer: 10,
  rinkPointsPer25Score: 1,
  rinkRunCap: 60,
  /** Toy Workshop (migration 034): every day has a 60-second clock. A finished
   *  match pays matchFinish, plus 1 point for every 2 seconds left (20 to 49). */
  matchSeconds: 60,
  matchFinish: 20,
  raclettePerOrder: 3,
  racletteRunCap: 60,
} as const;

export const COCOA_SHOP: { item: string; cost: number }[] = [
  { item: "cane", cost: 30 },
  { item: "mitten", cost: 50 },
  { item: "skatestar", cost: 75 },
  { item: "globe", cost: 100 },
  { item: "deer", cost: 130 },
  { item: "bear", cost: 165 },
];
