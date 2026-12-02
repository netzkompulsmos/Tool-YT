import React, { useRef } from "react";
import { Film, ImagePlus, RotateCcw, Sparkles, X } from "lucide-react";
import { GLOW_COLORS, PRESET_ARTWORKS } from "../data/presets";
import {
  FrameShape,
  LyricAnimationPreset,
  VisualConfig,
} from "../types/studio";

interface VisualsMotionTabProps {
  config: VisualConfig;
  onChange: (patch: Partial<VisualConfig>) => void;
  onUploadCenterpiece: (file: File) => void;
  onUploadBgVideo: (file: File) => void;
  onClearBgVideo: () => void;
}

const ANIMATION_PRESETS: {
  id: LyricAnimationPreset;
  name: string;
  desc: string;
}[] = [
  { id: "beat-pop", name: "Beat Pop", desc: "Snappy bass scale punch with sparkle sweep" },
  { id: "smooth-glow", name: "Smooth Glow", desc: "Soft blur entrance with luminous hover" },
  { id: "kinetic-bounce", name: "Kinetic Bounce", desc: "Rhythmic vertical bounce on sub kicks" },
  { id: "editorial-drift", name: "Editorial Drift", desc: "Clean slide-up with next-line preview" },
];

const FRAME_SHAPES: { id: FrameShape; label: string }[] = [
  { id: "rounded", label: "Rounded" },
  { id: "circle", label: "Circle" },
  { id: "vinyl", label: "Vinyl Spin" },
  { id: "clean", label: "Sharp" },
];

export const VisualsMotionTab: React.FC<VisualsMotionTabProps> = ({
  config,
  onChange,
  onUploadCenterpiece,
  onUploadBgVideo,
  onClearBgVideo,
}) => {
  const imgInputRef = useRef<HTMLInputElement | null>(null);
  const vidInputRef = useRef<HTMLInputElement | null>(null);

  const updateAdj = (patch: Partial<VisualConfig["imageAdjustments"]>) => {
    onChange({
      imageAdjustments: { ...config.imageAdjustments, ...patch },
    });
  };

  return (
    <div className="flex flex-col gap-6">
      {/* 1. Centerpiece Artwork Gallery & Upload */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-zinc-100">Centerpiece Visual</h2>
            <p className="text-xs text-zinc-400">
              Select a curated dark studio artwork, procedural rose, or upload your own
            </p>
          </div>
          <input
            ref={imgInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onUploadCenterpiece(f);
              e.target.value = "";
            }}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => imgInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ImagePlus className="w-3.5 h-3.5" />
            <span>Upload Image</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {PRESET_ARTWORKS.map((art) => {
            const isSelected =
              config.centerpieceMode === "image" && config.centerpieceImageUrl === art.url;
            return (
              <button
                key={art.id}
                type="button"
                onClick={() =>
                  onChange({
                    centerpieceMode: "image",
                    centerpieceImageUrl: art.url,
                    centerpieceLabel: art.name,
                    glowColor: art.suggestedGlow,
                  })
                }
                className={`group relative overflow-hidden rounded-lg border text-left transition-all cursor-pointer ${
                  isSelected
                    ? "border-amber-500 ring-1 ring-amber-500/40"
                    : "border-zinc-800 hover:border-zinc-600"
                }`}
              >
                <div className="aspect-square w-full bg-zinc-950 overflow-hidden">
                  <img
                    src={art.url}
                    alt={art.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div className="bg-zinc-950/90 px-2.5 py-2">
                  <div className="text-xs font-medium text-zinc-100 truncate">{art.name}</div>
                </div>
              </button>
            );
          })}

          {/* Procedural Glowing Rose Option */}
          <button
            type="button"
            onClick={() =>
              onChange({
                centerpieceMode: "procedural-rose",
                centerpieceLabel: "Procedural Glowing Rose",
              })
            }
            className={`group relative overflow-hidden rounded-lg border text-left transition-all cursor-pointer flex flex-col ${
              config.centerpieceMode === "procedural-rose"
                ? "border-amber-500 ring-1 ring-amber-500/40"
                : "border-zinc-800 hover:border-zinc-600"
            }`}
          >
            <div className="aspect-square w-full bg-gradient-to-br from-amber-500/20 via-zinc-950 to-zinc-950 flex flex-col items-center justify-center p-3 text-center">
              <Sparkles className="w-7 h-7 text-amber-400 mb-2" />
              <span className="text-xs font-medium text-zinc-200">Live Canvas</span>
              <span className="text-[11px] text-zinc-400 mt-0.5">Procedural Rose</span>
            </div>
            <div className="bg-zinc-950/90 px-2.5 py-2">
              <div className="text-xs font-medium text-zinc-100 truncate">Procedural Rose</div>
            </div>
          </button>
        </div>

        {/* Non-Destructive Image Look Controls */}
        {config.centerpieceMode === "image" && (
          <div className="pt-3 border-t border-zinc-800/70 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-zinc-300">Frame &amp; Color Grade</span>
              <button
                type="button"
                onClick={() =>
                  updateAdj({
                    brightness: 100,
                    contrast: 104,
                    saturation: 105,
                    hueRotate: 0,
                  })
                }
                className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-zinc-200 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset Grade</span>
              </button>
            </div>

            <div className="grid grid-cols-4 gap-1 rounded-lg bg-zinc-900 p-1 border border-zinc-800">
              {FRAME_SHAPES.map((shape) => (
                <button
                  key={shape.id}
                  type="button"
                  onClick={() => updateAdj({ frameShape: shape.id })}
                  className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    config.imageAdjustments.frameShape === shape.id
                      ? "bg-zinc-800 text-amber-400"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {shape.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-zinc-400">Brightness</span>
                  <span className="font-mono tabular-nums text-zinc-300">
                    {config.imageAdjustments.brightness}%
                  </span>
                </div>
                <input
                  type="range"
                  min={60}
                  max={145}
                  value={config.imageAdjustments.brightness}
                  onChange={(e) => updateAdj({ brightness: Number(e.target.value) })}
                  className="w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-zinc-400">Contrast</span>
                  <span className="font-mono tabular-nums text-zinc-300">
                    {config.imageAdjustments.contrast}%
                  </span>
                </div>
                <input
                  type="range"
                  min={70}
                  max={150}
                  value={config.imageAdjustments.contrast}
                  onChange={(e) => updateAdj({ contrast: Number(e.target.value) })}
                  className="w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-zinc-400">Saturation</span>
                  <span className="font-mono tabular-nums text-zinc-300">
                    {config.imageAdjustments.saturation}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={180}
                  value={config.imageAdjustments.saturation}
                  onChange={(e) => updateAdj({ saturation: Number(e.target.value) })}
                  className="w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-zinc-400">Hue Shift</span>
                  <span className="font-mono tabular-nums text-zinc-300">
                    {config.imageAdjustments.hueRotate}°
                  </span>
                </div>
                <input
                  type="range"
                  min={-180}
                  max={180}
                  value={config.imageAdjustments.hueRotate}
                  onChange={(e) => updateAdj({ hueRotate: Number(e.target.value) })}
                  className="w-full"
                />
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 2. Bop-Bop Beat Reactivity & Glow Controls */}
      <section className="pt-5 border-t border-zinc-800/80 flex flex-col gap-4">
        <h2 className="text-base font-semibold text-zinc-100">Bop-Bop Beat Reactivity</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="text-zinc-400">Bass Bounce Intensity</span>
              <span className="font-mono tabular-nums text-amber-400">
                {config.beatReactivity}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={200}
              value={config.beatReactivity}
              onChange={(e) => onChange({ beatReactivity: Number(e.target.value) })}
              className="w-full"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="text-zinc-400">Aura Glow Strength</span>
              <span className="font-mono tabular-nums text-amber-400">
                {config.glowIntensity}%
              </span>
            </div>
            <input
              type="range"
              min={20}
              max={150}
              value={config.glowIntensity}
              onChange={(e) => onChange({ glowIntensity: Number(e.target.value) })}
              className="w-full"
            />
          </div>
        </div>

        {/* Aura Glow Color Swatches */}
        <div>
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="text-zinc-400">Glow Aura Palette</span>
            <span className="font-mono text-zinc-400">{config.glowColor.toUpperCase()}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {GLOW_COLORS.map((swatch) => {
              const active = config.glowColor.toLowerCase() === swatch.hex.toLowerCase();
              return (
                <button
                  key={swatch.hex}
                  type="button"
                  onClick={() => onChange({ glowColor: swatch.hex })}
                  title={swatch.name}
                  className={`h-8 px-2.5 rounded-lg border text-xs flex items-center gap-2 transition-colors cursor-pointer ${
                    active
                      ? "border-amber-400 bg-zinc-800 text-zinc-100"
                      : "border-zinc-800 bg-zinc-900/60 text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: swatch.hex }}
                  />
                  <span>{swatch.name.split(" ")[1] || swatch.name}</span>
                </button>
              );
            })}
            <label className="h-8 px-2.5 rounded-lg border border-zinc-800 bg-zinc-900/60 text-xs text-zinc-400 hover:text-zinc-200 flex items-center gap-2 cursor-pointer">
              <input
                type="color"
                value={config.glowColor}
                onChange={(e) => onChange({ glowColor: e.target.value })}
                className="w-4 h-4 bg-transparent border-0 p-0 cursor-pointer"
              />
              <span>Custom</span>
            </label>
          </div>
        </div>

        {/* Visual Effect Toggles */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {[
            {
              label: "Floating Dust",
              checked: config.particlesEnabled,
              onToggle: () => onChange({ particlesEnabled: !config.particlesEnabled }),
            },
            {
              label: "Light Streaks",
              checked: config.lightStreaksEnabled,
              onToggle: () => onChange({ lightStreaksEnabled: !config.lightStreaksEnabled }),
            },
            {
              label: "Spectrum Ring",
              checked: config.spectrumRingEnabled,
              onToggle: () => onChange({ spectrumRingEnabled: !config.spectrumRingEnabled }),
            },
          ].map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={item.onToggle}
              className={`h-10 px-3 rounded-lg border text-xs font-medium flex items-center justify-between transition-colors cursor-pointer ${
                item.checked
                  ? "border-amber-500/50 bg-amber-500/10 text-amber-300"
                  : "border-zinc-800 bg-zinc-900/50 text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <span>{item.label}</span>
              <span className="font-mono text-[11px]">{item.checked ? "ON" : "OFF"}</span>
            </button>
          ))}
        </div>

        {/* Kinetic Lyric Animation Presets */}
        <div>
          <label className="block text-xs font-medium text-zinc-400 mb-2">
            Lyric Motion Preset
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {ANIMATION_PRESETS.map((preset) => {
              const active = config.animationPreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onChange({ animationPreset: preset.id })}
                  className={`rounded-lg border p-3 text-left transition-colors cursor-pointer ${
                    active
                      ? "border-amber-500 bg-zinc-900 text-zinc-100"
                      : "border-zinc-800 bg-zinc-900/40 text-zinc-300 hover:border-zinc-700"
                  }`}
                >
                  <div className="text-xs font-semibold text-zinc-100">{preset.name}</div>
                  <div className="text-xs text-zinc-400 mt-0.5">{preset.desc}</div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Background Video Loop (MP4/WebM) */}
      <section className="pt-5 border-t border-zinc-800/80 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-zinc-100">Background Video Loop</h2>
            <p className="text-xs text-zinc-400">
              Layer a looping MP4 or WebM clip behind the lyrics during preview &amp; export
            </p>
          </div>
          <button
            type="button"
            onClick={() => onChange({ bgVideoEnabled: !config.bgVideoEnabled })}
            className={`h-8 px-3 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              config.bgVideoEnabled
                ? "border-amber-500/60 bg-amber-500/15 text-amber-300"
                : "border-zinc-800 bg-zinc-900 text-zinc-400"
            }`}
          >
            {config.bgVideoEnabled ? "Enabled" : "Disabled"}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            ref={vidInputRef}
            type="file"
            accept="video/mp4,video/webm,.mp4,.webm"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onUploadBgVideo(f);
              e.target.value = "";
            }}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => vidInputRef.current?.click()}
            className="inline-flex items-center gap-2 h-9 px-3.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-200 transition-colors cursor-pointer"
          >
            <Film className="w-3.5 h-3.5 text-amber-400" />
            <span>{config.bgVideoUrl ? "Replace Background Loop" : "Upload MP4 / WebM Loop"}</span>
          </button>

          {config.bgVideoUrl && (
            <button
              type="button"
              onClick={onClearBgVideo}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs text-zinc-400 hover:text-rose-400 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Remove</span>
            </button>
          )}
        </div>

        {config.bgVideoUrl && (
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-zinc-400">Backdrop Contrast Scrim</span>
              <span className="font-mono tabular-nums text-zinc-300">{config.bgVideoDim}%</span>
            </div>
            <input
              type="range"
              min={30}
              max={90}
              value={config.bgVideoDim}
              onChange={(e) => onChange({ bgVideoDim: Number(e.target.value) })}
              className="w-full"
            />
          </div>
        )}
      </section>

      {/* 4. Track Typography Metadata */}
      <section className="pt-5 border-t border-zinc-800/80 flex flex-col gap-3">
        <h2 className="text-base font-semibold text-zinc-100">On-Screen Credits</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">
              Song Title
            </label>
            <input
              type="text"
              value={config.songTitle}
              onChange={(e) => onChange({ songTitle: e.target.value })}
              className="w-full h-10 rounded-lg bg-zinc-900 border border-zinc-800 px-3 text-sm text-zinc-100 focus:outline-none focus:border-amber-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">
              Artist / Channel
            </label>
            <input
              type="text"
              value={config.artistName}
              onChange={(e) => onChange({ artistName: e.target.value })}
              className="w-full h-10 rounded-lg bg-zinc-900 border border-zinc-800 px-3 text-sm text-zinc-100 focus:outline-none focus:border-amber-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">
              Channel Watermark
            </label>
            <input
              type="text"
              value={config.watermark}
              onChange={(e) => onChange({ watermark: e.target.value })}
              placeholder="@YourChannel"
              className="w-full h-10 rounded-lg bg-zinc-900 border border-zinc-800 px-3 text-sm text-zinc-100 focus:outline-none focus:border-amber-500"
            />
          </div>
        </div>
      </section>
    </div>
  );
};
