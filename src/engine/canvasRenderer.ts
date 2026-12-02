import { LyricLine, VisualConfig } from "../types/studio";
import { AudioMetrics } from "./audioEngine";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
}

interface LightStreak {
  x: number;
  y: number;
  length: number;
  speed: number;
  alpha: number;
  angle: number;
}

export interface CanvasSceneState {
  particles: Particle[];
  streaks: LightStreak[];
  lastLyricId: string | null;
  lyricChangeFlash: number;
  vinylAngle: number;
}

export function createSceneState(): CanvasSceneState {
  const particles: Particle[] = [];
  for (let i = 0; i < 72; i++) {
    particles.push({
      x: Math.random(),
      y: Math.random(),
      vx: (Math.random() - 0.5) * 0.00055,
      vy: -0.00025 - Math.random() * 0.00075,
      size: 1.1 + Math.random() * 2.8,
      alpha: 0.18 + Math.random() * 0.58,
      phase: Math.random() * Math.PI * 2,
    });
  }

  const streaks: LightStreak[] = [];
  for (let i = 0; i < 8; i++) {
    streaks.push({
      x: Math.random(),
      y: Math.random(),
      length: 120 + Math.random() * 200,
      speed: 0.0018 + Math.random() * 0.0024,
      alpha: 0.08 + Math.random() * 0.14,
      angle: -0.25 + (Math.random() - 0.5) * 0.18,
    });
  }

  return {
    particles,
    streaks,
    lastLyricId: null,
    lyricChangeFlash: 0,
    vinylAngle: 0,
  };
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace("#", "").trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return { r: isNaN(r) ? 245 : r, g: isNaN(g) ? 158 : g, b: isNaN(b) ? 11 : b };
  }
  const num = parseInt(clean, 16);
  if (isNaN(num)) return { r: 245, g: 158, b: 11 };
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  // Handle both spaced scripts (English/French) and scripts with fewer spaces (Khmer/CJK)
  const hasSpaces = trimmed.includes(" ");
  const tokens = hasSpaces ? trimmed.split(/\s+/) : Array.from(trimmed);
  const joiner = hasSpaces ? " " : "";
  const lines: string[] = [];
  let current = "";

  for (const token of tokens) {
    const candidate = current ? `${current}${joiner}${token}` : token;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = token;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 4);
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawProceduralGlowingRose(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  timeSec: number,
  bass: number,
  rgb: { r: number; g: number; b: number }
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.sin(timeSec * 0.45) * 0.08);

  // Outer velvet bloom layers
  const layers = 5;
  for (let l = layers; l >= 1; l--) {
    const layerRadius = radius * (0.28 + (l / layers) * 0.66) * (1 + bass * 0.08);
    const petals = 5 + l;
    const rotOffset = l * 0.7 + timeSec * 0.12 * (l % 2 === 0 ? 1 : -1);

    ctx.save();
    ctx.rotate(rotOffset);
    for (let p = 0; p < petals; p++) {
      const angle = (p / petals) * Math.PI * 2;
      ctx.save();
      ctx.rotate(angle);

      const grad = ctx.createRadialGradient(
        layerRadius * 0.28,
        0,
        layerRadius * 0.08,
        layerRadius * 0.38,
        0,
        layerRadius * 0.82
      );
      const intensity = 0.25 + (1 - l / layers) * 0.65;
      grad.addColorStop(0, `rgba(255, 248, 225, ${Math.min(0.95, intensity + bass * 0.2)})`);
      grad.addColorStop(0.45, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${0.72})`);
      grad.addColorStop(1, `rgba(${Math.round(rgb.r * 0.2)}, ${Math.round(rgb.g * 0.15)}, ${Math.round(rgb.b * 0.12)}, 0.12)`);

      ctx.fillStyle = grad;
      ctx.strokeStyle = `rgba(255, 238, 195, ${0.42 + bass * 0.4})`;
      ctx.lineWidth = 1.6;

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(
        layerRadius * 0.35,
        -layerRadius * 0.56,
        layerRadius * 0.96,
        -layerRadius * 0.34,
        layerRadius * 0.92,
        0
      );
      ctx.bezierCurveTo(
        layerRadius * 0.96,
        layerRadius * 0.34,
        layerRadius * 0.35,
        layerRadius * 0.56,
        0,
        0
      );
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  // Luminous golden core
  const coreGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, radius * 0.24);
  coreGrad.addColorStop(0, "rgba(255, 255, 245, 0.98)");
  coreGrad.addColorStop(0.5, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.85)`);
  coreGrad.addColorStop(1, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0)`);
  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.24, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function renderStudioFrame(params: {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  currentTime: number;
  duration: number;
  isPlaying: boolean;
  config: VisualConfig;
  lyrics: LyricLine[];
  metrics: AudioMetrics;
  scene: CanvasSceneState;
  centerpieceImg: HTMLImageElement | null;
  bgVideoEl: HTMLVideoElement | null;
}) {
  const {
    ctx,
    width,
    height,
    currentTime,
    duration,
    isPlaying,
    config,
    lyrics,
    metrics,
    scene,
    centerpieceImg,
    bgVideoEl,
  } = params;

  const isVertical = config.aspectRatio === "9:16";
  const rgb = hexToRgb(config.glowColor);
  const reactivity = config.beatReactivity / 100;
  const glowPower = config.glowIntensity / 100;

  // Idle subtle breathing when paused so preview stays alive, full bass bounce when playing
  const idleBreath = isPlaying ? 0 : (Math.sin(performance.now() * 0.0024) * 0.5 + 0.5) * 0.14;
  const bassEnergy = Math.min(1.5, (metrics.bass + idleBreath) * reactivity);
  const punch = Math.min(1.2, metrics.beatImpulse * reactivity);

  // 1. Deep Obsidian Base + Ambient Atmospheric Radial Backdrop
  ctx.save();
  ctx.fillStyle = "#050507";
  ctx.fillRect(0, 0, width, height);

  // Optional Background Video Loop (MP4/WebM)
  if (config.bgVideoEnabled && bgVideoEl && bgVideoEl.readyState >= 2) {
    const vw = bgVideoEl.videoWidth || width;
    const vh = bgVideoEl.videoHeight || height;
    const scale = Math.max(width / vw, height / vh);
    const drawW = vw * scale;
    const drawH = vh * scale;
    const dx = (width - drawW) / 2;
    const dy = (height - drawH) / 2;

    ctx.save();
    ctx.drawImage(bgVideoEl, dx, dy, drawW, drawH);
    // Measured scrim for guaranteed typography legibility
    ctx.fillStyle = `rgba(5, 5, 8, ${config.bgVideoDim / 100})`;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // Soft beat-reactive radial ambient glow behind centerpiece
  const centerX = isVertical ? width * 0.5 : width * 0.3;
  const centerY = isVertical ? height * 0.33 : height * 0.5;
  const auraRadius = (isVertical ? width * 0.72 : height * 0.68) * (1 + bassEnergy * 0.16);

  const bgGlow = ctx.createRadialGradient(
    centerX,
    centerY,
    auraRadius * 0.05,
    centerX,
    centerY,
    auraRadius
  );
  bgGlow.addColorStop(
    0,
    `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${Math.min(0.42, (0.16 + bassEnergy * 0.18) * glowPower)})`
  );
  bgGlow.addColorStop(
    0.45,
    `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${Math.min(0.18, (0.06 + bassEnergy * 0.07) * glowPower)})`
  );
  bgGlow.addColorStop(1, "rgba(5, 5, 7, 0)");
  ctx.fillStyle = bgGlow;
  ctx.fillRect(0, 0, width, height);

  // Subtle dark radial vignette framing edges
  const vignette = ctx.createRadialGradient(
    width * 0.5,
    height * 0.5,
    Math.min(width, height) * 0.25,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.78
  );
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(1, "rgba(0,0,0,0.68)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);

  // 2. Ambient Floating Light Streaks
  if (config.lightStreaksEnabled) {
    ctx.save();
    for (const s of scene.streaks) {
      s.x += s.speed * (1 + bassEnergy * 2.6);
      if (s.x > 1.25) {
        s.x = -0.25;
        s.y = Math.random();
      }
      const px = s.x * width;
      const py = s.y * height;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(s.angle);
      const streakGrad = ctx.createLinearGradient(-s.length / 2, 0, s.length / 2, 0);
      const streakAlpha = Math.min(0.45, s.alpha * (0.7 + bassEnergy * 1.4) * glowPower);
      streakGrad.addColorStop(0, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0)`);
      streakGrad.addColorStop(0.5, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${streakAlpha})`);
      streakGrad.addColorStop(1, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0)`);
      ctx.strokeStyle = streakGrad;
      ctx.lineWidth = 1.6 + bassEnergy * 1.5;
      ctx.beginPath();
      ctx.moveTo(-s.length / 2, 0);
      ctx.lineTo(s.length / 2, 0);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  // 3. Ambient Floating Dust / Ember Particles
  if (config.particlesEnabled) {
    ctx.save();
    for (const p of scene.particles) {
      const speedMult = 1 + bassEnergy * 3.2;
      p.x += p.vx * speedMult;
      p.y += p.vy * speedMult;
      p.phase += 0.03;

      if (p.y < -0.05) {
        p.y = 1.05;
        p.x = Math.random();
      }
      if (p.x < -0.05) p.x = 1.05;
      if (p.x > 1.05) p.x = -0.05;

      const twinkle = 0.55 + 0.45 * Math.sin(p.phase);
      const px = p.x * width;
      const py = p.y * height;
      const radius = p.size * (1 + bassEnergy * 0.45);

      ctx.fillStyle = `rgba(${Math.min(255, rgb.r + 50)}, ${Math.min(255, rgb.g + 50)}, ${Math.min(255, rgb.b + 50)}, ${p.alpha * twinkle * Math.min(1.2, 0.65 + glowPower * 0.5)})`;
      ctx.beginPath();
      ctx.arc(px, py, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 4. Centerpiece Visual with Bop-Bop Beat Scaling & Audio Spectrum Ring
  const baseSize = isVertical ? Math.min(width * 0.58, height * 0.34) : Math.min(width * 0.35, height * 0.58);
  const bopScale = 1 + bassEnergy * 0.085 + punch * 0.055;
  const artSize = baseSize * bopScale;

  // Optional radial audio spectrum ring around centerpiece
  if (config.spectrumRingEnabled) {
    ctx.save();
    ctx.translate(centerX, centerY);
    const barCount = metrics.spectrum.length;
    const innerR = artSize * 0.54;
    for (let i = 0; i < barCount; i++) {
      const angle = (i / barCount) * Math.PI * 2 - Math.PI / 2;
      const amp = Math.max(0.05, metrics.spectrum[i] * reactivity);
      const barLen = 8 + amp * (isVertical ? 36 : 44);
      const x1 = Math.cos(angle) * innerR;
      const y1 = Math.sin(angle) * innerR;
      const x2 = Math.cos(angle) * (innerR + barLen);
      const y2 = Math.sin(angle) * (innerR + barLen);

      ctx.strokeStyle = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${0.22 + amp * 0.65})`;
      ctx.lineWidth = isVertical ? 2.5 : 3;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Centerpiece outer bloom halo
  ctx.save();
  ctx.translate(centerX, centerY);

  const frameShape = config.imageAdjustments.frameShape;
  if (frameShape === "vinyl" && isPlaying) {
    scene.vinylAngle += 0.008 + bassEnergy * 0.004;
  }

  // Multi-layer glow shadow behind artwork
  ctx.save();
  ctx.shadowColor = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${Math.min(0.9, (0.45 + bassEnergy * 0.45) * glowPower)})`;
  ctx.shadowBlur = (28 + bassEnergy * 42) * glowPower;

  if (config.centerpieceMode === "procedural-rose" || !centerpieceImg || !centerpieceImg.complete) {
    // Draw glowing dark disc + procedural golden rose
    ctx.fillStyle = "#08080b";
    ctx.beginPath();
    ctx.arc(0, 0, artSize * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.42)`;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    drawProceduralGlowingRose(
      ctx,
      centerX,
      centerY,
      artSize * 0.46,
      currentTime || performance.now() * 0.001,
      bassEnergy,
      rgb
    );
  } else {
    // Apply non-destructive image filter adjustments
    const adj = config.imageAdjustments;
    ctx.filter = `brightness(${adj.brightness}%) contrast(${adj.contrast}%) saturate(${adj.saturation}%) hue-rotate(${adj.hueRotate}deg)`;

    const half = artSize / 2;

    if (frameShape === "circle" || frameShape === "vinyl") {
      ctx.beginPath();
      ctx.arc(0, 0, half, 0, Math.PI * 2);
      ctx.fillStyle = "#09090b";
      ctx.fill();
      ctx.clip();

      if (frameShape === "vinyl") {
        ctx.rotate(scene.vinylAngle);
      }
    } else if (frameShape === "rounded") {
      drawRoundedRectPath(ctx, -half, -half, artSize, artSize, 28);
      ctx.fillStyle = "#09090b";
      ctx.fill();
      ctx.clip();
    } else {
      drawRoundedRectPath(ctx, -half, -half, artSize, artSize, 6);
      ctx.clip();
    }

    // Object-cover draw of centerpiece image
    const iw = centerpieceImg.naturalWidth || 1;
    const ih = centerpieceImg.naturalHeight || 1;
    const imgScale = Math.max(artSize / iw, artSize / ih);
    const dw = iw * imgScale;
    const dh = ih * imgScale;
    ctx.drawImage(centerpieceImg, -dw / 2, -dh / 2, dw, dh);

    // Subtle vinyl center hole & grooves if vinyl shape selected
    if (frameShape === "vinyl") {
      ctx.filter = "none";
      ctx.strokeStyle = "rgba(255,255,255,0.08)";
      ctx.lineWidth = 1.5;
      for (let r = half * 0.35; r < half * 0.92; r += 16) {
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = "#09090b";
      ctx.beginPath();
      ctx.arc(0, 0, half * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.7)`;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    ctx.restore();

    // Crisp luminous rim border around centerpiece
    ctx.save();
    ctx.strokeStyle = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${Math.min(0.85, (0.3 + bassEnergy * 0.45) * glowPower)})`;
    ctx.lineWidth = 2 + bassEnergy * 1.4;
    if (frameShape === "circle" || frameShape === "vinyl") {
      ctx.beginPath();
      ctx.arc(0, 0, half, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      drawRoundedRectPath(
        ctx,
        -half,
        -half,
        artSize,
        artSize,
        frameShape === "rounded" ? 28 : 6
      );
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();

  // 5. Typography Zone: Song Title, Artist Subtitle & Kinetic Bop-Bop Lyrics
  const textAreaX = isVertical ? width * 0.5 : width * 0.54;
  const textAlign: CanvasTextAlign = isVertical ? "center" : "left";
  const maxTextWidth = isVertical ? width * 0.84 : width * 0.41;

  // Title & Artist header
  const titleY = isVertical ? height * 0.57 : height * 0.24;
  ctx.save();
  ctx.textAlign = textAlign;
  ctx.textBaseline = "middle";

  // Accent micro-bar above title
  ctx.fillStyle = config.glowColor;
  if (isVertical) {
    ctx.fillRect(textAreaX - 24, titleY - 38, 48, 3);
  } else {
    ctx.fillRect(textAreaX, titleY - 36, 44, 3);
  }

  ctx.font = `700 ${isVertical ? 30 : 34}px "Plus Jakarta Sans", "Noto Sans Khmer", sans-serif`;
  ctx.fillStyle = "#FAFAFA";
  ctx.fillText(config.songTitle || "Untitled Track", textAreaX, titleY, maxTextWidth);

  ctx.font = `500 ${isVertical ? 18 : 19}px "DM Sans", "Noto Sans Khmer", sans-serif`;
  ctx.fillStyle = "rgba(212, 212, 216, 0.72)";
  ctx.fillText(config.artistName || "BeatPulse Studio", textAreaX, titleY + 34, maxTextWidth);
  ctx.restore();

  // Find active lyric line + previous/next for smooth context
  const activeIdx = lyrics.findIndex((l) => currentTime >= l.start && currentTime <= l.end);
  const activeLine = activeIdx >= 0 ? lyrics[activeIdx] : null;
  const prevLine = activeIdx > 0 ? lyrics[activeIdx - 1] : null;
  const nextLine =
    activeIdx >= 0 && activeIdx < lyrics.length - 1
      ? lyrics[activeIdx + 1]
      : activeIdx === -1
        ? lyrics.find((l) => l.start > currentTime) ?? null
        : null;

  // Detect line transition for sparkle flash
  const currentId = activeLine?.id ?? null;
  if (currentId !== scene.lastLyricId) {
    scene.lastLyricId = currentId;
    if (currentId) {
      scene.lyricChangeFlash = 1;
    }
  }
  scene.lyricChangeFlash *= 0.88;

  const lyricBaseY = isVertical ? height * 0.74 : height * 0.56;
  const lyricFontSize = isVertical ? 38 : 44;

  // Draw active lyric with selected kinetic preset
  if (activeLine) {
    const lineDuration = Math.max(0.25, activeLine.end - activeLine.start);
    const elapsed = Math.max(0, currentTime - activeLine.start);
    const remaining = Math.max(0, activeLine.end - currentTime);
    const enterProgress = Math.min(1, elapsed / Math.min(0.28, lineDuration * 0.35));
    const exitProgress = Math.min(1, remaining / Math.min(0.22, lineDuration * 0.25));
    const easeOut = 1 - Math.pow(1 - enterProgress, 3);
    const alpha = Math.min(1, easeOut * exitProgress);

    let scaleX = 1;
    let scaleY = 1;
    let offsetY = 0;
    let blurPx = 0;
    let rot = 0;

    if (config.animationPreset === "beat-pop") {
      const pop = 1 + bassEnergy * 0.08 + punch * 0.095 + scene.lyricChangeFlash * 0.06;
      scaleX = pop;
      scaleY = pop;
      offsetY = (1 - easeOut) * 18 - punch * 8;
    } else if (config.animationPreset === "smooth-glow") {
      scaleX = 0.96 + easeOut * 0.04 + bassEnergy * 0.035;
      scaleY = scaleX;
      offsetY = (1 - easeOut) * 24 + Math.sin(currentTime * 2.2) * 4;
      blurPx = (1 - easeOut) * 7;
    } else if (config.animationPreset === "kinetic-bounce") {
      scaleX = 1 + punch * 0.11 + bassEnergy * 0.06;
      scaleY = 1 + punch * 0.14 + bassEnergy * 0.05;
      offsetY = (1 - easeOut) * 28 - Math.abs(Math.sin(currentTime * 6.5)) * (6 + bassEnergy * 10);
      rot = Math.sin(currentTime * 3.8) * (0.014 * reactivity);
    } else {
      // editorial-drift
      scaleX = 1 + bassEnergy * 0.03;
      scaleY = scaleX;
      offsetY = (1 - easeOut) * 32;
    }

    ctx.save();
    ctx.font = `800 ${lyricFontSize}px "Plus Jakarta Sans", "Noto Sans Khmer", sans-serif`;
    const wrapped = wrapText(ctx, activeLine.text, maxTextWidth);
    const lineHeight = lyricFontSize * 1.24;
    const totalBlockH = wrapped.length * lineHeight;

    const pivotX = isVertical ? textAreaX : textAreaX;
    const pivotY = lyricBaseY;

    ctx.translate(pivotX, pivotY + offsetY);
    ctx.rotate(rot);
    ctx.scale(scaleX, scaleY);
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    if (blurPx > 0.3) {
      ctx.filter = `blur(${blurPx.toFixed(1)}px)`;
    }

    ctx.textAlign = textAlign;
    ctx.textBaseline = "middle";
    ctx.shadowColor = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${Math.min(0.95, (0.45 + bassEnergy * 0.5) * glowPower)})`;
    ctx.shadowBlur = (18 + bassEnergy * 24 + scene.lyricChangeFlash * 22) * glowPower;
    ctx.fillStyle = "#FFFFFF";

    wrapped.forEach((line, idx) => {
      const y = (idx - (wrapped.length - 1) / 2) * lineHeight;
      ctx.fillText(line, 0, y);
    });

    // Sparkle light sweep on lyric transition
    if (scene.lyricChangeFlash > 0.08 && config.lightStreaksEnabled) {
      ctx.filter = "none";
      const sweepWidth = maxTextWidth * 0.75;
      const sweepX = (1 - scene.lyricChangeFlash) * sweepWidth - (isVertical ? sweepWidth * 0.5 : 0);
      const sweepGrad = ctx.createLinearGradient(sweepX - 70, 0, sweepX + 70, 0);
      sweepGrad.addColorStop(0, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0)`);
      sweepGrad.addColorStop(0.5, `rgba(255, 255, 255, ${scene.lyricChangeFlash * 0.5})`);
      sweepGrad.addColorStop(1, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0)`);
      ctx.fillStyle = sweepGrad;
      ctx.fillRect(sweepX - 70, -totalBlockH * 0.55, 140, totalBlockH * 1.1);
    }

    ctx.restore();
  } else if (lyrics.length > 0 && currentTime < lyrics[0].start) {
    // Intro shimmer state before first lyric enters
    ctx.save();
    ctx.textAlign = textAlign;
    ctx.textBaseline = "middle";
    ctx.font = `600 ${isVertical ? 22 : 24}px "Plus Jakarta Sans", "Noto Sans Khmer", sans-serif`;
    ctx.fillStyle = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${0.5 + bassEnergy * 0.4})`;
    ctx.fillText("• • •", textAreaX, lyricBaseY);
    ctx.restore();
  }

  // Subtle dimmed next-line preview for karaoke / editorial flow
  if (nextLine && (config.animationPreset === "editorial-drift" || config.animationPreset === "smooth-glow")) {
    ctx.save();
    ctx.textAlign = textAlign;
    ctx.textBaseline = "middle";
    ctx.font = `500 ${isVertical ? 20 : 22}px "DM Sans", "Noto Sans Khmer", sans-serif`;
    ctx.fillStyle = "rgba(161, 161, 170, 0.34)";
    ctx.fillText(nextLine.text, textAreaX, lyricBaseY + (isVertical ? 112 : 118), maxTextWidth);
    ctx.restore();
  }

  if (prevLine && config.animationPreset === "editorial-drift") {
    ctx.save();
    ctx.textAlign = textAlign;
    ctx.textBaseline = "middle";
    ctx.font = `500 ${isVertical ? 18 : 20}px "DM Sans", "Noto Sans Khmer", sans-serif`;
    ctx.fillStyle = "rgba(161, 161, 170, 0.22)";
    ctx.fillText(prevLine.text, textAreaX, lyricBaseY - (isVertical ? 105 : 112), maxTextWidth);
    ctx.restore();
  }

  // 6. Subtle Bottom Timeline Progress Hairline + Watermark
  const progress = duration > 0 ? Math.max(0, Math.min(1, currentTime / duration)) : 0;
  const barMargin = isVertical ? 56 : 72;
  const barY = height - (isVertical ? 64 : 46);
  const barW = width - barMargin * 2;

  ctx.save();
  ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
  drawRoundedRectPath(ctx, barMargin, barY, barW, 3, 2);
  ctx.fill();

  ctx.fillStyle = config.glowColor;
  drawRoundedRectPath(ctx, barMargin, barY, Math.max(3, barW * progress), 3, 2);
  ctx.fill();

  if (config.watermark.trim()) {
    ctx.font = `500 15px "JetBrains Mono", monospace`;
    ctx.fillStyle = "rgba(212, 212, 216, 0.45)";
    ctx.textAlign = "right";
    ctx.textBaseline = "bottom";
    ctx.fillText(config.watermark.trim(), width - barMargin, barY - 12);
  }
  ctx.restore();

  ctx.restore();
}
