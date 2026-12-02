import React from "react";
import { Download, Film, Square, Video } from "lucide-react";
import { AspectRatio } from "../types/studio";

interface ExportVideoTabProps {
  aspectRatio: AspectRatio;
  duration: number;
  songTitle: string;
  isRendering: boolean;
  renderProgress: number;
  renderStatus: string;
  renderError: string | null;
  exportedUrl: string | null;
  exportedSizeBytes: number;
  exportedMime: string;
  monitorWhileRendering: boolean;
  onToggleMonitorWhileRendering: (val: boolean) => void;
  onStartRender: () => void;
  onCancelRender: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes <= 0) return "0 MB";
  const mb = bytes / (1024 * 1024);
  return mb >= 1 ? `${mb.toFixed(2)} MB` : `${Math.round(bytes / 1024)} KB`;
}

function formatDurationLabel(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export const ExportVideoTab: React.FC<ExportVideoTabProps> = ({
  aspectRatio,
  duration,
  songTitle,
  isRendering,
  renderProgress,
  renderStatus,
  renderError,
  exportedUrl,
  exportedSizeBytes,
  exportedMime,
  monitorWhileRendering,
  onToggleMonitorWhileRendering,
  onStartRender,
  onCancelRender,
}) => {
  const resolution = aspectRatio === "16:9" ? "1280 × 720 (HD YouTube)" : "720 × 1280 (Shorts / TikTok)";
  const safeFileName = `${(songTitle || "beatpulse-video")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "beatpulse-video"}.webm`;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-base font-semibold text-zinc-100">
          Real-Time Video Renderer &amp; Exporter
        </h2>
        <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
          Captures the live 30fps HTML5 Canvas combined with the Web Audio stream via MediaRecorder
          from 0:00 to the end of your track. The resulting video includes both beat-reactive visuals
          and full synchronized audio.
        </p>
      </div>

      {/* Export Spec Grid */}
      <div className="grid grid-cols-2 gap-3 rounded-xl bg-zinc-900/50 border border-zinc-800/80 p-4">
        <div>
          <div className="text-xs text-zinc-400">Output Resolution</div>
          <div className="font-mono text-xs font-medium text-zinc-100 mt-1 tabular-nums">
            {resolution}
          </div>
        </div>
        <div>
          <div className="text-xs text-zinc-400">Frame Rate &amp; Bitrate</div>
          <div className="font-mono text-xs font-medium text-zinc-100 mt-1 tabular-nums">
            30 fps · 5.5 Mbps
          </div>
        </div>
        <div>
          <div className="text-xs text-zinc-400">Track Duration</div>
          <div className="font-mono text-xs font-medium text-zinc-100 mt-1 tabular-nums">
            {formatDurationLabel(duration)} ({duration.toFixed(1)}s)
          </div>
        </div>
        <div>
          <div className="text-xs text-zinc-400">Container &amp; Codec</div>
          <div className="font-mono text-xs font-medium text-zinc-100 mt-1">
            {exportedMime || "WebM (VP9 + Opus)"}
          </div>
        </div>
      </div>

      {/* Monitor Audio Option */}
      <label className="flex items-center justify-between gap-3 rounded-lg bg-zinc-900/40 border border-zinc-800/80 px-4 py-3 cursor-pointer">
        <div>
          <div className="text-sm font-medium text-zinc-200">Monitor audio while rendering</div>
          <div className="text-xs text-zinc-400">
            Audio is always captured in the exported video even when speakers are muted
          </div>
        </div>
        <input
          type="checkbox"
          checked={monitorWhileRendering}
          disabled={isRendering}
          onChange={(e) => onToggleMonitorWhileRendering(e.target.checked)}
          className="w-4 h-4 accent-amber-500"
        />
      </label>

      {renderError && (
        <div
          role="alert"
          className="rounded-lg bg-rose-950/50 border border-rose-500/40 px-4 py-3 text-sm text-rose-200"
        >
          {renderError}
        </div>
      )}

      {/* Render Action + Live Progress */}
      <div className="flex flex-col gap-3">
        {!isRendering ? (
          <button
            type="button"
            disabled={duration <= 0}
            onClick={onStartRender}
            className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-sm transition-colors cursor-pointer disabled:opacity-50"
          >
            <Video className="w-4 h-4" />
            <span>Render &amp; Export Video</span>
          </button>
        ) : (
          <div className="flex flex-col gap-3 rounded-xl bg-zinc-900/70 border border-amber-500/40 p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="text-sm font-medium text-amber-300">{renderStatus}</div>
              <span className="font-mono text-sm font-semibold tabular-nums text-zinc-100">
                {Math.round(renderProgress)}%
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-zinc-800 overflow-hidden">
              <div
                className="h-full bg-amber-500 transition-[width] duration-150"
                style={{ width: `${Math.min(100, Math.max(0, renderProgress))}%` }}
              />
            </div>
            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="text-xs text-zinc-400">
                Keep this browser tab open until rendering reaches 100%.
              </span>
              <button
                type="button"
                onClick={onCancelRender}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-medium text-zinc-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Square className="w-3 h-3" />
                <span>Cancel</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Rendered Video Output & Instant Download */}
      {exportedUrl && !isRendering && (
        <section className="pt-5 border-t border-zinc-800/80 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-zinc-100">Export Ready</h3>
              <div className="text-xs text-zinc-400 mt-0.5">
                {safeFileName} ·{" "}
                <span className="font-mono tabular-nums">{formatBytes(exportedSizeBytes)}</span>
              </div>
            </div>
            <a
              href={exportedUrl}
              download={safeFileName}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 font-semibold text-xs transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>Download Video</span>
            </a>
          </div>

          <div className="rounded-xl overflow-hidden border border-zinc-800 bg-black">
            <video
              src={exportedUrl}
              controls
              playsInline
              className="w-full max-h-[300px] object-contain"
            />
          </div>
        </section>
      )}

      {!exportedUrl && !isRendering && (
        <div className="rounded-xl border border-zinc-800/70 bg-zinc-900/20 p-5 flex items-start gap-3">
          <Film className="w-4 h-4 text-zinc-500 mt-0.5 shrink-0" />
          <p className="text-xs text-zinc-400 leading-relaxed">
            Ready to publish directly to YouTube, YouTube Shorts, or TikTok. Click{" "}
            <strong className="text-zinc-200 font-medium">Render &amp; Export Video</strong> to
            record a clean WebM file with your current aspect ratio, Bop-Bop visuals, and full audio
            track.
          </p>
        </div>
      )}
    </div>
  );
};
