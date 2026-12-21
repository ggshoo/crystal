/**
 * Crystal — party sound (2026-12-16). Two songs, a market crowd and kids
 * laughing (Pixabay, see assets/audio/party/CREDITS.md). Starts after a tap
 * (phones need one), and has one on/off.
 *
 * Every hour, by the clock on the phone:
 *   :00 to :29  the Christmas song (the main song), with the crowd and kids
 *   :30 to :44  just the crowd and kids
 *   :45 to :59  Jingle Bells, with the crowd and kids
 * In St. Christmas Cathedral the music is very faint and the crowd is gone.
 */

import AsyncStorage from "@react-native-async-storage/async-storage";
import { type AudioPlayer, createAudioPlayer, setAudioModeAsync } from "expo-audio";

const KEY = "crystal.party.sound";
const LOUD = { song: 0.34, jingle: 0.3, crowd: 0.55, kids: 0.22 };
const QUIET = { song: 0.05, jingle: 0.05, crowd: 0, kids: 0 };
// The party recap (2026-12-21): the Christmas song all the way through, with a
// faint crowd behind it.
const RECAP = { song: 0.42, jingle: 0.38, crowd: 0.1, kids: 0 };

type Track = "song" | "jingle" | "crowd" | "kids";
type Music = "song" | "jingle" | null;
const TRACKS: Track[] = ["song", "jingle", "crowd", "kids"];

let players: Record<Track, AudioPlayer> | null = null;
let on = true;
let quiet = false;
let recap = false;
let current: Music = null;
let timer: ReturnType<typeof setInterval> | null = null;

/** Which song plays right now, by the minute of the hour. */
export function musicNow(d = new Date()): Music {
  const m = d.getMinutes();
  if (m < 30) return "song";
  if (m >= 45) return "jingle";
  return null;
}

export async function soundOn(): Promise<boolean> {
  try {
    on = (await AsyncStorage.getItem(KEY)) !== "off";
  } catch {
    on = true;
  }
  return on;
}

/** What the elf band shows (2026-12-20): the song that is playing now, or null. */
export const SONG_TITLE: Record<"song" | "jingle", string> = { song: "Christmas music", jingle: "Jingle Bells" };
const listeners = new Set<(m: Music) => void>();
let lastSent: Music = null;
export function musicPlaying(): Music {
  return players && on ? current : null;
}
/** Hear when music starts, stops or changes song. Returns an unsubscribe. */
export function onMusic(cb: (m: Music) => void): () => void {
  listeners.add(cb);
  cb(musicPlaying());
  return () => {
    listeners.delete(cb);
  };
}
const soundListeners = new Set<(on: boolean) => void>();
let lastOn = false;
const soundPlaying = () => !!players && on;
/** Hear when the party sound (songs and crowd) goes on or off. Returns an unsubscribe. */
export function onSound(cb: (on: boolean) => void): () => void {
  soundListeners.add(cb);
  cb(soundPlaying());
  return () => {
    soundListeners.delete(cb);
  };
}
function emit() {
  const now = soundPlaying();
  if (now !== lastOn) {
    lastOn = now;
    for (const cb of soundListeners) cb(now);
  }
  const m = musicPlaying();
  if (m === lastSent) return;
  lastSent = m;
  for (const cb of listeners) cb(m);
}

function playing(t: Track) {
  if (t === "crowd" || t === "kids") return true;
  return t === current;
}

function apply() {
  emit();
  if (!players) return;
  const v = quiet ? QUIET : recap ? RECAP : LOUD;
  for (const t of TRACKS) {
    const p = players[t];
    try {
      p.volume = on && playing(t) ? v[t] : 0;
      if (on && playing(t)) {
        if (!p.playing) p.play();
      } else if (p.playing) p.pause();
    } catch {
      // ignore
    }
  }
}

/** Switch songs when the hour moves on. A song starts from the top. */
function tick() {
  if (!players) return;
  const next = recap ? current ?? "song" : musicNow();
  if (next !== current) {
    current = next;
    if (next) {
      try {
        void players[next].seekTo(0);
      } catch {
        // ignore
      }
    }
  }
  apply();
}

/** Set while the sound is loading, so two quick taps can't start it twice. */
let starting: Promise<void> | null = null;
let startedAt = 0;

/** Start the party sound. Call from a tap. */
export function startPartySound(): Promise<void> {
  starting ??= start().finally(() => {
    starting = null;
  });
  return starting;
}

async function start(): Promise<void> {
  await soundOn();
  try {
    if (!players) {
      // iPhones (2026-12-19): play even with the ring switch on silent. Most
      // phones sit on silent, so the market was quiet for nearly everyone.
      // The speaker button on the square still turns it off.
      await setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: false, interruptionMode: "mixWithOthers" }).catch(() => {});
      players = {
        song: createAudioPlayer(require("@/assets/audio/party/christmas-music.mp3")),
        jingle: createAudioPlayer(require("@/assets/audio/party/jingle-bells.mp3")),
        crowd: createAudioPlayer(require("@/assets/audio/party/market-crowd.mp3")),
        kids: createAudioPlayer(require("@/assets/audio/party/kids-laughing.mp3")),
      };
      for (const p of Object.values(players)) p.loop = true;
      current = recap ? "song" : musicNow();
      startedAt = Date.now();
    }
    apply();
    if (!timer) timer = setInterval(tick, 15000);
  } catch {
    // Sound is a nice-to-have.
  }
}

export function stopPartySound() {
  if (timer) clearInterval(timer);
  timer = null;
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
  current = null;
  emit();
}

export async function setSoundOn(v: boolean) {
  on = v;
  try {
    await AsyncStorage.setItem(KEY, v ? "on" : "off");
  } catch {
    // ignore
  }
  if (players) apply();
  else if (v) await startPartySound();
}

/**
 * The speaker button and the elf band. The first tap anywhere on the square
 * starts the sound, so when that tap lands here it shouldn't turn it off again.
 */
export async function toggleSound() {
  if (starting) await starting;
  const playing = soundPlaying();
  if (playing && Date.now() - startedAt < 900) return;
  await setSoundOn(!playing);
}

/** St. Christmas Cathedral is a quiet place: music very faint, crowd and kids off. */
export function setQuiet(v: boolean) {
  quiet = v;
  apply();
}

/** The party recap: music the whole time, not by the clock. Off goes back to the clock. */
export function setRecapMusic(v: boolean) {
  recap = v;
  if (players) {
    const next = v ? "song" : musicNow();
    if (next !== current) {
      current = next;
      if (next) {
        try {
          void players[next].seekTo(0);
        } catch {
          // ignore
        }
      }
    }
  }
  apply();
}

export const isSoundOn = () => on;
