/**
 * Crystal — party sound (2026-12-16). Jingle Bells, a market crowd and kids
 * laughing (Pixabay, see assets/audio/party/CREDITS.md). Starts after a tap
 * (phones need one), loops, goes quiet in Christmas Wish, and has one on/off.
 */

import AsyncStorage from "@react-native-async-storage/async-storage";
import { type AudioPlayer, createAudioPlayer, setAudioModeAsync } from "expo-audio";

const KEY = "crystal.party.sound";
const LOUD = { music: 0.32, crowd: 0.55, kids: 0.22 };
const QUIET = { music: 0.12, crowd: 0, kids: 0 };

let players: { music: AudioPlayer; crowd: AudioPlayer; kids: AudioPlayer } | null = null;
let on = true;
let quiet = false;

export async function soundOn(): Promise<boolean> {
  try {
    on = (await AsyncStorage.getItem(KEY)) !== "off";
  } catch {
    on = true;
  }
  return on;
}

function apply() {
  if (!players) return;
  const v = quiet ? QUIET : LOUD;
  for (const k of ["music", "crowd", "kids"] as const) players[k].volume = on ? v[k] : 0;
}

/** Start the party sound. Call from a tap. */
export async function startPartySound(): Promise<void> {
  await soundOn();
  try {
    if (!players) {
      await setAudioModeAsync({ playsInSilentMode: false, shouldPlayInBackground: false }).catch(() => {});
      players = {
        music: createAudioPlayer(require("@/assets/audio/party/jingle-bells.mp3")),
        crowd: createAudioPlayer(require("@/assets/audio/party/market-crowd.mp3")),
        kids: createAudioPlayer(require("@/assets/audio/party/kids-laughing.mp3")),
      };
      for (const p of Object.values(players)) p.loop = true;
    }
    apply();
    if (on) for (const p of Object.values(players)) p.play();
  } catch {
    // Sound is a nice-to-have.
  }
}

export function stopPartySound() {
  if (!players) return;
  try {
    for (const p of Object.values(players)) {
      p.pause();
      p.remove();
    }
  } catch {
    // ignore
  }
  players = null;
}

export async function setSoundOn(v: boolean) {
  on = v;
  try {
    await AsyncStorage.setItem(KEY, v ? "on" : "off");
  } catch {
    // ignore
  }
  if (players) {
    apply();
    for (const p of Object.values(players)) (v ? p.play() : p.pause());
  } else if (v) await startPartySound();
}

/** Christmas Wish is a quiet place: music low, crowd and kids off. */
export function setQuiet(v: boolean) {
  quiet = v;
  apply();
}

export const isSoundOn = () => on;
