import React, { useRef } from "react";
import { Pause, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { AspectRatio } from "../types/studio";

interface CanvasMonitorProps {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  aspectRatio: AspectRatio;
  onAspectRatioChange: (ratio: AspectRatio) => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onRestart: () => void;
  currentTime: number;
  duration: number;
  onSeek: (time: number) => void;
  isMuted: boolean;
  onToggleMute: () => void;
  waveformPeaks: number[];
  trackName: string;
  bassLevel: number;
  isRendering: boolean;
  renderProgress: number;
}

function formatTimecode(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "00:00.0";
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  const whole = Math.floor(rem);
  const tenths = Math.floor((rem - whole) * 10);
  return `${String(mins).padStart(2, "0")}:${String(whole).padStart(2, "0")}.${tenths}`;
}

export const CanvasMonitor: React.FC<CanvasMonitorProps> = ({
  canvasRef,
  aspectRatio,
  onAspectRatioChange,
  isPlaying,
  onTogglePlay,
  onRestart,
  currentTime,
  duration,
  onSeek,
  isMuted,
  onToggleMute,
  waveformPeaks,
  trackName,
  bassLevel,
  isRendering,
  renderProgress,
}) => {
  const waveRef = useRef<HTMLDivElement | null>(null);
  const progress = duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 0;

  const handleWaveformClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isRendering || !waveRef.current || duration <= 0) return;
    const rect = waveRef.current.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    onSeek(ratio * duration);
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Monitor Header Bar */}
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <span className="truncate font-medium text-zinc-200">{trackName}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums whitespace-nowrap">
              {aspectRatio === "16:9" ? "1280×720" : "720×1280"}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums whitespace-nowrap">30 fps</span>
          </div>
        </div>

        {/* Aspect Ratio Segmented Control */}
        <div className="flex items-center gap-1 rounded-lg bg-zinc-900 p-1 border border-zinc-800 shrink-0">
          <button
            type="button"
            disabled={isRendering}
            onClick={() => onAspectRatioChange("16:9")}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
              aspectRatio === "16:9"
                ? "bg-zinc-800 text-amber-400"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            16:9 YouTube
          </button>
          <button
            type="button"
            disabled={isRendering}
            onClick={() => onAspectRatioChange("9:16")}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
              aspectRatio === "9:16"
                ? "bg-zinc-800 text-amber-400"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            9:16 Shorts
          </button>
        </div>
      </div>

      {/* Live Canvas Stage */}
      <div className="relative flex items-center justify-center rounded-xl bg-[#050507] border border-zinc-800/90 overflow-hidden min-h-[340px] lg:min-h-[460px] p-3">
        <canvas
          ref={canvasRef}
          width={aspectRatio === "16:9" ? 1280 : 720}
          height={aspectRatio === "16:9" ? 720 : 1280}
          className={
            aspectRatio === "16:9"
              ? "w-full h-auto max-h-[520px] aspect-video rounded-lg bg-black shadow-2xl"
              : "h-[480px] sm:h-[520px] w-auto aspect-[9/16] rounded-lg bg-black shadow-2xl"
          }
        />

        {isRendering && (
          <div className="absolute inset-x-4 bottom-4 rounded-lg bg-zinc-950/92 border border-amber-500/40 px-4 py-3 backdrop-blur-sm">
            <div className="flex items-center justify-between gap-4 text-xs mb-2">
              <span className="font-medium text-amber-300">
                Recording live canvas &amp; audio stream
              </span>
              <span className="font-mono tabular-nums text-zinc-200">
                {Math.round(renderProgress)}%
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-zinc-800 overflow-hidden">
              <div
                className="h-full bg-amber-500 transition-[width] duration-150"
                style={{ width: `${Math.min(100, Math.max(0, renderProgress))}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Studio Transport & Waveform Scrubber */}
      <div className="rounded-xl bg-[#111114] border border-zinc-800/80 p-4 flex flex-col gap-3">
        {/* Interactive Waveform */}
        <div
          ref={waveRef}
          onClick={handleWaveformClick}
          role="slider"
          aria-label="Audio timeline scrubber"
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={Math.round(currentTime)}
          tabIndex={0}
          className={`relative h-12 flex items-end gap-[2px] select-none ${
            isRendering ? "cursor-not-allowed opacity-70" : "cursor-pointer"
          }`}
        >
          {waveformPeaks.map((peak, idx) => {
            const barRatio = idx / Math.max(1, waveformPeaks.length - 1);
            const isPast = barRatio <= progress;
            return (
              <div
                key={idx}
                className="flex-1 rounded-sm transition-colors duration-100"
                style={{
                  height: `${Math.max(14, Math.round(peak * 100))}%`,
                  backgroundColor: isPast ? "#F59E0B" : "#27272A",
                }}
              />
            );
          })}
          {/* Playhead hairline */}
          <div
            className="pointer-events-none absolute top-0 bottom-0 w-[2px] bg-zinc-100"
            style={{ left: `${progress * 100}%` }}
          />
        </div>

        {/* Transport Controls Row */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-1 border-t border-zinc-800/70">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isRendering || duration <= 0}
              onClick={onTogglePlay}
              className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span>{isPlaying ? "Pause" : "Play Preview"}</span>
            </button>

            <button
              type="button"
              disabled={isRendering || duration <= 0}
              onClick={onRestart}
              aria-label="Restart from beginning"
              className="inline-flex items-center justify-center h-10 w-10 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 transition-colors cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={isMuted ? "Unmute audio" : "Mute audio"}
              className="inline-flex items-center justify-center h-10 w-10 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 transition-colors cursor-pointer"
            >
              {isMuted ? <VolumeX className="w-4 h-4 text-zinc-500" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>

          <div className="flex items-center gap-5">
            {/* Real-time Bass Pulse Readout */}
            <div className="hidden sm:flex items-center gap-2.5">
              <span className="text-xs text-zinc-400">Bass</span>
              <div className="w-24 h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                <div
                  className="h-full bg-amber-400 transition-[width] duration-75"
                  style={{ width: `${Math.min(100, Math.round(bassLevel * 100))}%` }}
                />
              </div>
            </div>

            {/* Monospace Timecode */}
            <div className="font-mono text-xs tabular-nums text-zinc-300 whitespace-nowrap">
              <span className="text-zinc-100">{formatTimecode(currentTime)}</span>
              <span className="text-zinc-500 mx-1.5">/</span>
              <span className="text-zinc-400">{formatTimecode(duration)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
