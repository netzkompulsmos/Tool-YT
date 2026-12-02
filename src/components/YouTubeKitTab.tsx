import React, { useEffect, useRef, useState } from "react";
import { Check, Copy, Download, Loader2, Sparkles } from "lucide-react";
import { renderYouTubeThumbnail } from "../engine/thumbnailRenderer";
import {
  LyricLine,
  ThumbnailConfig,
  ThumbnailLayout,
  VisualConfig,
  YouTubeKit,
} from "../types/studio";

interface YouTubeKitTabProps {
  visualConfig: VisualConfig;
  lyrics: LyricLine[];
  duration: number;
  centerpieceImg: HTMLImageElement | null;
  kit: YouTubeKit | null;
  onKitGenerated: (kit: YouTubeKit) => void;
  thumbConfig: ThumbnailConfig;
  onThumbConfigChange: (patch: Partial<ThumbnailConfig>) => void;
}

const LAYOUT_OPTIONS: { id: ThumbnailLayout; label: string }[] = [
  { id: "split", label: "Split Spotlight" },
  { id: "centered", label: "Center Halo" },
  { id: "cinematic", label: "Cinematic Wide" },
];

export const YouTubeKitTab: React.FC<YouTubeKitTabProps> = ({
  visualConfig,
  lyrics,
  duration,
  centerpieceImg,
  kit,
  onKitGenerated,
  thumbConfig,
  onThumbConfigChange,
}) => {
  const thumbCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Re-render 1280x720 thumbnail whenever inputs or artwork update
  useEffect(() => {
    if (!thumbCanvasRef.current) return;
    renderYouTubeThumbnail({
      canvas: thumbCanvasRef.current,
      visual: visualConfig,
      thumb: thumbConfig,
      centerpieceImg,
    });
  }, [visualConfig, thumbConfig, centerpieceImg]);

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handleGenerateKit = async () => {
    setErrorMsg(null);
    setIsGenerating(true);
    try {
      const res = await fetch("/api/ai/youtube-kit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          songTitle: visualConfig.songTitle,
          artistName: visualConfig.artistName,
          mood: visualConfig.mood,
          lyrics: lyrics.map(({ start, end, text }) => ({ start, end, text })),
          durationSeconds: duration,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate YouTube kit.");

      onKitGenerated(data);
      if (data.thumbnailHook) {
        onThumbConfigChange({
          headline: data.thumbnailHook,
          subtext: data.thumbnailSubtext || visualConfig.artistName,
          accentColor: visualConfig.glowColor,
        });
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not generate YouTube kit.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownloadThumbnail = () => {
    if (!thumbCanvasRef.current) return;
    const dataUrl = thumbCanvasRef.current.toDataURL("image/png");
    const link = document.createElement("a");
    const slug =
      (visualConfig.songTitle || "youtube-thumbnail")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "youtube-thumbnail";
    link.download = `${slug}-1280x720.png`;
    link.href = dataUrl;
    link.click();
  };

  return (
    <div className="flex flex-col gap-6">
      {/* 1. YouTube SEO Generator Header */}
      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-zinc-100">YouTube SEO Package</h2>
            <p className="text-xs text-zinc-400">
              Analyzes your song title, mood, and timed lyrics for high-CTR metadata
            </p>
          </div>
          <button
            type="button"
            disabled={isGenerating}
            onClick={handleGenerateKit}
            className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            {isGenerating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            <span>{isGenerating ? "Generating Kit..." : "Auto-Generate YouTube Kit"}</span>
          </button>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-lg bg-rose-950/50 border border-rose-500/40 px-4 py-3 text-sm text-rose-200"
          >
            {errorMsg}
          </div>
        )}

        {kit ? (
          <div className="flex flex-col gap-5 pt-2">
            {/* 3 Viral Titles */}
            <div className="flex flex-col gap-2">
              <div className="text-xs font-medium text-zinc-400">Clickable Titles</div>
              <div className="flex flex-col divide-y divide-zinc-800/70 rounded-lg border border-zinc-800/80 bg-zinc-900/40">
                {kit.titles.map((title, idx) => {
                  const key = `title-${idx}`;
                  return (
                    <div
                      key={key}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                    >
                      <span className="text-sm text-zinc-100">{title}</span>
                      <button
                        type="button"
                        onClick={() => handleCopy(key, title)}
                        className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md bg-zinc-800/80 hover:bg-zinc-700 text-xs text-zinc-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {copiedKey === key ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedKey === key ? "Copied" : "Copy"}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* SEO Description */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-400">
                  Description &amp; Chapter Timestamps
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy("desc", kit.description)}
                  className="inline-flex items-center gap-1.5 text-xs text-amber-400 hover:text-amber-300 cursor-pointer"
                >
                  {copiedKey === "desc" ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedKey === "desc" ? "Copied" : "Copy Description"}</span>
                </button>
              </div>
              <textarea
                rows={6}
                value={kit.description}
                onChange={(e) => onKitGenerated({ ...kit, description: e.target.value })}
                className="w-full rounded-lg bg-zinc-900/60 border border-zinc-800 p-3 text-xs leading-relaxed text-zinc-200 focus:outline-none focus:border-amber-500"
              />
            </div>

            {/* Hashtags & Tags (Clean Unboxed Text Lists) */}
            <div className="grid grid-cols-1 gap-4">
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-400">Hashtags</span>
                  <button
                    type="button"
                    onClick={() => handleCopy("hashtags", kit.hashtags.join(" "))}
                    className="inline-flex items-center gap-1 text-xs text-amber-400 hover:text-amber-300 cursor-pointer"
                  >
                    {copiedKey === "hashtags" ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedKey === "hashtags" ? "Copied" : "Copy"}</span>
                  </button>
                </div>
                <p className="text-xs text-zinc-300 leading-relaxed font-mono">
                  {kit.hashtags.join("  ")}
                </p>
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-400">YouTube Keyword Tags</span>
                  <button
                    type="button"
                    onClick={() => handleCopy("tags", kit.tags.join(", "))}
                    className="inline-flex items-center gap-1 text-xs text-amber-400 hover:text-amber-300 cursor-pointer"
                  >
                    {copiedKey === "tags" ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedKey === "tags" ? "Copied" : "Copy CSV"}</span>
                  </button>
                </div>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  {kit.tags.join(", ")}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-lg border border-zinc-800/80 bg-zinc-900/30 p-5 text-xs text-zinc-400 leading-relaxed">
            Click <strong className="text-zinc-200 font-medium">Auto-Generate YouTube Kit</strong>{" "}
            to craft 3 viral titles, a timestamped description, hashtags, keyword tags, and a
            thumbnail hook based on your track.
          </div>
        )}
      </section>

      {/* 2. 1280x720 YouTube Thumbnail Studio */}
      <section className="pt-5 border-t border-zinc-800/80 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-zinc-100">
              YouTube Thumbnail Studio
            </h2>
            <p className="text-xs text-zinc-400 font-mono tabular-nums">
              1280 × 720 PNG · Live Canvas Composer
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadThumbnail}
            className="inline-flex items-center gap-2 h-9 px-3.5 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 font-semibold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download Thumbnail (.png)</span>
          </button>
        </div>

        {/* Live 1280x720 Canvas Preview */}
        <div className="rounded-xl overflow-hidden border border-zinc-800 bg-black">
          <canvas
            ref={thumbCanvasRef}
            width={1280}
            height={720}
            className="w-full h-auto aspect-video block"
          />
        </div>

        {/* Thumbnail Controls */}
        <div className="grid grid-cols-3 gap-1 rounded-lg bg-zinc-900 p-1 border border-zinc-800">
          {LAYOUT_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onThumbConfigChange({ layout: opt.id })}
              className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                thumbConfig.layout === opt.id
                  ? "bg-zinc-800 text-amber-400"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">
              Thumbnail Headline
            </label>
            <input
              type="text"
              value={thumbConfig.headline}
              onChange={(e) => onThumbConfigChange({ headline: e.target.value })}
              className="w-full h-10 rounded-lg bg-zinc-900 border border-zinc-800 px-3 text-sm text-zinc-100 focus:outline-none focus:border-amber-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">
              Subtext
            </label>
            <input
              type="text"
              value={thumbConfig.subtext}
              onChange={(e) => onThumbConfigChange({ subtext: e.target.value })}
              className="w-full h-10 rounded-lg bg-zinc-900 border border-zinc-800 px-3 text-sm text-zinc-100 focus:outline-none focus:border-amber-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">
              Top Label
            </label>
            <input
              type="text"
              value={thumbConfig.cornerTag}
              onChange={(e) => onThumbConfigChange({ cornerTag: e.target.value })}
              className="w-full h-10 rounded-lg bg-zinc-900 border border-zinc-800 px-3 text-sm text-zinc-100 focus:outline-none focus:border-amber-500"
            />
          </div>
        </div>
      </section>
    </div>
  );
};
