export interface CertificateStat {
  label: string;
  value: string;
}

export interface CertificatePayload {
  title: string;
  recipientName: string;
  subtitle: string;
  achievementLine: string;
  dateLabel?: string;
  stats: CertificateStat[];
}

function drawHexagon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  fill: string,
  stroke?: string,
  lineWidth = 3
) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 3) * i - Math.PI / 6;
    const x = cx + r * Math.cos(angle);
    const y = cy + r * Math.sin(angle);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function drawRoundedRect(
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

function drawCornerBlossom(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
  ctx.save();
  ctx.fillStyle = '#FEF5DF';
  ctx.strokeStyle = '#E09114';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 3) * i;
    const px = cx + Math.cos(angle) * 14;
    const py = cy + Math.sin(angle) * 14;
    ctx.beginPath();
    ctx.arc(px, py, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, 8, 0, Math.PI * 2);
  ctx.fillStyle = '#E09114';
  ctx.fill();
  ctx.restore();
}

export function renderCertificateDataUrl(payload: CertificatePayload): string {
  const width = 1600;
  const height = 1200;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Warm linen paper background
  ctx.fillStyle = '#FBFDF7';
  ctx.fillRect(0, 0, width, height);

  // Soft sunlit radial glow at top
  const glow = ctx.createRadialGradient(width / 2, 160, 40, width / 2, 340, 780);
  glow.addColorStop(0, 'rgba(254, 245, 223, 0.95)');
  glow.addColorStop(0.55, 'rgba(232, 245, 236, 0.32)');
  glow.addColorStop(1, 'rgba(251, 253, 247, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Subtle honeycomb watermark accents in corners
  ctx.save();
  ctx.globalAlpha = 0.2;
  drawHexagon(ctx, 180, 210, 42, '#FEF5DF', '#E09114', 2);
  drawHexagon(ctx, 245, 248, 30, '#E8F5EC', '#2A7D4F', 2);
  drawHexagon(ctx, width - 180, 210, 42, '#FEF5DF', '#E09114', 2);
  drawHexagon(ctx, width - 245, 248, 30, '#E8F5EC', '#2A7D4F', 2);
  drawHexagon(ctx, 180, height - 210, 34, '#E8F5EC', '#2A7D4F', 2);
  drawHexagon(ctx, width - 180, height - 210, 34, '#E8F5EC', '#2A7D4F', 2);
  ctx.restore();

  // Outer deep clover border
  drawRoundedRect(ctx, 48, 48, width - 96, height - 96, 36);
  ctx.strokeStyle = '#2A7D4F';
  ctx.lineWidth = 10;
  ctx.stroke();

  // Inner golden honey border
  drawRoundedRect(ctx, 74, 74, width - 148, height - 148, 26);
  ctx.strokeStyle = '#E09114';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Delicate inner hairline
  drawRoundedRect(ctx, 88, 88, width - 176, height - 176, 20);
  ctx.strokeStyle = '#DCE5D5';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Corner blossoms
  drawCornerBlossom(ctx, 114, 114);
  drawCornerBlossom(ctx, width - 114, 114);
  drawCornerBlossom(ctx, 114, height - 114);
  drawCornerBlossom(ctx, width - 114, height - 114);

  // Top crest hexagon seal
  drawHexagon(ctx, width / 2, 174, 54, '#FEF5DF', '#E09114', 4);
  drawHexagon(ctx, width / 2, 174, 42, '#E09114');

  // Star inside seal
  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 22 : 10;
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const sx = width / 2 + Math.cos(angle) * r;
    const sy = 174 + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Brand header
  ctx.textAlign = 'center';
  ctx.fillStyle = '#2A7D4F';
  ctx.font = '700 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('MEADOWBEE  ·  BEUK STUDIO', width / 2, 268);

  // Main certificate title
  ctx.fillStyle = '#1C2B1E';
  ctx.font = '800 58px "Bricolage Grotesque", Georgia, serif';
  ctx.fillText(payload.title || 'Certificate of Spelling Excellence', width / 2, 344);

  // Subtitle line
  ctx.fillStyle = '#516354';
  ctx.font = '600 24px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('THIS HONORS AND CELEBRATES', width / 2, 420);

  // Recipient name (scaled cleanly if long)
  const recipient = (payload.recipientName || 'Champion Speller').trim();
  const nameFontSize = recipient.length > 22 ? 64 : recipient.length > 14 ? 76 : 88;
  ctx.fillStyle = '#C27A0A';
  ctx.font = `800 ${nameFontSize}px "Bricolage Grotesque", Georgia, serif`;
  ctx.fillText(recipient, width / 2, 520);

  // Decorative flourish rule under name
  ctx.beginPath();
  ctx.moveTo(width / 2 - 340, 550);
  ctx.lineTo(width / 2 + 340, 550);
  ctx.strokeStyle = '#E5C97B';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Achievement line + stage format
  ctx.fillStyle = '#1C2B1E';
  ctx.font = '700 32px "Bricolage Grotesque", system-ui, sans-serif';
  ctx.fillText(payload.achievementLine, width / 2, 622);

  ctx.fillStyle = '#516354';
  ctx.font = '500 24px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(payload.subtitle, width / 2, 668);

  // Stat boxes (up to 3)
  const visibleStats = payload.stats.slice(0, 3);
  if (visibleStats.length > 0) {
    const boxW = 360;
    const boxH = 144;
    const gap = 36;
    const totalW = visibleStats.length * boxW + (visibleStats.length - 1) * gap;
    const startX = (width - totalW) / 2;
    const boxY = 736;

    visibleStats.forEach((stat, idx) => {
      const bx = startX + idx * (boxW + gap);
      drawRoundedRect(ctx, bx, boxY, boxW, boxH, 22);
      ctx.fillStyle = idx === 1 ? '#FEF5DF' : '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = idx === 1 ? '#E09114' : '#DCE5D5';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = '#516354';
      ctx.font = '700 20px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(stat.label.toUpperCase(), bx + boxW / 2, boxY + 48);

      ctx.fillStyle = '#1C2B1E';
      ctx.font = '800 44px "JetBrains Mono", "Bricolage Grotesque", monospace';
      ctx.fillText(stat.value, bx + boxW / 2, boxY + 108);
    });
  }

  // Footer signature lines
  const dateText =
    payload.dateLabel ||
    new Date().toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

  const footerY = 1018;
  // Left signature
  ctx.beginPath();
  ctx.moveTo(220, footerY);
  ctx.lineTo(620, footerY);
  ctx.strokeStyle = '#9BB09E';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#1C2B1E';
  ctx.font = '700 26px "Bricolage Grotesque", Georgia, serif';
  ctx.fillText('Zinnia Bee', 420, footerY - 16);
  ctx.fillStyle = '#516354';
  ctx.font = '600 18px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('OFFICIAL MEADOWBEE PRONOUNCER', 420, footerY + 34);

  // Right date
  ctx.beginPath();
  ctx.moveTo(width - 620, footerY);
  ctx.lineTo(width - 220, footerY);
  ctx.strokeStyle = '#9BB09E';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#1C2B1E';
  ctx.font = '700 26px "Bricolage Grotesque", Georgia, serif';
  ctx.fillText(dateText, width - 420, footerY - 16);
  ctx.fillStyle = '#516354';
  ctx.font = '600 18px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('DATE AWARDED', width - 420, footerY + 34);

  return canvas.toDataURL('image/png');
}

export function downloadCertificatePng(payload: CertificatePayload, filename?: string): void {
  const dataUrl = renderCertificateDataUrl(payload);
  if (!dataUrl) return;
  const safeName = (payload.recipientName || 'speller')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename || `meadowbee-certificate-${safeName || 'champion'}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export function printCertificate(payload: CertificatePayload): void {
  const dataUrl = renderCertificateDataUrl(payload);
  if (!dataUrl || typeof document === 'undefined') return;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }

  doc.open();
  doc.write(`<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>MeadowBee Spelling Certificate</title>
    <style>
      @page { size: landscape; margin: 0.35in; }
      html, body { margin: 0; padding: 0; background: #ffffff; display: flex; align-items: center; justify-content: center; height: 100%; }
      img { max-width: 100%; max-height: 100%; width: auto; height: auto; display: block; }
    </style>
  </head>
  <body>
    <img id="cert-img" alt="MeadowBee Spelling Certificate" />
  </body>
</html>`);
  doc.close();

  const img = doc.getElementById('cert-img') as HTMLImageElement | null;
  if (!img) {
    document.body.removeChild(iframe);
    return;
  }

  const triggerPrint = () => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } catch {
      // Ignore print errors in sandboxed frames
    }
    window.setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }, 1500);
  };

  img.onload = triggerPrint;
  img.src = dataUrl;
}
