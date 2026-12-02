/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { AudioLyricsTab } from "./components/AudioLyricsTab";
import { CanvasMonitor } from "./components/CanvasMonitor";
import { ExportVideoTab } from "./components/ExportVideoTab";
import { VisualsMotionTab } from "./components/VisualsMotionTab";
import { YouTubeKitTab } from "./components/YouTubeKitTab";
import {
  DEFAULT_DEMO_LYRICS,
  INITIAL_VISUAL_CONFIG,
  PRESET_ARTWORKS,
} from "./data/presets";
import { StudioAudioEngine } from "./engine/audioEngine";
import {
  CanvasSceneState,
  createSceneState,
  renderStudioFrame,
} from "./engine/canvasRenderer";
import { extractPeaksFromBlob, generateBeatTrack } from "./engine/synthDemo";
import {
  AspectRatio,
  LyricLine,
  StudioTab,
  ThumbnailConfig,
  VisualConfig,
  YouTubeKit,
} from "./types/studio";

const NAV_TABS: { id: StudioTab; label: string }[] = [
  { id: "audio", label: "Audio & Lyrics" },
  { id: "visuals", label: "Visuals & Motion" },
  { id: "export", label: "Export Video" },
  { id: "youtube", label: "YouTube Kit" },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<StudioTab>("audio");
  const [visualConfig, setVisualConfig] = useState<VisualConfig>(INITIAL_VISUAL_CONFIG);
  const [lyrics, setLyrics] = useState<LyricLine[]>(DEFAULT_DEMO_LYRICS);

  // Audio state
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioName, setAudioName] = useState<string>("Golden Pulse Demo (108 BPM).wav");
  const [duration, setDuration] = useState<number>(18);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [waveformPeaks, setWaveformPeaks] = useState<number[]>(() =>
    Array.from({ length: 96 }, (_, i) => 0.28 + Math.abs(Math.sin(i * 0.45)) * 0.62)
  );
  const [bassLevel, setBassLevel] = useState<number>(0);

  // Loaded media assets for canvas
  const [centerpieceImg, setCenterpieceImg] = useState<HTMLImageElement | null>(null);

  // Export state
  const [isRendering, setIsRendering] = useState<boolean>(false);
  const [renderProgress, setRenderProgress] = useState<number>(0);
  const [renderStatus, setRenderStatus] = useState<string>("Preparing stream...");
  const [renderError, setRenderError] = useState<string | null>(null);
  const [exportedUrl, setExportedUrl] = useState<string | null>(null);
  const [exportedSizeBytes, setExportedSizeBytes] = useState<number>(0);
  const [exportedMime, setExportedMime] = useState<string>("video/webm;codecs=vp9,opus");
  const [monitorWhileRendering, setMonitorWhileRendering] = useState<boolean>(true);

  // YouTube Kit & Thumbnail state
  const [youtubeKit, setYoutubeKit] = useState<YouTubeKit | null>(null);
  const [thumbConfig, setThumbConfig] = useState<ThumbnailConfig>({
    layout: "split",
    headline: INITIAL_VISUAL_CONFIG.songTitle,
    subtext: INITIAL_VISUAL_CONFIG.artistName,
    cornerTag: "OFFICIAL LYRIC VIDEO",
    accentColor: INITIAL_VISUAL_CONFIG.glowColor,
  });

  // Refs for real-time 60fps canvas + audio engine + MediaRecorder
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const bgVideoRef = useRef<HTMLVideoElement | null>(null);
  const audioEngineRef = useRef<StudioAudioEngine>(new StudioAudioEngine());
  const sceneRef = useRef<CanvasSceneState>(createSceneState());
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const renderCancelledRef = useRef<boolean>(false);
  const activeAudioObjUrlRef = useRef<string | null>(null);
  const activeBgVideoObjUrlRef = useRef<string | null>(null);
  const activeExportObjUrlRef = useRef<string | null>(null);
  const activeCustomImgObjUrlRef = useRef<string | null>(null);

  // Live refs mirrored for zero-overhead RAF rendering
  const configRef = useRef<VisualConfig>(visualConfig);
  const lyricsRef = useRef<LyricLine[]>(lyrics);
  const isPlayingRef = useRef<boolean>(isPlaying);
  const isRenderingRef = useRef<boolean>(isRendering);
  const durationRef = useRef<number>(duration);
  const centerpieceImgRef = useRef<HTMLImageElement | null>(centerpieceImg);

  useEffect(() => {
    configRef.current = visualConfig;
  }, [visualConfig]);
  useEffect(() => {
    lyricsRef.current = lyrics;
  }, [lyrics]);
  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);
  useEffect(() => {
    isRenderingRef.current = isRendering;
  }, [isRendering]);
  useEffect(() => {
    durationRef.current = duration;
  }, [duration]);
  useEffect(() => {
    centerpieceImgRef.current = centerpieceImg;
  }, [centerpieceImg]);

  // Helper to replace audio source cleanly
  const setLoadedAudio = useCallback(
    (blob: Blob, url: string, name: string, dur: number, peaks: number[]) => {
      if (activeAudioObjUrlRef.current && activeAudioObjUrlRef.current.startsWith("blob:")) {
        URL.revokeObjectURL(activeAudioObjUrlRef.current);
      }
      activeAudioObjUrlRef.current = url;
      setAudioBlob(blob);
      setAudioUrl(url);
      setAudioName(name);
      setDuration(dur);
      setWaveformPeaks(peaks);
      setCurrentTime(0);
      setIsPlaying(false);
    },
    []
  );

  // Initialize built-in Golden Pulse demo track on mount so user can press Play immediately
  useEffect(() => {
    let cancelled = false;
    generateBeatTrack("golden-pulse")
      .then((res) => {
        if (cancelled) {
          URL.revokeObjectURL(res.url);
          return;
        }
        setLoadedAudio(
          res.blob,
          res.url,
          "Golden Pulse Demo (108 BPM).wav",
          res.duration,
          res.peaks
        );
      })
      .catch(() => {
        // OfflineAudioContext fallback ignored silently if blocked
      });
    return () => {
      cancelled = true;
    };
  }, [setLoadedAudio]);

  // Load centerpiece HTMLImageElement whenever URL changes
  useEffect(() => {
    if (!visualConfig.centerpieceImageUrl) {
      setCenterpieceImg(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => setCenterpieceImg(img);
    img.onerror = () => {
      // Fallback to first preset artwork if external/custom fails
      if (visualConfig.centerpieceImageUrl !== PRESET_ARTWORKS[0].url) {
        const fallback = new Image();
        fallback.crossOrigin = "anonymous";
        fallback.onload = () => setCenterpieceImg(fallback);
        fallback.src = PRESET_ARTWORKS[0].url;
      }
    };
    img.src = visualConfig.centerpieceImageUrl;
  }, [visualConfig.centerpieceImageUrl]);

  // Cleanup blob URLs on unmount
  useEffect(() => {
    return () => {
      if (activeAudioObjUrlRef.current?.startsWith("blob:")) {
        URL.revokeObjectURL(activeAudioObjUrlRef.current);
      }
      if (activeBgVideoObjUrlRef.current?.startsWith("blob:")) {
        URL.revokeObjectURL(activeBgVideoObjUrlRef.current);
      }
      if (activeExportObjUrlRef.current?.startsWith("blob:")) {
        URL.revokeObjectURL(activeExportObjUrlRef.current);
      }
      if (activeCustomImgObjUrlRef.current?.startsWith("blob:")) {
        URL.revokeObjectURL(activeCustomImgObjUrlRef.current);
      }
    };
  }, []);

  // Main real-time 60fps Canvas rendering loop
  useEffect(() => {
    let rafId = 0;
    let lastUiSync = 0;

    const tick = (now: number) => {
      const canvas = canvasRef.current;
      const audioEl = audioRef.current;

      if (canvas) {
        const cfg = configRef.current;
        const targetW = cfg.aspectRatio === "16:9" ? 1280 : 720;
        const targetH = cfg.aspectRatio === "16:9" ? 720 : 1280;
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }

        const ctx = canvas.getContext("2d");
        if (ctx) {
          const playing = isPlayingRef.current || isRenderingRef.current;
          const metrics = audioEngineRef.current.sample(playing);
          const curTime = audioEl ? audioEl.currentTime : 0;
          const dur = audioEl && Number.isFinite(audioEl.duration) && audioEl.duration > 0
            ? audioEl.duration
            : durationRef.current;

          renderStudioFrame({
            ctx,
            width: targetW,
            height: targetH,
            currentTime: curTime,
            duration: dur,
            isPlaying: playing,
            config: cfg,
            lyrics: lyricsRef.current,
            metrics,
            scene: sceneRef.current,
            centerpieceImg: centerpieceImgRef.current,
            bgVideoEl: bgVideoRef.current,
          });

          // Throttle React UI telemetry updates (~18fps) to keep Canvas buttery smooth
          if (now - lastUiSync > 55) {
            lastUiSync = now;
            setBassLevel(metrics.bass);
            if (audioEl) {
              setCurrentTime(curTime);
              if (isRenderingRef.current && dur > 0) {
                setRenderProgress(Math.min(99, (curTime / dur) * 100));
              }
            }
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Audio playback controls
  const ensureAudioReady = useCallback(async () => {
    const audioEl = audioRef.current;
    if (!audioEl) return;
    audioEngineRef.current.ensureConnected(audioEl);
    await audioEngineRef.current.resume();
    audioEngineRef.current.setMonitorMuted(isMuted);
  }, [isMuted]);

  const handleTogglePlay = async () => {
    const audioEl = audioRef.current;
    if (!audioEl || !audioUrl || isRendering) return;
    await ensureAudioReady();

    if (audioEl.paused) {
      if (audioEl.currentTime >= (audioEl.duration || duration) - 0.05) {
        audioEl.currentTime = 0;
      }
      await audioEl.play();
      if (bgVideoRef.current && visualConfig.bgVideoEnabled && visualConfig.bgVideoUrl) {
        bgVideoRef.current.play().catch(() => {});
      }
      setIsPlaying(true);
    } else {
      audioEl.pause();
      if (bgVideoRef.current) {
        bgVideoRef.current.pause();
      }
      setIsPlaying(false);
    }
  };

  const handleRestart = async () => {
    const audioEl = audioRef.current;
    if (!audioEl || !audioUrl || isRendering) return;
    await ensureAudioReady();
    audioEl.currentTime = 0;
    setCurrentTime(0);
    if (bgVideoRef.current && visualConfig.bgVideoEnabled && visualConfig.bgVideoUrl) {
      bgVideoRef.current.currentTime = 0;
      bgVideoRef.current.play().catch(() => {});
    }
    await audioEl.play();
    setIsPlaying(true);
  };

  const handleSeek = (time: number) => {
    const audioEl = audioRef.current;
    if (!audioEl || isRendering) return;
    audioEl.currentTime = Math.max(0, Math.min(duration, time));
    setCurrentTime(audioEl.currentTime);
  };

  const handleSeekAndPlay = async (time: number) => {
    const audioEl = audioRef.current;
    if (!audioEl || !audioUrl || isRendering) return;
    await ensureAudioReady();
    audioEl.currentTime = Math.max(0, Math.min(duration, time));
    setCurrentTime(audioEl.currentTime);
    await audioEl.play();
    if (bgVideoRef.current && visualConfig.bgVideoEnabled && visualConfig.bgVideoUrl) {
      bgVideoRef.current.play().catch(() => {});
    }
    setIsPlaying(true);
  };

  const handleToggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    audioEngineRef.current.setMonitorMuted(next);
  };

  // Upload custom audio file
  const handleUploadAudio = async (file: File) => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
    const url = URL.createObjectURL(file);
    let peaks: number[] = Array.from({ length: 96 }, (_, i) => 0.25 + Math.abs(Math.sin(i * 0.37)) * 0.65);
    let dur = 30;
    try {
      const analyzed = await extractPeaksFromBlob(file, 96);
      peaks = analyzed.peaks;
      dur = analyzed.duration;
    } catch {
      // Fallback: let HTMLAudioElement read metadata duration
    }
    setLoadedAudio(file, url, file.name, dur, peaks);
    const cleanedTitle = file.name.replace(/\.[^/.]+$/, "").replace(/[_-]+/g, " ");
    setVisualConfig((prev) => ({ ...prev, songTitle: cleanedTitle }));
    setThumbConfig((prev) => ({ ...prev, headline: cleanedTitle }));
  };

  // Generate built-in synth beat
  const handleLoadBeatPreset = async (presetId: string) => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
    const res = await generateBeatTrack(presetId);
    const labelMap: Record<string, string> = {
      "golden-pulse": "Golden Pulse (108 BPM).wav",
      "midnight-lofi": "Midnight Lo-Fi (84 BPM).wav",
      "obsidian-trap": "Obsidian Trap (128 BPM).wav",
      "velvet-ambient": "Velvet Ambient (92 BPM).wav",
    };
    setLoadedAudio(res.blob, res.url, labelMap[presetId] || "Studio Beat.wav", res.duration, res.peaks);
  };

  // Load Gemini TTS WAV data URL into track & auto-fit lyrics to exact WAV length
  const handleLoadTtsAudio = async (
    dataUrl: string,
    title: string,
    existingLines?: LyricLine[]
  ) => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
    const fetchRes = await fetch(dataUrl);
    const blob = await fetchRes.blob();
    const url = URL.createObjectURL(blob);
    const { peaks, duration: wavDuration } = await extractPeaksFromBlob(blob, 96);
    setLoadedAudio(blob, url, title, wavDuration, peaks);

    if (existingLines && existingLines.length > 0 && wavDuration > 0.5) {
      const step = (wavDuration - 0.3) / existingLines.length;
      const synced = existingLines.map((line, i) => ({
        ...line,
        start: Number((0.15 + i * step).toFixed(2)),
        end: Number((0.15 + (i + 1) * step - 0.05).toFixed(2)),
      }));
      setLyrics(synced);
    }
  };

  // Visual handlers
  const handleVisualChange = (patch: Partial<VisualConfig>) => {
    setVisualConfig((prev) => {
      const next = { ...prev, ...patch };
      if (patch.glowColor) {
        setThumbConfig((t) => ({ ...t, accentColor: patch.glowColor! }));
      }
      if (patch.songTitle !== undefined && thumbConfig.headline === prev.songTitle) {
        setThumbConfig((t) => ({ ...t, headline: patch.songTitle! }));
      }
      if (patch.artistName !== undefined && thumbConfig.subtext === prev.artistName) {
        setThumbConfig((t) => ({ ...t, subtext: patch.artistName! }));
      }
      return next;
    });
  };

  const handleUploadCenterpiece = (file: File) => {
    if (activeCustomImgObjUrlRef.current?.startsWith("blob:")) {
      URL.revokeObjectURL(activeCustomImgObjUrlRef.current);
    }
    const url = URL.createObjectURL(file);
    activeCustomImgObjUrlRef.current = url;
    setVisualConfig((prev) => ({
      ...prev,
      centerpieceMode: "image",
      centerpieceImageUrl: url,
      centerpieceLabel: file.name,
    }));
  };

  const handleUploadBgVideo = (file: File) => {
    if (activeBgVideoObjUrlRef.current?.startsWith("blob:")) {
      URL.revokeObjectURL(activeBgVideoObjUrlRef.current);
    }
    const url = URL.createObjectURL(file);
    activeBgVideoObjUrlRef.current = url;
    setVisualConfig((prev) => ({
      ...prev,
      bgVideoUrl: url,
      bgVideoEnabled: true,
    }));
  };

  const handleClearBgVideo = () => {
    if (activeBgVideoObjUrlRef.current?.startsWith("blob:")) {
      URL.revokeObjectURL(activeBgVideoObjUrlRef.current);
      activeBgVideoObjUrlRef.current = null;
    }
    setVisualConfig((prev) => ({
      ...prev,
      bgVideoUrl: null,
      bgVideoEnabled: false,
    }));
  };

  // 100% Real Client-Side MediaRecorder Video Export (Canvas 30fps + Web Audio Stream)
  const handleStartRender = async () => {
    const canvas = canvasRef.current;
    const audioEl = audioRef.current;
    if (!canvas || !audioEl || !audioUrl) {
      setRenderError("Load an audio track before exporting video.");
      return;
    }
    if (typeof MediaRecorder === "undefined" || !canvas.captureStream) {
      setRenderError("Your browser does not support MediaRecorder canvas capture. Please try Chrome or Edge.");
      return;
    }

    setRenderError(null);
    renderCancelledRef.current = false;

    try {
      audioEngineRef.current.ensureConnected(audioEl);
      await audioEngineRef.current.resume();
      audioEngineRef.current.setMonitorMuted(!monitorWhileRendering);

      const canvasStream = canvas.captureStream(30);
      const audioStream = audioEngineRef.current.getCaptureAudioStream();
      const combinedTracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];
      if (audioStream) {
        combinedTracks.push(...audioStream.getAudioTracks());
      }
      const combinedStream = new MediaStream(combinedTracks);

      const candidates = [
        "video/webm;codecs=vp9,opus",
        "video/webm;codecs=vp8,opus",
        "video/webm",
      ];
      const supportedMime =
        candidates.find((mime) => MediaRecorder.isTypeSupported(mime)) || "video/webm";
      setExportedMime(supportedMime);

      const recorder = new MediaRecorder(combinedStream, {
        mimeType: supportedMime,
        videoBitsPerSecond: 5_500_000,
        audioBitsPerSecond: 192_000,
      });

      const chunks: Blob[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunks.push(ev.data);
        }
      };

      recorder.onstop = () => {
        audioEngineRef.current.setMonitorMuted(isMuted);
        canvasStream.getTracks().forEach((t) => t.stop());
        setIsRendering(false);
        setIsPlaying(false);
        if (bgVideoRef.current) {
          bgVideoRef.current.pause();
        }

        if (renderCancelledRef.current) {
          setRenderProgress(0);
          setRenderStatus("Render cancelled");
          return;
        }

        const outBlob = new Blob(chunks, { type: supportedMime });
        if (activeExportObjUrlRef.current?.startsWith("blob:")) {
          URL.revokeObjectURL(activeExportObjUrlRef.current);
        }
        const outUrl = URL.createObjectURL(outBlob);
        activeExportObjUrlRef.current = outUrl;
        setExportedUrl(outUrl);
        setExportedSizeBytes(outBlob.size);
        setRenderProgress(100);
        setRenderStatus("Export complete");
      };

      recorder.onerror = () => {
        setRenderError("MediaRecorder encountered an encoding error during export.");
        setIsRendering(false);
        setIsPlaying(false);
      };

      mediaRecorderRef.current = recorder;

      // Reset playback cleanly to 0:00
      audioEl.pause();
      audioEl.currentTime = 0;
      setCurrentTime(0);
      setRenderProgress(0);
      setRenderStatus("Rendering live canvas & audio...");
      setIsRendering(true);
      setIsPlaying(true);

      if (bgVideoRef.current && visualConfig.bgVideoEnabled && visualConfig.bgVideoUrl) {
        bgVideoRef.current.currentTime = 0;
        bgVideoRef.current.play().catch(() => {});
      }

      recorder.start(250);
      await audioEl.play();

      // Cleanly finish when audio reaches natural end
      const onFinish = () => {
        audioEl.removeEventListener("ended", onFinish);
        if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
          setRenderStatus("Finalizing WebM video...");
          setRenderProgress(100);
          // Slight 180ms tail so final audio frame flushes cleanly
          setTimeout(() => {
            if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
              mediaRecorderRef.current.stop();
            }
          }, 180);
        }
      };
      audioEl.addEventListener("ended", onFinish);
    } catch (err) {
      setIsRendering(false);
      setIsPlaying(false);
      audioEngineRef.current.setMonitorMuted(isMuted);
      setRenderError(
        err instanceof Error ? err.message : "Could not start real-time video export."
      );
    }
  };

  const handleCancelRender = () => {
    renderCancelledRef.current = true;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
      mediaRecorderRef.current.stop();
    }
  };

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100 flex flex-col">
      {/* Hidden Real Media Elements for Web Audio + Canvas Video Loop */}
      <audio
        ref={audioRef}
        src={audioUrl ?? undefined}
        crossOrigin="anonymous"
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setDuration(d);
        }}
        onEnded={() => {
          if (!isRenderingRef.current) {
            setIsPlaying(false);
            if (bgVideoRef.current) bgVideoRef.current.pause();
          }
        }}
        className="hidden"
      />
      {visualConfig.bgVideoUrl && (
        <video
          ref={bgVideoRef}
          src={visualConfig.bgVideoUrl}
          muted
          loop
          playsInline
          crossOrigin="anonymous"
          className="hidden"
        />
      )}

      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#09090B]/95 backdrop-blur-md border-b border-zinc-800/80">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab("audio")}
            className="text-lg font-bold tracking-tight text-zinc-100 whitespace-nowrap shrink-0 cursor-pointer"
          >
            BeatPulse Studio
          </button>

          {/* Zone 2: 4 Clean Single-Line Navigation Links */}
          <nav
            aria-label="Studio sections"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {NAV_TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative py-5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? "text-zinc-100" : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {tab.label}
                  {active && (
                    <span className="absolute inset-x-0 bottom-0 h-[2px] bg-amber-500" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab("export")}
              className="h-9 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Export Video
            </button>
          </div>
        </div>

        {/* Mobile Tab Strip */}
        <div className="md:hidden border-t border-zinc-800/80 px-4 overflow-x-auto">
          <div className="flex items-center gap-5">
            {NAV_TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative py-3 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? "text-amber-400" : "text-zinc-400"
                  }`}
                >
                  {tab.label}
                  {active && (
                    <span className="absolute inset-x-0 bottom-0 h-[2px] bg-amber-500" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Main Split-Viewport Studio Workspace */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Stage: Sticky Live Beat-Reactive Canvas Monitor + Waveform Transport */}
          <div className="lg:col-span-7 xl:col-span-7 lg:sticky lg:top-24">
            <CanvasMonitor
              canvasRef={canvasRef}
              aspectRatio={visualConfig.aspectRatio}
              onAspectRatioChange={(ratio: AspectRatio) =>
                handleVisualChange({ aspectRatio: ratio })
              }
              isPlaying={isPlaying}
              onTogglePlay={handleTogglePlay}
              onRestart={handleRestart}
              currentTime={currentTime}
              duration={duration}
              onSeek={handleSeek}
              isMuted={isMuted}
              onToggleMute={handleToggleMute}
              waveformPeaks={waveformPeaks}
              trackName={audioName}
              bassLevel={bassLevel}
              isRendering={isRendering}
              renderProgress={renderProgress}
            />
          </div>

          {/* Right Inspector: Active Studio Workspace Tab */}
          <div className="lg:col-span-5 xl:col-span-5 rounded-xl bg-[#111114] border border-zinc-800/80 p-5 sm:p-6">
            {activeTab === "audio" && (
              <AudioLyricsTab
                audioName={audioName}
                audioDuration={duration}
                audioBlob={audioBlob}
                onUploadAudio={handleUploadAudio}
                onLoadBeatPreset={handleLoadBeatPreset}
                onLoadTtsAudio={handleLoadTtsAudio}
                lyrics={lyrics}
                onLyricsChange={setLyrics}
                onSeekAndPlay={handleSeekAndPlay}
                onApplySongMeta={(meta) =>
                  handleVisualChange({
                    ...(meta.title ? { songTitle: meta.title } : {}),
                    ...(meta.artist ? { artistName: meta.artist } : {}),
                    ...(meta.mood ? { mood: meta.mood } : {}),
                  })
                }
                isRendering={isRendering}
              />
            )}

            {activeTab === "visuals" && (
              <VisualsMotionTab
                config={visualConfig}
                onChange={handleVisualChange}
                onUploadCenterpiece={handleUploadCenterpiece}
                onUploadBgVideo={handleUploadBgVideo}
                onClearBgVideo={handleClearBgVideo}
              />
            )}

            {activeTab === "export" && (
              <ExportVideoTab
                aspectRatio={visualConfig.aspectRatio}
                duration={duration}
                songTitle={visualConfig.songTitle}
                isRendering={isRendering}
                renderProgress={renderProgress}
                renderStatus={renderStatus}
                renderError={renderError}
                exportedUrl={exportedUrl}
                exportedSizeBytes={exportedSizeBytes}
                exportedMime={exportedMime}
                monitorWhileRendering={monitorWhileRendering}
                onToggleMonitorWhileRendering={setMonitorWhileRendering}
                onStartRender={handleStartRender}
                onCancelRender={handleCancelRender}
              />
            )}

            {activeTab === "youtube" && (
              <YouTubeKitTab
                visualConfig={visualConfig}
                lyrics={lyrics}
                duration={duration}
                centerpieceImg={centerpieceImg}
                kit={youtubeKit}
                onKitGenerated={setYoutubeKit}
                thumbConfig={thumbConfig}
                onThumbConfigChange={(patch) =>
                  setThumbConfig((prev) => ({ ...prev, ...patch }))
                }
              />
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
