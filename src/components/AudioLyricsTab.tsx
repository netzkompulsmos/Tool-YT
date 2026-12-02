import React, { useRef, useState } from "react";
import {
  AudioWaveform,
  Loader2,
  Mic,
  Music,
  Play,
  Plus,
  Trash2,
  Upload,
  Wand2,
} from "lucide-react";
import { BEAT_PRESETS, TTS_VOICES } from "../data/presets";
import { LyricLine } from "../types/studio";

interface AudioLyricsTabProps {
  audioName: string;
  audioDuration: number;
  audioBlob: Blob | null;
  onUploadAudio: (file: File) => Promise<void>;
  onLoadBeatPreset: (presetId: string) => Promise<void>;
  onLoadTtsAudio: (
    dataUrl: string,
    title: string,
    lines?: LyricLine[]
  ) => Promise<void>;
  lyrics: LyricLine[];
  onLyricsChange: (lines: LyricLine[]) => void;
  onSeekAndPlay: (time: number) => void;
  onApplySongMeta: (meta: { title?: string; artist?: string; mood?: string }) => void;
  isRendering: boolean;
}

type SourceSubTab = "upload" | "synth" | "writer";

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || "");
      const idx = result.indexOf(",");
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(new Error("Failed to read audio file."));
    reader.readAsDataURL(blob);
  });
}

export const AudioLyricsTab: React.FC<AudioLyricsTabProps> = ({
  audioName,
  audioDuration,
  audioBlob,
  onUploadAudio,
  onLoadBeatPreset,
  onLoadTtsAudio,
  lyrics,
  onLyricsChange,
  onSeekAndPlay,
  onApplySongMeta,
  isRendering,
}) => {
  const [sourceTab, setSourceTab] = useState<SourceSubTab>("upload");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Beat synth state
  const [loadingBeatId, setLoadingBeatId] = useState<string | null>(null);

  // AI Transcribe state
  const [transcribeLang, setTranscribeLang] = useState("Auto-detect");
  const [isTranscribing, setIsTranscribing] = useState(false);

  // AI Songwriter & TTS state
  const [topic, setTopic] = useState("");
  const [mood, setMood] = useState("Dark aesthetic, atmospheric, emotional");
  const [language, setLanguage] = useState("English");
  const [writerMode, setWriterMode] = useState<"lyrics" | "voiceover">("lyrics");
  const [isWriting, setIsWriting] = useState(false);

  const [ttsScript, setTtsScript] = useState(
    lyrics.map((l) => l.text).join(". ")
  );
  const [ttsVoice, setTtsVoice] = useState("Kore");
  const [ttsStyle, setTtsStyle] = useState("Warm, cinematic, rhythmic studio delivery");
  const [useVoiceDesign, setUseVoiceDesign] = useState(false);
  const [isGeneratingTts, setIsGeneratingTts] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await onUploadAudio(file);
      setStatusMsg(`Loaded "${file.name}" into the timeline.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not load audio file.");
    } finally {
      e.target.value = "";
    }
  };

  const handleGenerateBeat = async (presetId: string) => {
    setErrorMsg(null);
    setStatusMsg(null);
    setLoadingBeatId(presetId);
    try {
      await onLoadBeatPreset(presetId);
      setStatusMsg("Synthesized new beat track and synced waveform.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Beat synthesis failed.");
    } finally {
      setLoadingBeatId(null);
    }
  };

  const handleAutoTranscribe = async () => {
    if (!audioBlob) {
      setErrorMsg("Load or upload an audio track first before transcribing.");
      return;
    }
    if (audioBlob.size > 22 * 1024 * 1024) {
      setErrorMsg("Audio file exceeds the 22 MB inline transcription limit. Please use a compressed MP3 or shorter clip.");
      return;
    }

    setErrorMsg(null);
    setStatusMsg(null);
    setIsTranscribing(true);

    try {
      const audioBase64 = await blobToBase64(audioBlob);
      const res = await fetch("/api/ai/transcribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audioBase64,
          mimeType: audioBlob.type || "audio/mpeg",
          durationSeconds: audioDuration || 20,
          languageHint: transcribeLang === "Auto-detect" ? "" : transcribeLang,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Transcription failed.");
      }

      const rawLines = Array.isArray(data.lines) ? data.lines : [];
      if (rawLines.length === 0) {
        throw new Error("No lyrics or cues could be extracted from this audio.");
      }

      const mapped: LyricLine[] = rawLines.map(
        (item: { start: number; end: number; text: string }, i: number) => ({
          id: `tr-${Date.now()}-${i}`,
          start: Number(Number(item.start).toFixed(2)),
          end: Number(Number(item.end).toFixed(2)),
          text: String(item.text || "").trim(),
        })
      );

      onLyricsChange(mapped);
      setTtsScript(mapped.map((l) => l.text).join("\n"));
      setStatusMsg(
        data.isInstrumental
          ? `Instrumental track detected — created ${mapped.length} atmospheric visual cues.`
          : `Synced ${mapped.length} time-coded lines (${data.detectedLanguage || "detected audio"}).`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to transcribe audio.");
    } finally {
      setIsTranscribing(false);
    }
  };

  const handleGenerateLyrics = async () => {
    if (!topic.trim()) {
      setErrorMsg("Enter a song theme, story, or topic first.");
      return;
    }
    setErrorMsg(null);
    setStatusMsg(null);
    setIsWriting(true);
    try {
      const res = await fetch("/api/ai/songwriter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic,
          mood,
          language,
          mode: writerMode,
          durationSeconds: Math.max(16, Math.round(audioDuration || 22)),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not generate lyrics.");

      const mapped: LyricLine[] = (data.lines ?? []).map(
        (item: { start: number; end: number; text: string }, i: number) => ({
          id: `gen-${Date.now()}-${i}`,
          start: Number(Number(item.start).toFixed(2)),
          end: Number(Number(item.end).toFixed(2)),
          text: String(item.text || "").trim(),
        })
      );

      if (mapped.length > 0) {
        onLyricsChange(mapped);
      }
      if (data.fullScript) {
        setTtsScript(data.fullScript);
      } else if (mapped.length > 0) {
        setTtsScript(mapped.map((l) => l.text).join(". "));
      }

      onApplySongMeta({
        title: data.title,
        artist: data.artist,
        mood: data.mood,
      });
      setStatusMsg(`Generated "${data.title}" with ${mapped.length} timed lines.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Songwriter request failed.");
    } finally {
      setIsWriting(false);
    }
  };

  const handleGenerateTts = async () => {
    const scriptText = ttsScript.trim() || lyrics.map((l) => l.text).join(". ");
    if (!scriptText) {
      setErrorMsg("Enter a script or generate lyrics first to synthesize speech.");
      return;
    }
    setErrorMsg(null);
    setStatusMsg(null);
    setIsGeneratingTts(true);
    try {
      const res = await fetch("/api/ai/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: scriptText,
          voiceName: ttsVoice,
          style: ttsStyle,
          useVoiceDesign,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "TTS generation failed.");

      await onLoadTtsAudio(
        data.audioDataUrl,
        `Gemini TTS (${ttsVoice}).wav`,
        lyrics.length > 0 ? lyrics : undefined
      );
      setStatusMsg(`Generated WAV narration with ${ttsVoice} voice and synced timeline.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not generate TTS audio.");
    } finally {
      setIsGeneratingTts(false);
    }
  };

  const handleUpdateLine = (id: string, patch: Partial<LyricLine>) => {
    onLyricsChange(lyrics.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  };

  const handleDeleteLine = (id: string) => {
    onLyricsChange(lyrics.filter((l) => l.id !== id));
  };

  const handleAddLine = () => {
    const last = lyrics[lyrics.length - 1];
    const nextStart = last ? Number((last.end + 0.1).toFixed(2)) : 0.5;
    const nextEnd = Number(
      Math.min(Math.max(audioDuration, nextStart + 2.5), nextStart + 2.8).toFixed(2)
    );
    onLyricsChange([
      ...lyrics,
      {
        id: `custom-${Date.now()}`,
        start: nextStart,
        end: nextEnd,
        text: "New lyric line",
      },
    ]);
  };

  const handleAutoDistribute = () => {
    if (lyrics.length === 0 || audioDuration <= 0) return;
    const padStart = Math.min(0.4, audioDuration * 0.03);
    const usable = Math.max(1, audioDuration - padStart - 0.3);
    const step = usable / lyrics.length;
    const spaced = lyrics.map((line, i) => ({
      ...line,
      start: Number((padStart + i * step).toFixed(2)),
      end: Number((padStart + (i + 1) * step - 0.08).toFixed(2)),
    }));
    onLyricsChange(spaced);
    setStatusMsg("Evenly spaced all lyric timestamps across the audio duration.");
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Feedback Banners */}
      {errorMsg && (
        <div
          role="alert"
          className="rounded-lg bg-rose-950/50 border border-rose-500/40 px-4 py-3 text-sm text-rose-200"
        >
          {errorMsg}
        </div>
      )}
      {statusMsg && (
        <div className="rounded-lg bg-emerald-950/40 border border-emerald-500/30 px-4 py-3 text-sm text-emerald-200">
          {statusMsg}
        </div>
      )}

      {/* Audio Source Switcher */}
      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-zinc-100">Audio Source</h2>
          <div className="flex items-center gap-1 rounded-lg bg-zinc-900 p-1 border border-zinc-800">
            <button
              type="button"
              onClick={() => setSourceTab("upload")}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                sourceTab === "upload"
                  ? "bg-zinc-800 text-amber-400"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              Upload Audio
            </button>
            <button
              type="button"
              onClick={() => setSourceTab("synth")}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                sourceTab === "synth"
                  ? "bg-zinc-800 text-amber-400"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              Beat Synth
            </button>
            <button
              type="button"
              onClick={() => setSourceTab("writer")}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                sourceTab === "writer"
                  ? "bg-zinc-800 text-amber-400"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              AI Writer &amp; TTS
            </button>
          </div>
        </div>

        {/* Subtab 1: Upload Audio + Auto-Transcribe */}
        {sourceTab === "upload" && (
          <div className="flex flex-col gap-4">
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/mpeg,audio/wav,audio/mp4,audio/x-m4a,audio/ogg,audio/webm,.mp3,.wav,.m4a"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              disabled={isRendering}
              onClick={() => fileInputRef.current?.click()}
              className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-700 hover:border-amber-500/70 bg-zinc-900/40 hover:bg-zinc-900/70 px-6 py-7 text-center transition-colors cursor-pointer disabled:opacity-50"
            >
              <Upload className="w-5 h-5 text-amber-400" />
              <div className="text-sm font-medium text-zinc-100">
                Upload song or vocal track (MP3, WAV, M4A)
              </div>
              <div className="text-xs text-zinc-400">
                Current track: {audioName} ·{" "}
                <span className="font-mono tabular-nums">{audioDuration.toFixed(1)}s</span>
              </div>
            </button>

            {/* AI Auto-Transcribe & Sync Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-zinc-800/80">
              <div className="flex items-center gap-2.5">
                <label
                  htmlFor="transcribe-lang"
                  className="text-xs font-medium text-zinc-400 whitespace-nowrap"
                >
                  Language
                </label>
                <select
                  id="transcribe-lang"
                  value={transcribeLang}
                  onChange={(e) => setTranscribeLang(e.target.value)}
                  className="h-9 rounded-lg bg-zinc-900 border border-zinc-800 px-3 text-xs text-zinc-200 focus:outline-none focus:border-amber-500"
                >
                  <option value="Auto-detect">Auto-detect</option>
                  <option value="English">English</option>
                  <option value="Khmer">Khmer (ភាសាខ្មែរ)</option>
                  <option value="French">French</option>
                  <option value="Japanese">Japanese</option>
                  <option value="Korean">Korean</option>
                  <option value="Spanish">Spanish</option>
                </select>
              </div>

              <button
                type="button"
                disabled={isTranscribing || isRendering || !audioBlob}
                onClick={handleAutoTranscribe}
                className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 font-semibold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                {isTranscribing ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <AudioWaveform className="w-4 h-4" />
                )}
                <span>
                  {isTranscribing ? "Listening & Syncing..." : "Auto-Transcribe & Sync Lyrics"}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* Subtab 2: Built-in Web Audio Beat Synth */}
        {sourceTab === "synth" && (
          <div className="flex flex-col gap-3">
            <p className="text-xs text-zinc-400 leading-relaxed">
              Generate an instant bass-reactive WAV backing beat directly in the browser to preview
              and export Bop-Bop animations immediately.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {BEAT_PRESETS.map((preset) => {
                const isBusy = loadingBeatId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={isBusy || isRendering}
                    onClick={() => handleGenerateBeat(preset.id)}
                    className="flex flex-col items-start gap-1.5 rounded-lg bg-zinc-900/60 hover:bg-zinc-900 border border-zinc-800 hover:border-amber-500/50 p-3.5 text-left transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <div className="w-full flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-zinc-100">{preset.name}</span>
                      <span className="font-mono text-xs tabular-nums text-amber-400">
                        {isBusy ? "Rendering..." : `${preset.bpm} BPM · ${preset.duration}s`}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400">{preset.description}</p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Subtab 3: AI Songwriter + Gemini TTS */}
        {sourceTab === "writer" && (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                  Topic, Story, or Theme
                </label>
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g., Walking alone in Phnom Penh rain under neon lights"
                  className="w-full h-10 rounded-lg bg-zinc-900 border border-zinc-800 px-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                  Language
                </label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full h-10 rounded-lg bg-zinc-900 border border-zinc-800 px-3 text-sm text-zinc-100 focus:outline-none focus:border-amber-500"
                >
                  <option value="English">English</option>
                  <option value="Khmer">Khmer (ភាសាខ្មែរ)</option>
                  <option value="French">French</option>
                  <option value="Japanese">Japanese</option>
                  <option value="Korean">Korean</option>
                  <option value="Spanish">Spanish</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                  Format
                </label>
                <div className="grid grid-cols-2 gap-1 rounded-lg bg-zinc-900 p-1 border border-zinc-800 h-10">
                  <button
                    type="button"
                    onClick={() => setWriterMode("lyrics")}
                    className={`text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      writerMode === "lyrics"
                        ? "bg-zinc-800 text-amber-400"
                        : "text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    Song Lyrics
                  </button>
                  <button
                    type="button"
                    onClick={() => setWriterMode("voiceover")}
                    className={`text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      writerMode === "voiceover"
                        ? "bg-zinc-800 text-amber-400"
                        : "text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    Voiceover
                  </button>
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                  Mood &amp; Style
                </label>
                <input
                  type="text"
                  value={mood}
                  onChange={(e) => setMood(e.target.value)}
                  placeholder="Dark lo-fi, romantic, bass-heavy"
                  className="w-full h-10 rounded-lg bg-zinc-900 border border-zinc-800 px-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={isWriting}
              onClick={handleGenerateLyrics}
              className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 font-semibold text-xs transition-colors cursor-pointer disabled:opacity-50"
            >
              {isWriting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Wand2 className="w-4 h-4" />
              )}
              <span>{isWriting ? "Writing Lyrics..." : "Generate Lyrics & Timing"}</span>
            </button>

            {/* Gemini TTS Voice Synthesizer */}
            <div className="pt-4 border-t border-zinc-800/80 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-zinc-100">
                  Text-to-Speech Vocal / Narration
                </h3>
                <label className="inline-flex items-center gap-2 text-xs text-zinc-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useVoiceDesign}
                    onChange={(e) => setUseVoiceDesign(e.target.checked)}
                    className="accent-amber-500 rounded"
                  />
                  <span>Expressive Voice Design</span>
                </label>
              </div>

              <textarea
                rows={3}
                value={ttsScript}
                onChange={(e) => setTtsScript(e.target.value)}
                placeholder="Paste or edit the lines to synthesize into spoken vocals..."
                className="w-full rounded-lg bg-zinc-900 border border-zinc-800 p-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-500 resize-none"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                    Voice Talent
                  </label>
                  <select
                    value={ttsVoice}
                    onChange={(e) => setTtsVoice(e.target.value)}
                    className="w-full h-10 rounded-lg bg-zinc-900 border border-zinc-800 px-3 text-sm text-zinc-100 focus:outline-none focus:border-amber-500"
                  >
                    {TTS_VOICES.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.label} — {v.desc}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                    Delivery Style
                  </label>
                  <input
                    type="text"
                    value={ttsStyle}
                    onChange={(e) => setTtsStyle(e.target.value)}
                    placeholder="Deep cinematic, gentle whisper..."
                    className="w-full h-10 rounded-lg bg-zinc-900 border border-zinc-800 px-3 text-sm text-zinc-100 focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <button
                type="button"
                disabled={isGeneratingTts || isRendering}
                onClick={handleGenerateTts}
                className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-xs transition-colors cursor-pointer disabled:opacity-50"
              >
                {isGeneratingTts ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Mic className="w-4 h-4" />
                )}
                <span>
                  {isGeneratingTts ? "Synthesizing Voice WAV..." : "Generate Voice & Load to Track"}
                </span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Time-Coded Lyric Timeline Editor */}
      <section className="pt-5 border-t border-zinc-800/80 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-zinc-100">Time-Coded Lyrics</h2>
            <p className="text-xs text-zinc-400">
              {lyrics.length} {lyrics.length === 1 ? "line" : "lines"} · Edit text or seconds to fine-tune sync
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleAutoDistribute}
              disabled={lyrics.length === 0 || audioDuration <= 0}
              className="h-9 px-3 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40"
            >
              Auto-Space Timing
            </button>
            <button
              type="button"
              onClick={handleAddLine}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Line</span>
            </button>
          </div>
        </div>

        {lyrics.length === 0 ? (
          <div className="rounded-lg border border-zinc-800/80 bg-zinc-900/30 p-6 text-center">
            <Music className="w-5 h-5 text-zinc-500 mx-auto mb-2" />
            <p className="text-sm text-zinc-300">No timed lyrics yet</p>
            <p className="text-xs text-zinc-500 mt-1">
              Click Auto-Transcribe, use the AI Writer, or add a line manually.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-zinc-800/80">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-800/80 bg-zinc-900/60 text-xs text-zinc-400">
                  <th className="py-2.5 pl-3 pr-2 font-medium w-20">Start (s)</th>
                  <th className="py-2.5 px-2 font-medium w-20">End (s)</th>
                  <th className="py-2.5 px-2 font-medium">Lyric Text</th>
                  <th className="py-2.5 pl-2 pr-3 font-medium text-right w-20">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60 text-sm">
                {lyrics.map((line) => (
                  <tr key={line.id} className="hover:bg-zinc-900/40 transition-colors">
                    <td className="py-2 pl-3 pr-1.5">
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        value={line.start}
                        onChange={(e) =>
                          handleUpdateLine(line.id, {
                            start: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-16 h-8 rounded bg-zinc-950 border border-zinc-800 px-2 font-mono text-xs tabular-nums text-zinc-200 focus:outline-none focus:border-amber-500"
                      />
                    </td>
                    <td className="py-2 px-1.5">
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        value={line.end}
                        onChange={(e) =>
                          handleUpdateLine(line.id, {
                            end: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-16 h-8 rounded bg-zinc-950 border border-zinc-800 px-2 font-mono text-xs tabular-nums text-zinc-200 focus:outline-none focus:border-amber-500"
                      />
                    </td>
                    <td className="py-2 px-1.5">
                      <input
                        type="text"
                        value={line.text}
                        onChange={(e) => handleUpdateLine(line.id, { text: e.target.value })}
                        className="w-full h-8 rounded bg-transparent hover:bg-zinc-950/60 focus:bg-zinc-950 border border-transparent focus:border-amber-500 px-2 text-sm text-zinc-100 focus:outline-none"
                      />
                    </td>
                    <td className="py-2 pl-1.5 pr-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onSeekAndPlay(line.start)}
                        aria-label="Preview from this line"
                        className="inline-flex items-center justify-center w-7 h-7 rounded hover:bg-zinc-800 text-zinc-400 hover:text-amber-400 transition-colors cursor-pointer mr-1"
                      >
                        <Play className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteLine(line.id)}
                        aria-label="Delete lyric line"
                        className="inline-flex items-center justify-center w-7 h-7 rounded hover:bg-zinc-800 text-zinc-500 hover:text-rose-400 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
