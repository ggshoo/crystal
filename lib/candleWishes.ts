import { supabase } from "@/lib/supabase";

export type CandleWish = {
  id: string;
  message: string;
  created_at: string;
};

/** The RPC owns the user id so the app never submits or reads an author. */
export async function lightCandle(message: string): Promise<CandleWish> {
  const { data, error } = await supabase.rpc("light_candle", {
    wish: message.trim(),
  });

  if (error) throw error;
  const wish = data?.[0] as CandleWish | undefined;
  if (!wish) throw new Error("candle_not_lit");
  return wish;
}

/** Returns only public candle messages; author identity is never selected. */
export async function fetchCandleWishes(): Promise<CandleWish[]> {
  const { data, error } = await supabase.rpc("list_candle_wishes", {
    limit_count: 80,
  });

  if (error) throw error;
  return (data ?? []) as CandleWish[];
}
