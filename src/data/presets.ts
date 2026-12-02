import { BeatPreset, LyricLine, PresetArtwork, VisualConfig } from "../types/studio";

export const PRESET_ARTWORKS: PresetArtwork[] = [
  {
    id: "golden-rose",
    name: "Glowing Golden Rose",
    subtitle: "Warm amber petals on obsidian",
    url: "/src/assets/images/centerpiece_golden_rose_1796202762674.jpg",
    suggestedGlow: "#F59E0B",
  },
  {
    id: "cyberpunk-city",
    name: "Midnight Rain City",
    subtitle: "Wet asphalt violet & gold glow",
    url: "/src/assets/images/centerpiece_cyberpunk_city_1796202765961.jpg",
    suggestedGlow: "#A855F7",
  },
  {
    id: "anime-lofi",
    name: "Anime Lo-Fi Night",
    subtitle: "Warm lamp & rainy skyline",
    url: "/src/assets/images/centerpiece_anime_lofi_1796202765619.jpg",
    suggestedGlow: "#38BDF8",
  },
  {
    id: "dark-portrait",
    name: "Golden Halo Silhouette",
    subtitle: "Editorial rim-lit dark profile",
    url: "/src/assets/images/centerpiece_dark_portrait_1796202765822.jpg",
    suggestedGlow: "#F43F5E",
  },
];

export const GLOW_COLORS = [
  { name: "Studio Gold", hex: "#F59E0B" },
  { name: "Electric Cyan", hex: "#22D3EE" },
  { name: "Velvet Crimson", hex: "#F43F5E" },
  { name: "Royal Violet", hex: "#A855F7" },
  { name: "Emerald Pulse", hex: "#10B981" },
  { name: "Pure Ivory", hex: "#F4F4F5" },
];

export const BEAT_PRESETS: BeatPreset[] = [
  {
    id: "golden-pulse",
    name: "Golden Pulse",
    bpm: 108,
    duration: 18,
    description: "Deep 808 sub-bass hits with warm dark minor chords",
  },
  {
    id: "midnight-lofi",
    name: "Midnight Lo-Fi",
    bpm: 84,
    duration: 20,
    description: "Laid-back kick groove with dreamy Rhodes-like harmonies",
  },
  {
    id: "obsidian-trap",
    name: "Obsidian Trap",
    bpm: 128,
    duration: 16,
    description: "Heavy punchy bass drops and crisp rolling hats",
  },
  {
    id: "velvet-ambient",
    name: "Velvet Ambient",
    bpm: 92,
    duration: 20,
    description: "Hypnotic sub pulse with cinematic bell shimmer",
  },
];

export const TTS_VOICES = [
  { id: "Kore", label: "Kore", desc: "Warm, balanced & expressive" },
  { id: "Puck", label: "Puck", desc: "Energetic, bright & rhythmic" },
  { id: "Charon", label: "Charon", desc: "Deep, cinematic & authoritative" },
  { id: "Fenrir", label: "Fenrir", desc: "Bold, resonant & dramatic" },
  { id: "Zephyr", label: "Zephyr", desc: "Airy, smooth & intimate" },
];

export const DEFAULT_DEMO_LYRICS: LyricLine[] = [
  { id: "l-1", start: 0.4, end: 3.1, text: "Midnight shadows fading in the amber light" },
  { id: "l-2", start: 3.2, end: 6.0, text: "Every bass drop pulling stars out of the night" },
  { id: "l-3", start: 6.1, end: 8.9, text: "Golden petals blooming where the silence stays" },
  { id: "l-4", start: 9.0, end: 11.9, text: "Feel the heartbeat rising through the velvet haze" },
  { id: "l-5", start: 12.0, end: 14.9, text: "Turn the volume up and let the rhythm glow" },
  { id: "l-6", start: 15.0, end: 17.8, text: "Dancing in the pulse of everything we know" },
];

export const INITIAL_VISUAL_CONFIG: VisualConfig = {
  aspectRatio: "16:9",
  centerpieceMode: "image",
  centerpieceImageUrl: PRESET_ARTWORKS[0].url,
  centerpieceLabel: PRESET_ARTWORKS[0].name,
  beatReactivity: 115,
  glowColor: "#F59E0B",
  glowIntensity: 105,
  particlesEnabled: true,
  lightStreaksEnabled: true,
  spectrumRingEnabled: true,
  animationPreset: "beat-pop",
  songTitle: "Golden Rose in Midnight",
  artistName: "BeatPulse Collective",
  watermark: "@BeatPulseStudio",
  mood: "Dark Aesthetic · Atmospheric Bass",
  bgVideoEnabled: false,
  bgVideoUrl: null,
  bgVideoDim: 68,
  imageAdjustments: {
    brightness: 100,
    contrast: 104,
    saturation: 105,
    hueRotate: 0,
    frameShape: "rounded",
  },
};
