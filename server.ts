import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not configured. Please check Settings > Secrets to attach your Gemini API key."
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();

  if (lower.includes("api_key_invalid") || lower.includes("permission_denied") || lower.includes("403")) {
    return {
      status: 403,
      message:
        "Gemini API authentication failed. Please check or select a valid GEMINI_API_KEY in Settings > Secrets.",
    };
  }
  if (lower.includes("resource_exhausted") || lower.includes("429") || lower.includes("quota")) {
    return {
      status: 429,
      message:
        "Gemini API rate limit or quota reached. Please wait a moment and try again, or attach a higher-quota key in Settings > Secrets.",
    };
  }
  if (lower.includes("not_found") || lower.includes("404")) {
    return {
      status: 404,
      message: `Requested Gemini model was not found: ${raw}`,
    };
  }
  return {
    status: 500,
    message: raw || "An unexpected error occurred while contacting Gemini.",
  };
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: "45mb" }));

  // Health check
  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  // 1. AI Songwriter & Script Generator (Low-latency gemini-4-hydrogen)
  app.post("/api/ai/songwriter", async (req, res) => {
    try {
      const { topic, mood, language, mode, durationSeconds } = req.body as {
        topic?: string;
        mood?: string;
        language?: string;
        mode?: "lyrics" | "voiceover";
        durationSeconds?: number;
      };

      if (!topic || !topic.trim()) {
        res.status(400).json({ error: "Please enter a topic, theme, or story prompt." });
        return;
      }

      const ai = getAiClient();
      const targetDuration = Math.max(12, Math.min(180, Number(durationSeconds) || 24));
      const targetLines = Math.max(4, Math.min(20, Math.round(targetDuration / 3)));
      const lang = language?.trim() || "English";
      const selectedMood = mood?.trim() || "Dark cinematic, emotional, rhythmic";
      const isVoiceover = mode === "voiceover";

      const prompt = isVoiceover
        ? `Write a captivating spoken-word narration script in ${lang} about: "${topic.trim()}".
Mood & tone: ${selectedMood}.
Target total length: about ${targetDuration} seconds across ${targetLines} short punchy lines (each line 5-10 words so it looks bold and cinematic on screen).
Also return a fitting song/video title, creator/artist style name, and evenly paced timestamps from 0 to ${targetDuration} seconds.`
        : `Write original, evocative, beat-ready song lyrics in ${lang} about: "${topic.trim()}".
Mood & genre vibe: ${selectedMood}.
Target length: about ${targetDuration} seconds across ${targetLines} crisp lyric lines (each line 4-9 words so it bounces cleanly in a lyric video).
Also return a fitting song title, artist name suggestion, and smoothly paced timestamps from 0 to ${targetDuration} seconds.`;

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING, description: "Short catchy title" },
              artist: { type: Type.STRING, description: "Fitting artist or channel persona" },
              mood: { type: Type.STRING, description: "2-4 word mood summary" },
              fullScript: {
                type: Type.STRING,
                description: "All lines combined cleanly with punctuation for TTS narration",
              },
              lines: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    start: { type: Type.NUMBER, description: "Start time in seconds" },
                    end: { type: Type.NUMBER, description: "End time in seconds" },
                    text: { type: Type.STRING, description: "Lyric or narration line" },
                  },
                  required: ["start", "end", "text"],
                },
              },
            },
            required: ["title", "artist", "mood", "fullScript", "lines"],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? "{}").trim());
      res.json(parsed);
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 2. Gemini Text-to-Speech (gemini-3.8-flash-lite-tts / gemini-3.8-flash-tts)
  app.post("/api/ai/tts", async (req, res) => {
    try {
      const { text, voiceName, style, useVoiceDesign } = req.body as {
        text?: string;
        voiceName?: string;
        style?: string;
        useVoiceDesign?: boolean;
      };

      if (!text || !text.trim()) {
        res.status(400).json({ error: "Please provide text or lyrics to convert to speech." });
        return;
      }

      const ai = getAiClient();
      const allowedVoices = ["Kore", "Puck", "Charon", "Fenrir", "Zephyr"];
      const chosenVoice = allowedVoices.includes(voiceName ?? "") ? voiceName! : "Kore";
      const model = useVoiceDesign ? "gemini-3.8-flash-tts" : "gemini-3.8-flash-lite-tts";

      const partPayload: {
        text: string;
        speechMetadata?: { style: string };
      } = {
        text: text.trim().slice(0, 3000),
      };

      if (style && style.trim()) {
        partPayload.speechMetadata = { style: style.trim() };
      }

      const response = await ai.models.generateContent({
        model,
        contents: [
          {
            role: "user",
            parts: [partPayload],
          },
        ],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: chosenVoice },
            },
          },
        },
      });

      const parts = response.candidates?.[0]?.content?.parts ?? [];
      let base64Audio: string | undefined;
      let mimeType = "audio/wav";
      for (const p of parts) {
        if (p.inlineData?.data) {
          base64Audio = p.inlineData.data;
          if (p.inlineData.mimeType) mimeType = p.inlineData.mimeType;
          break;
        }
      }

      if (!base64Audio) {
        res.status(502).json({ error: "Gemini TTS returned no audio payload. Try shorter or clearer text." });
        return;
      }

      res.json({
        audioDataUrl: `data:${mimeType};base64,${base64Audio}`,
        mimeType,
        modelUsed: model,
      });
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 3. AI Auto-Transcribe & Timestamp Sync (gemini-3.5-transcribe + gemini-4-hydrogen JSON alignment)
  app.post("/api/ai/transcribe", async (req, res) => {
    try {
      const { audioBase64, mimeType, durationSeconds, languageHint } = req.body as {
        audioBase64?: string;
        mimeType?: string;
        durationSeconds?: number;
        languageHint?: string;
      };

      if (!audioBase64) {
        res.status(400).json({ error: "No audio payload provided for transcription." });
        return;
      }

      const ai = getAiClient();
      const safeMime = mimeType || "audio/mpeg";
      const totalDur = Math.max(1, Number(durationSeconds) || 30);

      // Step A: High-accuracy audio transcription via gemini-3.5-transcribe
      const audioPart = {
        inlineData: {
          mimeType: safeMime,
          data: audioBase64,
        },
      };

      const transcribePrompt = languageHint
        ? `Transcribe all spoken words or sung lyrics in this audio accurately in its original language (hint: ${languageHint}). Preserve natural phrase breaks on new lines. If the audio is purely instrumental with no vocals, reply strictly with [INSTRUMENTAL].`
        : "Transcribe all spoken words or sung lyrics in this audio accurately in its original language (e.g., English, Khmer, French, etc.). Preserve natural phrase breaks on new lines. If the audio is purely instrumental with no vocals, reply strictly with [INSTRUMENTAL].";

      let rawTranscript = "";
      try {
        const transcriptRes = await ai.models.generateContent({
          model: "gemini-3.5-transcribe",
          contents: { parts: [audioPart, { text: transcribePrompt }] },
        });
        rawTranscript = (transcriptRes.text ?? "").trim();
      } catch {
        // If transcribe model rejects a specific container format, let gemini-4-hydrogen directly listen below
        rawTranscript = "";
      }

      // Step B: Listen + align into strict time-coded JSON lines using gemini-4-hydrogen
      const alignmentPrompt = `You are a precision lyric synchronization engine.
Listen carefully to the attached audio (total duration: ${totalDur.toFixed(1)} seconds).
${
  rawTranscript && !rawTranscript.includes("[INSTRUMENTAL]")
    ? `Here is the reference transcript extracted from the audio:\n"""\n${rawTranscript}\n"""\nAlign every lyric/spoken phrase accurately to the exact start and end timestamps (in seconds, between 0 and ${totalDur.toFixed(1)}).`
    : `Extract every spoken or sung lyric line directly from the audio with accurate start and end timestamps in seconds (between 0 and ${totalDur.toFixed(1)}). If the track is purely instrumental with no lyrics or voice at all, set isInstrumental to true and return 4-6 short atmospheric instrumental cue captions (e.g., "Feel the bass drop", "Midnight pulse rising") timed to the musical phrasing.`
}
Rules:
- Each line should be concise (3 to 10 words) so it animates cleanly on a lyric video canvas.
- Timestamps must be strictly chronological, non-overlapping, with end > start and end <= ${totalDur.toFixed(1)}.
- Keep original language script (including Khmer, French, Japanese, etc. without translating).`;

      const alignRes = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: { parts: [audioPart, { text: alignmentPrompt }] },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              isInstrumental: { type: Type.BOOLEAN },
              detectedLanguage: { type: Type.STRING },
              lines: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    start: { type: Type.NUMBER },
                    end: { type: Type.NUMBER },
                    text: { type: Type.STRING },
                  },
                  required: ["start", "end", "text"],
                },
              },
            },
            required: ["isInstrumental", "detectedLanguage", "lines"],
          },
        },
      });

      const parsed = JSON.parse((alignRes.text ?? "{}").trim());
      res.json({
        transcript: rawTranscript,
        ...parsed,
      });
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 4. YouTube Auto-Publish Kit (SEO Titles, Description w/ Chapters, Tags, Hashtags, Thumbnail Hook)
  app.post("/api/ai/youtube-kit", async (req, res) => {
    try {
      const { songTitle, artistName, mood, lyrics, durationSeconds } = req.body as {
        songTitle?: string;
        artistName?: string;
        mood?: string;
        lyrics?: Array<{ start: number; end: number; text: string }>;
        durationSeconds?: number;
      };

      const ai = getAiClient();
      const formattedLyrics = (lyrics ?? [])
        .slice(0, 40)
        .map((l) => {
          const mins = Math.floor(l.start / 60);
          const secs = Math.floor(l.start % 60);
          return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")} - ${l.text}`;
        })
        .join("\n");

      const prompt = `Generate a high-performing YouTube publishing kit for this music / lyric video.
Song Title: ${songTitle || "Untitled Track"}
Artist / Channel: ${artistName || "Independent Creator"}
Mood / Aesthetic: ${mood || "Dark aesthetic, beat-reactive lyric video"}
Duration: ${Math.round(durationSeconds || 30)} seconds
Time-coded Lyrics:
${formattedLyrics || "(Instrumental / Visual Track)"}

Requirements:
1. "titles": Exactly 3 clickable, high-CTR YouTube titles (varied angles: aesthetic lyric video, emotional hook, dark vibe/chill).
2. "description": A complete SEO-optimized YouTube description with an engaging opening hook, formatted lyric chapter timestamps starting at 00:00, credits, and a natural subscribe/like call-to-action.
3. "hashtags": 6 to 8 relevant YouTube hashtags (each starting with #).
4. "tags": 12 to 18 high-search-volume YouTube keyword tags (plain phrases, no # symbol).
5. "thumbnailHook": A dramatic 2-4 word headline ideal for a 1280x720 YouTube thumbnail.
6. "thumbnailSubtext": A crisp 2-5 word subtext for the thumbnail (e.g., "OFFICIAL LYRIC VIDEO" or artist credit).`;

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              titles: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              description: { type: Type.STRING },
              hashtags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              tags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              thumbnailHook: { type: Type.STRING },
              thumbnailSubtext: { type: Type.STRING },
            },
            required: [
              "titles",
              "description",
              "hashtags",
              "tags",
              "thumbnailHook",
              "thumbnailSubtext",
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? "{}").trim());
      res.json(parsed);
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // Vite dev middleware or static production build
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`BeatPulse AI Studio running on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
