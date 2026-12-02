import { ThumbnailConfig, VisualConfig } from "../types/studio";
import { hexToRgb } from "./canvasRenderer";

function wrapThumbnailWords(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width <= maxWidth) {
      line = test;
    } else {
      if (line) lines.push(line);
      line = w;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 3);
}

export function renderYouTubeThumbnail(params: {
  canvas: HTMLCanvasElement;
  visual: VisualConfig;
  thumb: ThumbnailConfig;
  centerpieceImg: HTMLImageElement | null;
}) {
  const { canvas, visual, thumb, centerpieceImg } = params;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const width = 1280;
  const height = 720;
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;

  const rgb = hexToRgb(thumb.accentColor || visual.glowColor);

  // Base pitch obsidian backdrop
  ctx.fillStyle = "#060609";
  ctx.fillRect(0, 0, width, height);

  // Dramatic full-bleed atmospheric blurred image backdrop if image available
  if (centerpieceImg && centerpieceImg.complete && centerpieceImg.naturalWidth > 0) {
    ctx.save();
    ctx.filter = "blur(32px) brightness(0.42) saturate(1.3)";
    const scale = Math.max(width / centerpieceImg.naturalWidth, height / centerpieceImg.naturalHeight) * 1.1;
    const dw = centerpieceImg.naturalWidth * scale;
    const dh = centerpieceImg.naturalHeight * scale;
    ctx.drawImage(centerpieceImg, (width - dw) / 2, (height - dh) / 2, dw, dh);
    ctx.restore();
  }

  // Radiant accent atmosphere glow
  const glowX = thumb.layout === "split" ? width * 0.27 : width * 0.5;
  const glowY = height * 0.5;
  const rad = ctx.createRadialGradient(glowX, glowY, 40, glowX, glowY, 640);
  rad.addColorStop(0, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.42)`);
  rad.addColorStop(0.55, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.12)`);
  rad.addColorStop(1, "rgba(6, 6, 9, 0.85)");
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, width, height);

  // Subtle decorative golden dust speckles
  ctx.save();
  for (let i = 0; i < 42; i++) {
    const px = ((i * 197.3) % 1) * width;
    const py = ((i * 313.7) % 1) * height;
    const r = 1.4 + (i % 3) * 1.1;
    ctx.fillStyle = `rgba(${Math.min(255, rgb.r + 60)}, ${Math.min(255, rgb.g + 60)}, ${Math.min(255, rgb.b + 60)}, ${0.22 + (i % 5) * 0.1})`;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  if (thumb.layout === "split") {
    // Left side glowing framed art
    const artSize = 470;
    const artX = 76;
    const artY = (height - artSize) / 2;

    if (centerpieceImg && centerpieceImg.complete && centerpieceImg.naturalWidth > 0) {
      ctx.save();
      ctx.shadowColor = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.8)`;
      ctx.shadowBlur = 60;
      ctx.beginPath();
      ctx.roundRect(artX, artY, artSize, artSize, 32);
      ctx.fillStyle = "#09090b";
      ctx.fill();
      ctx.clip();

      const s = Math.max(artSize / centerpieceImg.naturalWidth, artSize / centerpieceImg.naturalHeight);
      const dw = centerpieceImg.naturalWidth * s;
      const dh = centerpieceImg.naturalHeight * s;
      ctx.drawImage(centerpieceImg, artX + (artSize - dw) / 2, artY + (artSize - dh) / 2, dw, dh);
      ctx.restore();

      ctx.strokeStyle = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.85)`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(artX, artY, artSize, artSize, 32);
      ctx.stroke();
    }

    // Right side high-CTR dramatic text stack
    const textX = 610;
    const maxW = 600;

    if (thumb.cornerTag.trim()) {
      ctx.font = `700 22px "JetBrains Mono", monospace`;
      ctx.fillStyle = `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(thumb.cornerTag.trim().toUpperCase(), textX, 170);
    }

    ctx.save();
    ctx.font = `800 84px "Plus Jakarta Sans", "Noto Sans Khmer", sans-serif`;
    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.shadowColor = "rgba(0, 0, 0, 0.85)";
    ctx.shadowBlur = 24;
    const lines = wrapThumbnailWords(ctx, thumb.headline || visual.songTitle, maxW);
    lines.forEach((line, i) => {
      ctx.fillText(line, textX, 224 + i * 94);
    });
    ctx.restore();

    const subY = 235 + Math.max(1, lines.length) * 94 + 20;
    ctx.fillStyle = `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;
    ctx.fillRect(textX, subY, 84, 5);

    ctx.font = `600 30px "DM Sans", "Noto Sans Khmer", sans-serif`;
    ctx.fillStyle = "rgba(244, 244, 245, 0.85)";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(thumb.subtext || visual.artistName, textX, subY + 22, maxW);
  } else if (thumb.layout === "centered") {
    // Centered halo art with bold dramatic title overlay at bottom
    if (centerpieceImg && centerpieceImg.complete && centerpieceImg.naturalWidth > 0) {
      const artSize = 440;
      const artX = (width - artSize) / 2;
      const artY = 54;
      ctx.save();
      ctx.shadowColor = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.85)`;
      ctx.shadowBlur = 70;
      ctx.beginPath();
      ctx.arc(width / 2, artY + artSize / 2, artSize / 2, 0, Math.PI * 2);
      ctx.clip();
      const s = Math.max(artSize / centerpieceImg.naturalWidth, artSize / centerpieceImg.naturalHeight);
      const dw = centerpieceImg.naturalWidth * s;
      const dh = centerpieceImg.naturalHeight * s;
      ctx.drawImage(centerpieceImg, artX + (artSize - dw) / 2, artY + (artSize - dh) / 2, dw, dh);
      ctx.restore();

      ctx.strokeStyle = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.85)`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(width / 2, artY + artSize / 2, artSize / 2, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Bottom contrast scrim
    const scrim = ctx.createLinearGradient(0, 380, 0, height);
    scrim.addColorStop(0, "rgba(6,6,9,0)");
    scrim.addColorStop(0.55, "rgba(6,6,9,0.78)");
    scrim.addColorStop(1, "rgba(6,6,9,0.96)");
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 380, width, height - 380);

    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `800 78px "Plus Jakarta Sans", "Noto Sans Khmer", sans-serif`;
    ctx.fillStyle = "#FFFFFF";
    ctx.shadowColor = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.65)`;
    ctx.shadowBlur = 28;
    ctx.fillText(thumb.headline || visual.songTitle, width / 2, 558, 1140);

    ctx.shadowBlur = 0;
    ctx.font = `600 26px "DM Sans", "Noto Sans Khmer", sans-serif`;
    ctx.fillStyle = `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;
    ctx.fillText(
      `${thumb.subtext || visual.artistName}  ·  ${thumb.cornerTag || "OFFICIAL LYRIC VIDEO"}`,
      width / 2,
      638,
      1140
    );
    ctx.restore();
  } else {
    // Cinematic full-bleed artwork with dramatic left-to-right dark scrim
    if (centerpieceImg && centerpieceImg.complete && centerpieceImg.naturalWidth > 0) {
      ctx.save();
      const s = Math.max(width / centerpieceImg.naturalWidth, height / centerpieceImg.naturalHeight);
      const dw = centerpieceImg.naturalWidth * s;
      const dh = centerpieceImg.naturalHeight * s;
      ctx.drawImage(centerpieceImg, (width - dw) / 2, (height - dh) / 2, dw, dh);
      ctx.restore();
    }

    const grad = ctx.createLinearGradient(0, 0, width * 0.78, 0);
    grad.addColorStop(0, "rgba(5,5,8,0.94)");
    grad.addColorStop(0.55, "rgba(5,5,8,0.72)");
    grad.addColorStop(1, "rgba(5,5,8,0.12)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    if (thumb.cornerTag.trim()) {
      ctx.font = `700 22px "JetBrains Mono", monospace`;
      ctx.fillStyle = `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;
      ctx.fillText(thumb.cornerTag.trim().toUpperCase(), 78, 165);
    }

    ctx.font = `800 92px "Plus Jakarta Sans", "Noto Sans Khmer", sans-serif`;
    ctx.fillStyle = "#FFFFFF";
    ctx.shadowColor = "rgba(0,0,0,0.9)";
    ctx.shadowBlur = 24;
    const lines = wrapThumbnailWords(ctx, thumb.headline || visual.songTitle, 760);
    lines.forEach((line, i) => {
      ctx.fillText(line, 78, 222 + i * 102);
    });

    const subY = 232 + Math.max(1, lines.length) * 102 + 22;
    ctx.shadowBlur = 0;
    ctx.font = `600 30px "DM Sans", "Noto Sans Khmer", sans-serif`;
    ctx.fillStyle = "rgba(244, 244, 245, 0.85)";
    ctx.fillText(thumb.subtext || visual.artistName, 78, subY, 760);
    ctx.restore();
  }

  // Crisp subtle outer studio border
  ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, width - 2, height - 2);
}
