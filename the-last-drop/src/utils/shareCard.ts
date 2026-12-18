import { CAMPAIGN } from '../config/campaign';

export function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ');
  const lines: string[] = [];
  let line = '';
  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = words[i];
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * Generates a vertical 9:16 (1080×1920) editorial keepsake PNG
 * suitable for Instagram Stories, WhatsApp Status, and Telegram.
 *
 * Privacy guarantee: user text is strictly excluded unless
 * `options.includeUserText` is explicitly toggled on by the visitor.
 */
export function drawShareCard(
  canvas: HTMLCanvasElement,
  options: { includeUserText: boolean; userText: string }
): void {
  const W = 1080;
  const H = 1920;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Deep obsidian vertical gradient
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#050506');
  bg.addColorStop(0.5, '#0C0B0A');
  bg.addColorStop(1, '#040405');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle amber-gold ambient glow
  const glow = ctx.createRadialGradient(W / 2, H * 0.56, 30, W / 2, H * 0.56, 620);
  glow.addColorStop(0, 'rgba(201, 154, 91, 0.22)');
  glow.addColorStop(0.42, 'rgba(201, 154, 91, 0.06)');
  glow.addColorStop(1, 'rgba(5, 5, 6, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Delicate underwater concentric ripples
  const rippleY = H * 0.66;
  [110, 196, 294, 410].forEach((rx, i) => {
    ctx.strokeStyle =
      i === 0 ? 'rgba(226, 190, 134, 0.44)' : `rgba(242, 237, 228, ${0.14 - i * 0.025})`;
    ctx.lineWidth = i === 0 ? 2 : 1.2;
    ctx.beginPath();
    ctx.ellipse(W / 2, rippleY, rx, rx * 0.2, 0, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Amber drop point
  ctx.fillStyle = '#E2BE86';
  ctx.beginPath();
  ctx.arc(W / 2, rippleY, 6, 0, Math.PI * 2);
  ctx.fill();

  // Thin editorial hairline frame
  ctx.strokeStyle = 'rgba(242, 237, 228, 0.12)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(72, 72, W - 144, H - 144);

  // Top brand header
  ctx.textAlign = 'center';
  ctx.fillStyle = '#C99A5B';
  ctx.font = "400 24px 'Inter', -apple-system, sans-serif";
  ctx.fillText('T H E   L A S T   D R O P', W / 2, 230);

  // Thin vertical drop line
  const lineGrad = ctx.createLinearGradient(0, 278, 0, 408);
  lineGrad.addColorStop(0, 'rgba(201, 154, 91, 0)');
  lineGrad.addColorStop(0.5, 'rgba(201, 154, 91, 0.6)');
  lineGrad.addColorStop(1, 'rgba(201, 154, 91, 0)');
  ctx.strokeStyle = lineGrad;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(W / 2, 278);
  ctx.lineTo(W / 2, 408);
  ctx.stroke();

  // Hero headline
  ctx.fillStyle = '#F2EDE4';
  ctx.font = "300 118px 'Cormorant Garamond', Georgia, serif";
  ctx.fillText('IT ENDS', W / 2, 680);
  ctx.fillText('HERE.', W / 2, 804);

  // Quote or explicitly opted-in private words
  if (options.includeUserText && options.userText.trim()) {
    ctx.fillStyle = 'rgba(201, 154, 91, 0.72)';
    ctx.font = "400 20px 'Inter', -apple-system, sans-serif";
    ctx.fillText('W H A T   I   L E F T   B E H I N D', W / 2, 938);

    ctx.fillStyle = '#F2EDE4';
    ctx.font = "italic 400 42px 'Cormorant Garamond', Georgia, serif";
    const lines = wrapCanvasText(ctx, `“${options.userText.trim()}”`, W - 260).slice(0, 5);
    lines.forEach((ln, idx) => ctx.fillText(ln, W / 2, 1018 + idx * 58));
  } else {
    ctx.fillStyle = 'rgba(242, 237, 228, 0.7)';
    ctx.font = "italic 300 44px 'Cormorant Garamond', Georgia, serif";
    ctx.fillText("I decided to leave something behind.", W / 2, 930);
    ctx.fillStyle = 'rgba(242, 237, 228, 0.5)';
    ctx.font = "italic 300 36px 'Cormorant Garamond', Georgia, serif";
    ctx.fillText(CAMPAIGN.endSubheading, W / 2, 996);
  }

  // Bottom signature
  ctx.fillStyle = 'rgba(142, 136, 126, 0.75)';
  ctx.font = "400 20px 'Inter', -apple-system, sans-serif";
  ctx.fillText('T H E   L A S T   D R O P', W / 2, H - 154);
}
