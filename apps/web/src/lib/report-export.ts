import {localizedText} from './localized-text';

export type ReportSnapshot = {
  name?: string;
  id: string;
  timestamp: string;
  score: number;
  title: string;
  message: string;
  correct: boolean[];
  image: HTMLImageElement;
  photoTitle: string;
  place: string;
};

export async function renderReport(s: ReportSnapshot, element: HTMLElement): Promise<Blob> {
  const css = getComputedStyle(element);
  const ink = '#2E2B25';
  const paper = '#F7F4EC';
  const muted = '#7C776C';
  const accent = '#1E4D54';
  const gold = '#B4A384';
  const hairline = 'rgba(46, 43, 37, 0.14)';
  const mono = css.getPropertyValue('--quiz-mono').trim() || 'monospace';
  const serif = css.getPropertyValue('--serif-zh').trim() || 'serif';
  const fromLine = '— 挽风';

  await Promise.all([
    document.fonts.load(`400 24px ${mono}`, 'REVERIAN · TACIT 0123456789 / . NO'),
    document.fonts.load(`400 112px ${serif}`, '0123456789'),
    document.fonts.load(`400 28px ${serif}`, s.photoTitle + s.place + (s.name || '') + fromLine + s.message),
    document.fonts.load(`400 44px ${serif}`, s.title),
  ]);
  await document.fonts.ready;

  // Logical 1080px vertical photography postcard rendered at 2x Retina.
  const width = 1080;
  const scale = 2;
  const margin = 64;
  const contentW = width - margin * 2;
  const output = document.createElement('canvas');
  const c = output.getContext('2d');
  if (!c) throw Error('无法生成图片');

  const font = (size: number, family = serif, weight = 400) => `${weight} ${size}px ${family}`;

  const wrapLines = (value: string, maxWidth: number, size: number, weight = 400) => {
    c.font = font(size, serif, weight);
    const units = localizedText(value).match(/[A-Za-z]+(?:['’-][A-Za-z]+)*\s*|.[，。！？；：、）》」』】”’…]*/gu) || [];
    const lines: string[] = [];
    let current = '';
    for (const unit of units) {
      if (current && c.measureText(current + unit).width > maxWidth) {
        lines.push(current.trimEnd());
        current = '';
      }
      current += unit;
    }
    if (current) lines.push(current.trimEnd());
    if (lines.length > 1 && lines.at(-1)!.length < 4) {
      const previous = lines.at(-2)!.match(/.[，。！？；：、）》」』】”’…]*/gu);
      if (previous) {
        while (lines.at(-1)!.length < 4 && previous.length > 1) {
          const next = previous.at(-1)! + lines.at(-1)!;
          if (c.measureText(next).width > maxWidth) break;
          lines[lines.length - 1] = previous.pop()! + lines.at(-1)!;
        }
        lines[lines.length - 2] = previous.join('');
      }
    }
    return lines;
  };

  const photoW = contentW;
  const photoH = Math.round(photoW * 2 / 3);
  const messageLines = wrapLines(s.message, contentW - 120, 30, 400);

  const qr: {size: number; bits: string} = JSON.parse(element.dataset.qr!);
  const cell = 4;
  const qrSize = (qr.size + 8) * cell;

  const headerY = 74;
  const headerLineY = 102;
  const photoY = 144;
  const captionY = photoY + photoH + 38;
  const bodyTopLineY = captionY + 46;
  const starY = bodyTopLineY + 64;
  const scoreY = starY + 114;
  const titleY = scoreY + 72;
  const msgStartY = titleY + 68;
  const msgLineH = 54;
  const bodyBottomLineY = msgStartY + (messageLines.length - 1) * msgLineH + 74;
  const footerH = Math.max(qrSize, 118);
  const footerTopY = bodyBottomLineY + 42;
  const height = footerTopY + footerH + 64;

  output.width = width * scale;
  output.height = height * scale;
  c.scale(scale, scale);

  // Warm ivory paper background + subtle paper grain
  c.fillStyle = paper;
  c.fillRect(0, 0, width, height);
  let seed = 29;
  c.fillStyle = '#2E2B2507';
  for (let i = 0; i < Math.round((width * height) / 42); i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const xx = seed % (width * 2);
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    c.fillRect(xx / 2, (seed % (height * 2)) / 2, 0.5, 0.5);
  }

  // Outer fine frame
  c.strokeStyle = 'rgba(46, 43, 37, 0.12)';
  c.lineWidth = 1.5;
  c.strokeRect(24, 24, width - 48, height - 48);

  const drawText = (
    value: string,
    x: number,
    y: number,
    size: number,
    color = ink,
    family = serif,
    weight = 400,
    align: CanvasTextAlign = 'left',
  ) => {
    c.font = font(size, family, weight);
    c.fillStyle = color;
    c.textAlign = align;
    c.fillText(localizedText(value), x, y);
    c.textAlign = 'left';
  };

  const drawRule = (y: number) => {
    c.beginPath();
    c.strokeStyle = hairline;
    c.lineWidth = 1.2;
    c.moveTo(margin, y);
    c.lineTo(width - margin, y);
    c.stroke();
  };

  // Top bar
  drawText('REVERIAN · TACIT', margin, headerY, 22, muted, mono, 400, 'left');
  drawText(`${s.timestamp} · ${s.id}`, width - margin, headerY, 21, muted, mono, 400, 'right');
  drawRule(headerLineY);

  // Clean 3:2 cover-cropped photograph
  const natW = s.image.naturalWidth;
  const natH = s.image.naturalHeight;
  const targetRatio = photoW / photoH;
  const imgRatio = natW / natH;
  let sx = 0, sy = 0, sw = natW, sh = natH;
  if (imgRatio > targetRatio) {
    sw = natH * targetRatio;
    sx = (natW - sw) / 2;
  } else {
    sh = natW / targetRatio;
    sy = (natH - sh) / 2;
  }
  c.save();
  c.beginPath();
  c.roundRect(margin, photoY, photoW, photoH, 4);
  c.clip();
  c.drawImage(s.image, sx, sy, sw, sh, margin, photoY, photoW, photoH);
  c.restore();

  // Photo caption
  drawText(s.photoTitle, margin, captionY, 25, '#4d483f', serif, 400, 'left');
  drawText(s.place, width - margin, captionY, 21, muted, mono, 400, 'right');

  // Center editorial score & message
  drawRule(bodyTopLineY);
  drawText('✦', width / 2, starY, 24, gold, serif, 400, 'center');

  const scoreStr = String(s.score);
  c.font = font(108, serif, 400);
  const scoreW = c.measureText(scoreStr).width;
  c.font = font(30, mono, 400);
  const totalW = c.measureText('/ 10').width;
  const pairStartX = width / 2 - (scoreW + 18 + totalW) / 2;
  drawText(scoreStr, pairStartX, scoreY, 108, accent, serif, 400, 'left');
  drawText('/ 10', pairStartX + scoreW + 18, scoreY - 4, 30, muted, mono, 400, 'left');

  drawText(s.title, width / 2, titleY, 44, ink, serif, 400, 'center');
  messageLines.forEach((lineStr, i) => {
    drawText(lineStr, width / 2, msgStartY + i * msgLineH, 30, '#46423a', serif, 400, 'center');
  });

  drawRule(bodyBottomLineY);

  // Footer: recipient, domain, signature, QR
  const domain = element.querySelector('[data-report-domain]')?.textContent?.trim() || 'reverian.cc';
  const qrX = width - margin - qrSize;
  const qrY = footerTopY + (footerH - qrSize) / 2;
  const textCenterY = footerTopY + footerH / 2;

  if (s.name) {
    drawText(`To ${s.name}`, margin, textCenterY - 12, 28, ink, serif, 400, 'left');
    drawText(`${localizedText(fromLine)}  ·  ${domain}`, margin, textCenterY + 30, 22, muted, serif, 400, 'left');
  } else {
    drawText(fromLine, margin, textCenterY - 10, 26, ink, serif, 400, 'left');
    drawText(domain, margin, textCenterY + 30, 22, accent, mono, 400, 'left');
  }

  c.fillStyle = paper;
  c.fillRect(qrX, qrY, qrSize, qrSize);
  c.fillStyle = '#36322B';
  [...qr.bits].forEach((v, i) => {
    if (v === '1') {
      c.fillRect(qrX + ((i % qr.size) + 4) * cell, qrY + (Math.floor(i / qr.size) + 4) * cell, cell, cell);
    }
  });

  return new Promise((resolve, reject) =>
    output.toBlob(blob => (blob ? resolve(blob) : reject(Error('图片导出失败'))), 'image/png'),
  );
}
