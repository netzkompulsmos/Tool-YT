export type AspectRatio = "16:9" | "9:16";

export type StudioTab = "audio" | "visuals" | "export" | "youtube";

export type LyricAnimationPreset =
  | "beat-pop"
  | "smooth-glow"
  | "kinetic-bounce"
  | "editorial-drift";

export type CenterpieceMode = "image" | "procedural-rose";

export type FrameShape = "rounded" | "circle" | "vinyl" | "clean";

export type ThumbnailLayout = "split" | "centered" | "cinematic";

export interface LyricLine {
  id: string;
  start: number;
  end: number;
  text: string;
}

export interface ImageAdjustments {
  brightness: number; // 50 to 150 (default 100)
  contrast: number; // 50 to 150 (default 100)
  saturation: number; // 0 to 200 (default 100)
  hueRotate: number; // -180 to 180 (default 0)
  frameShape: FrameShape;
}

export interface VisualConfig {
  aspectRatio: AspectRatio;
  centerpieceMode: CenterpieceMode;
  centerpieceImageUrl: string;
  centerpieceLabel: string;
  beatReactivity: number; // 0 to 200 (default 100)
  glowColor: string;
  glowIntensity: number; // 0 to 150 (default 100)
  particlesEnabled: boolean;
  lightStreaksEnabled: boolean;
  spectrumRingEnabled: boolean;
  animationPreset: LyricAnimationPreset;
  songTitle: string;
  artistName: string;
  watermark: string;
  mood: string;
  bgVideoEnabled: boolean;
  bgVideoUrl: string | null;
  bgVideoDim: number; // 30 to 90 (default 65)
  imageAdjustments: ImageAdjustments;
}

export interface YouTubeKit {
  titles: string[];
  description: string;
  hashtags: string[];
  tags: string[];
  thumbnailHook: string;
  thumbnailSubtext: string;
}

export interface ThumbnailConfig {
  layout: ThumbnailLayout;
  headline: string;
  subtext: string;
  cornerTag: string;
  accentColor: string;
}

export interface PresetArtwork {
  id: string;
  name: string;
  subtitle: string;
  url: string;
  suggestedGlow: string;
}

export interface BeatPreset {
  id: string;
  name: string;
  bpm: number;
  duration: number;
  description: string;
}
