// =========================================================================
// FILMOTECA v1.7 — MÓDULO LAZY: TARJETAS PNG 1080PX & WRAPPED VISUAL HD
// =========================================================================
function canvasRoundRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawPlumpStar(ctx, cx, cy, outerR, fillCol) {
  const innerR = outerR * 0.385;
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? outerR : innerR;
    pts.push([cx + rad * Math.cos(a), cy + rad * Math.sin(a)]);
  }
  const lerp = (p1, p2, t) => [p1[0] + (p2[0] - p1[0]) * t, p1[1] + (p2[1] - p1[1]) * t];
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const prev = pts[(i + 9) % 10];
    const curr = pts[i];
    const next = pts[(i + 1) % 10];
    const t = i % 2 === 0 ? 0.08 : 0.04;
    const s = lerp(curr, prev, t);
    const e = lerp(curr, next, t);
    if (i === 0) ctx.moveTo(s[0], s[1]);
    else ctx.lineTo(s[0], s[1]);
    ctx.quadraticCurveTo(curr[0], curr[1], e[0], e[1]);
  }
  ctx.closePath();
  ctx.fillStyle = fillCol;
  ctx.fill();
  ctx.restore();
}


function canvasTrunc(ctx, text, maxW) {
  const s = String(text || '');
  if (ctx.measureText(s).width <= maxW) return s;
  let out = s;
  while (out.length > 1 && ctx.measureText(out + '…').width > maxW) out = out.slice(0, -1);
  return out + '…';
}

function canvasWrapLines(ctx, text, maxW, maxLines = 2) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];
  const lines = [];
  let cur = '';
  for (let i = 0; i < words.length; i++) {
    const test = cur ? `${cur} ${words[i]}` : words[i];
    if (ctx.measureText(test).width <= maxW) {
      cur = test;
    } else {
      if (cur) lines.push(cur);
      cur = words[i];
      if (lines.length === maxLines - 1) {
        const rest = words.slice(i).join(' ');
        lines.push(canvasTrunc(ctx, rest, maxW));
        return lines;
      }
    }
  }
  if (cur) lines.push(canvasTrunc(ctx, cur, maxW));
  return lines.slice(0, maxLines);
}

function loadCorsImage(url) {
  return new Promise((resolve) => {
    if (!url) { resolve(null); return; }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    let done = false;
    const finish = (v) => { if (!done) { done = true; resolve(v); } };
    img.onload = () => finish(img);
    img.onerror = () => finish(null);
    setTimeout(() => finish(null), 4000);
    // Evita que Safari devuelva una copia en caché sin cabeceras CORS
    const sep = url.includes('?') ? '&' : '?';
    img.src = url.startsWith('http') ? `${url}${sep}fm_cors=1` : url;
  });
}

function drawCoverImage(ctx, img, x, y, w, h, fallbackTitle = '') {
  const [g1, g2] = getPlaceholderGradient(fallbackTitle || 'Filmoteca');
  const pGrad = ctx.createLinearGradient(x, y, x + w, y + h);
  pGrad.addColorStop(0, g1);
  pGrad.addColorStop(1, g2);
  ctx.fillStyle = pGrad;
  ctx.fillRect(x, y, w, h);

  if (img && img.width && img.height) {
    const scale = Math.max(w / img.width, h / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  }
}

function getSharePal(theme = 'dark') {
  if (theme === 'light') {
    return {
      isLight: true,
      bg1: '#F4F5F7', bg2: '#E8ECF2',
      frame: 'rgba(15, 23, 28, 0.10)',
      card: '#FFFFFF', cardAlt: '#F6F7F9', cardBorder: 'rgba(15, 23, 28, 0.09)',
      ink: '#121316', muted: '#5D646E',
      gold: '#B45309', goldSoft: 'rgba(217, 119, 6, 0.14)',
      accent: '#9F1239', emerald: '#059669',
      track: 'rgba(15, 23, 28, 0.08)',
    };
  }
  return {
    isLight: false,
    bg1: '#0A0608', bg2: '#140A0E',
    frame: 'rgba(255, 255, 255, 0.11)',
    card: '#161114', cardAlt: '#1D1519', cardBorder: 'rgba(255, 255, 255, 0.10)',
    ink: '#FFFFFF', muted: 'rgba(255, 255, 255, 0.66)',
    gold: '#FCD34D', goldSoft: 'rgba(245, 158, 11, 0.18)',
    accent: '#FB7185', emerald: '#34D399',
    track: 'rgba(255, 255, 255, 0.11)',
  };
}

function drawFilmotecaFooter(ctx, W, H, pal) {
  const cy = H - 64;
  ctx.save();
  ctx.font = '800 21px "Space Grotesk", "Manrope", sans-serif';
  ctx.fillStyle = pal.muted;
  ctx.textAlign = 'center';
  const label = `FILMOTECA · ${profiles.sebas.name.toUpperCase()} & ${profiles.raquel.name.toUpperCase()}`;
  ctx.fillText(label, W / 2, cy + 7);
  const wTxt = ctx.measureText(label).width;
  ctx.strokeStyle = pal.frame;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(74, cy); ctx.lineTo(W / 2 - wTxt / 2 - 22, cy);
  ctx.moveTo(W / 2 + wTxt / 2 + 22, cy); ctx.lineTo(W - 74, cy);
  ctx.stroke();
  ctx.restore();
}

// =========================================================================
// TARJETA PNG INDIVIDUAL DE PELÍCULA
// =========================================================================
function buildMoviePngCanvas(movie, img, theme = 'dark') {
  const pal = getSharePal(theme);
  const W = 1080;
  const hasNote = Boolean((movie.notes || '').trim());
  const H = hasNote ? 1240 : 1120;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, pal.bg1); bg.addColorStop(1, pal.bg2);
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

  canvasRoundRect(ctx, 36, 36, W - 72, H - 72, 42);
  ctx.strokeStyle = pal.frame; ctx.lineWidth = 2; ctx.stroke();

  const bx = 68, by = 72, bw = W - 136, bh = 520;
  ctx.save();
  canvasRoundRect(ctx, bx, by, bw, bh, 32);
  ctx.clip();
  drawCoverImage(ctx, img, bx, by, bw, bh, movie.title);

  const grad = ctx.createLinearGradient(0, by + 160, 0, by + bh);
  grad.addColorStop(0, 'rgba(9,6,8,0.0)');
  grad.addColorStop(0.55, 'rgba(9,6,8,0.52)');
  grad.addColorStop(1, 'rgba(9,6,8,0.92)');
  ctx.fillStyle = grad; ctx.fillRect(bx, by, bw, bh);

  const hasAvg = movie.ratingAvg !== null;
  const avgNumTxt = hasAvg ? fmtScore(movie.ratingAvg) : 'POR VER';
  ctx.font = '800 32px "IBM Plex Mono", monospace';
  const numW = ctx.measureText(avgNumTxt).width;
  const tw = hasAvg ? (numW + 80) : (numW + 44);
  const pillX = bx + bw - tw - 28, pillY = by + 26;
  canvasRoundRect(ctx, pillX, pillY, tw, 58, 18);
  ctx.fillStyle = isDoubleFive(movie) ? '#D97706' : 'rgba(12,13,16,0.82)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(253,224,71,0.55)'; ctx.lineWidth = 2; ctx.stroke();
  if (hasAvg) {
    drawPlumpStar(ctx, pillX + 32, pillY + 29, 13, '#FFFBEB');
    ctx.fillStyle = '#FFFBEB';
    ctx.fillText(avgNumTxt, pillX + 54, pillY + 40);
  } else {
    ctx.fillStyle = '#FFFBEB'; ctx.textAlign = 'center';
    ctx.fillText(avgNumTxt, pillX + tw / 2, pillY + 40);
    ctx.textAlign = 'left';
  }

  ctx.font = '800 50px "Space Grotesk", "Manrope", sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(canvasTrunc(ctx, movie.title, bw - 56), bx + 32, by + bh - 68);

  ctx.font = '600 22px "IBM Plex Mono", monospace';
  ctx.fillStyle = 'rgba(255,255,255,0.78)';
  const metaLine = [movie.year || '', formatRuntime(movie.runtime), movie.dateWatched ? formatDisplayDate(movie.dateWatched) : '', movie.place || ''].filter(Boolean).join(' · ');
  ctx.fillText(canvasTrunc(ctx, metaLine, bw - 56), bx + 32, by + bh - 28);
  ctx.restore();

  const sy = by + bh + 34;
  canvasRoundRect(ctx, 68, sy, bw, 310, 30);
  ctx.fillStyle = pal.card; ctx.fill();
  ctx.strokeStyle = pal.cardBorder; ctx.lineWidth = 1.6; ctx.stroke();

  const drawVoterRow = (name, initials, color, score, rowY) => {
    ctx.beginPath();
    ctx.arc(124, rowY + 18, 28, 0, Math.PI * 2);
    ctx.fillStyle = color; ctx.fill();
    ctx.font = '800 22px "Space Grotesk", sans-serif';
    ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'center';
    ctx.fillText(initials, 124, rowY + 26);
    ctx.textAlign = 'left';

    ctx.font = '800 30px "Space Grotesk", sans-serif';
    ctx.fillStyle = pal.ink;
    ctx.fillText(name, 170, rowY + 28);

    ctx.font = '800 36px "IBM Plex Mono", monospace';
    ctx.fillStyle = score !== null ? color : pal.muted;
    ctx.textAlign = 'right';
    ctx.fillText(fmtScore(score), 68 + bw - 36, rowY + 29);
    ctx.textAlign = 'left';

    const tx = 100, ty = rowY + 58, twBar = bw - 68;
    canvasRoundRect(ctx, tx, ty, twBar, 14, 7);
    ctx.fillStyle = pal.track; ctx.fill();
    if (score !== null) {
      const fillW = Math.max(14, (score / 5) * twBar);
      canvasRoundRect(ctx, tx, ty, fillW, 14, 7);
      ctx.fillStyle = color; ctx.fill();
    }
  };

  drawVoterRow(profiles.sebas.name, profiles.sebas.initials, profiles.sebas.color, movie.ratingSebas, sy + 42);
  drawVoterRow(profiles.raquel.name, profiles.raquel.initials, profiles.raquel.color, movie.ratingRaquel, sy + 162);

  const diff = getRatingDiff(movie);
  if (diff !== null) {
    ctx.font = '700 20px "IBM Plex Mono", monospace';
    ctx.fillStyle = diff === 0 ? pal.emerald : pal.muted;
    ctx.textAlign = 'center';
    ctx.fillText(diff === 0 ? 'ACUERDO EXACTO EN LA PUNTUACIÓN' : `DIFERENCIA DE OPINIÓN: Δ ${diff.toFixed(1)}`, W / 2, sy + 284);
    ctx.textAlign = 'left';
  }

  if (hasNote) {
    const ny = sy + 336;
    canvasRoundRect(ctx, 68, ny, bw, 114, 24);
    ctx.fillStyle = pal.card; ctx.fill();
    ctx.strokeStyle = pal.cardBorder; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.font = 'italic 600 24px "Manrope", sans-serif';
    ctx.fillStyle = pal.muted;
    ctx.textAlign = 'center';
    ctx.fillText(canvasTrunc(ctx, `"${movie.notes.trim()}"`, bw - 72), W / 2, ny + 66);
    ctx.textAlign = 'left';
  }

  drawFilmotecaFooter(ctx, W, H, pal);
  return canvas;
}

// =========================================================================
// WRAPPED VISUAL HD (1080 × 1740) — BACKDROP #1 + 5 PÓSTERES + ANILLO + BENTO
// =========================================================================
function buildRecapPngCanvas(theme = 'dark', yearFilter = 'all', assets = {}) {
  const pal = getSharePal(theme);
  const yr = (yearFilter && yearFilter !== 'all') ? String(yearFilter) : 'all';
  const isWrapped = yr !== 'all';
  const st = typeof computeCinemaStats === 'function' ? computeCinemaStats('movie', yr) : {
    watched: [], avgGlobal: null, affinityPct: null, meanAbsDiff: null,
    exactMatches: [], doubleFives: [], totalHours: 0,
    topRated: [], avgSebas: null, avgRaquel: null, topGenres: [], studios: [],
    biggestClashes: [], hotTakes: { biggestHotTake: null }, rewatchCount: 0,
  };

  const W = 1080, H = 1740;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Lienzo base
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, pal.bg1); bg.addColorStop(1, pal.bg2);
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

  // Marco exterior elegante
  canvasRoundRect(ctx, 28, 28, W - 56, H - 56, 44);
  ctx.strokeStyle = pal.frame; ctx.lineWidth = 2; ctx.stroke();

  // ==================== 1. FULL-BLEED CINEMA HERO (y=28 .. 542) ====================
  const hx = 32, hy = 32, hw = W - 64, hh = 510;
  ctx.save();
  canvasRoundRect(ctx, hx, hy, hw, hh, 40);
  ctx.clip();

  const m1 = st.topRated[0] || null;
  drawCoverImage(ctx, assets.heroBackdrop, hx, hy, hw, hh, m1 ? m1.title : 'Filmoteca');

  // Viñeta cinematográfica rica (obsidiana + burdeos + dorado sutil)
  const hScrim = ctx.createLinearGradient(hx, hy, hx, hy + hh);
  hScrim.addColorStop(0, 'rgba(10, 5, 8, 0.72)');
  hScrim.addColorStop(0.45, 'rgba(18, 7, 13, 0.74)');
  hScrim.addColorStop(1, 'rgba(10, 6, 8, 0.96)');
  ctx.fillStyle = hScrim; ctx.fillRect(hx, hy, hw, hh);

  const glowL = ctx.createRadialGradient(hx + 120, hy + 80, 20, hx + 120, hy + 80, 460);
  glowL.addColorStop(0, 'rgba(225, 29, 72, 0.34)');
  glowL.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glowL; ctx.fillRect(hx, hy, hw, hh);

  const glowR = ctx.createRadialGradient(hx + hw - 120, hy + 140, 10, hx + hw - 120, hy + 140, 360);
  glowR.addColorStop(0, 'rgba(245, 158, 11, 0.28)');
  glowR.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glowR; ctx.fillRect(hx, hy, hw, hh);

  // Carril superior degradado
  const railGrad = ctx.createLinearGradient(hx, hy, hx + hw, hy);
  railGrad.addColorStop(0, '#E11D48');
  railGrad.addColorStop(0.55, '#F59E0B');
  railGrad.addColorStop(1, '#FDE047');
  ctx.fillStyle = railGrad; ctx.fillRect(hx, hy, hw, 7);

  // Badge superior izquierdo
  const badgeLabel = isWrapped ? `FILMOTECA · WRAPPED ${yr}` : 'FILMOTECA · RESUMEN HISTÓRICO';
  ctx.font = '800 20px "IBM Plex Mono", monospace';
  const bW = ctx.measureText(badgeLabel).width + 34;
  canvasRoundRect(ctx, 74, 78, bW, 42, 14);
  ctx.fillStyle = 'rgba(245, 158, 11, 0.20)'; ctx.fill();
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.45)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#FDE68A';
  ctx.fillText(badgeLabel, 91, 106);

  // Titular Pareja
  ctx.font = '800 62px "Space Grotesk", sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(canvasTrunc(ctx, `${profiles.sebas.name} & ${profiles.raquel.name}`, 640), 74, 198);

  ctx.font = '600 24px "Manrope", sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  const heroSub = [
    `${st.watched.length} películas`,
    st.totalHours > 0 ? `${st.totalHours}h de cine` : '',
    `${st.exactMatches ? st.exactMatches.length : 0} acuerdos exactos`,
  ].filter(Boolean).join(' · ');
  ctx.fillText(canvasTrunc(ctx, heroSub, 650), 74, 242);

  // Anillo Radial de Afinidad en la derecha del Hero
  const rx = 894, ry = 178, rRad = 78;
  ctx.beginPath();
  ctx.arc(rx, ry, rRad, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 13;
  ctx.stroke();

  const affPct = st.affinityPct !== null ? Math.max(0, Math.min(100, st.affinityPct)) : 0;
  const ringGrad = ctx.createLinearGradient(rx - rRad, ry - rRad, rx + rRad, ry + rRad);
  ringGrad.addColorStop(0, '#FB7185');
  ringGrad.addColorStop(0.55, '#F59E0B');
  ringGrad.addColorStop(1, '#FDE047');
  ctx.beginPath();
  ctx.arc(rx, ry, rRad, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * (affPct / 100)));
  ctx.strokeStyle = ringGrad;
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.font = '800 44px "Space Grotesk", sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(st.affinityPct !== null ? `${st.affinityPct}%` : '—', rx, ry + 11);
  ctx.font = '800 15px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#FDE68A';
  ctx.fillText('AFINIDAD', rx, ry + 36);
  if (st.meanAbsDiff !== null) {
    ctx.font = '700 17px "IBM Plex Mono", monospace';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.fillText(`Δ medio ${st.meanAbsDiff.toFixed(2)}`, rx, ry + 108);
  }
  ctx.textAlign = 'left';

  // 4 Glass KPI Tiles al pie del Hero
  const kpis = [
    { l: 'VISTAS', v: String(st.watched.length), c: '#FB7185' },
    { l: 'HORAS CINE', v: st.totalHours > 0 ? `${st.totalHours}h` : '—', c: '#38BDF8' },
    { l: 'NOTA MEDIA', v: st.avgGlobal ? st.avgGlobal.toFixed(2) : '—', c: '#FCD34D' },
    { l: 'DOBLE 5.0', v: String(st.doubleFives.length), c: '#34D399' },
  ];
  const kw = (944 - 36) / 4;
  kpis.forEach((k, i) => {
    const x = 68 + i * (kw + 12), y = 374;
    canvasRoundRect(ctx, x, y, kw, 132, 22);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.085)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)'; ctx.lineWidth = 1.4; ctx.stroke();
    canvasRoundRect(ctx, x + 22, y + 18, 34, 5, 2.5);
    ctx.fillStyle = k.c; ctx.fill();
    ctx.font = '800 16px "IBM Plex Mono", monospace'; ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillText(k.l, x + 22, y + 52);
    ctx.font = '800 42px "Space Grotesk", sans-serif'; ctx.fillStyle = '#FFFFFF';
    ctx.fillText(k.v, x + 22, y + 106);
  });
  ctx.restore();

  // ==================== 2. TOP 5 VISUAL CON PÓSTERES REALES (y=572 .. 1136) ====================
  ctx.font = '800 20px "IBM Plex Mono", monospace';
  ctx.fillStyle = pal.gold;
  const topHeader = isWrapped ? `TOP 5 DEL AÑO ${yr}` : 'TOP 5 HISTÓRICO';
  ctx.fillText(topHeader, 68, 594);
  const thW = ctx.measureText(topHeader).width;
  ctx.strokeStyle = pal.frame; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(68 + thW + 20, 587); ctx.lineTo(1012, 587); ctx.stroke();

  // #1 Spotlight Card
  if (m1) {
    const sx = 68, sy = 616, sw = 944, sh = 186;
    ctx.save();
    canvasRoundRect(ctx, sx, sy, sw, sh, 28);
    ctx.fillStyle = pal.card; ctx.fill();
    ctx.strokeStyle = pal.isLight ? 'rgba(217, 119, 6, 0.45)' : 'rgba(251, 191, 36, 0.45)';
    ctx.lineWidth = 2.2; ctx.stroke();

    // Póster #1 real
    ctx.save();
    canvasRoundRect(ctx, sx + 18, sy + 16, 102, 154, 15);
    ctx.clip();
    drawCoverImage(ctx, assets.topPosters?.[0], sx + 18, sy + 16, 102, 154, m1.title);
    ctx.restore();
    canvasRoundRect(ctx, sx + 18, sy + 16, 102, 154, 15);
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.60)'; ctx.lineWidth = 2; ctx.stroke();

    // Etiqueta #1
    const tag1 = isWrapped ? '#1 · PELÍCULA DEL AÑO' : '#1 · OBRA MAESTRA';
    ctx.font = '800 17px "IBM Plex Mono", monospace';
    const t1W = ctx.measureText(tag1).width + 26;
    canvasRoundRect(ctx, sx + 144, sy + 26, t1W, 34, 10);
    ctx.fillStyle = '#D97706'; ctx.fill();
    ctx.fillStyle = '#FFFBEB';
    ctx.fillText(tag1, sx + 157, sy + 49);

    ctx.font = '800 38px "Space Grotesk", sans-serif';
    ctx.fillStyle = pal.ink;
    ctx.fillText(canvasTrunc(ctx, m1.title, 580), sx + 144, sy + 110);

    ctx.font = '700 22px "IBM Plex Mono", monospace';
    ctx.fillStyle = pal.muted;
    ctx.fillText(`${profiles.sebas.name} ${fmtScore(m1.ratingSebas)}  ·  ${profiles.raquel.name} ${fmtScore(m1.ratingRaquel)}`, sx + 144, sy + 152);

    // Score Badge derecho
    const sc1Num = fmtScore(m1.ratingAvg);
    ctx.font = '800 36px "Space Grotesk", sans-serif';
    const sc1W = ctx.measureText(sc1Num).width + 84;
    const sc1X = sx + sw - sc1W - 24, sc1Y = sy + 56;
    canvasRoundRect(ctx, sc1X, sc1Y, sc1W, 74, 20);
    const gBtn = ctx.createLinearGradient(sc1X, sc1Y, sc1X + sc1W, sc1Y + 74);
    gBtn.addColorStop(0, '#B45309'); gBtn.addColorStop(1, '#F59E0B');
    ctx.fillStyle = gBtn; ctx.fill();
    drawPlumpStar(ctx, sc1X + 34, sc1Y + 37, 14, '#FFFBEB');
    ctx.fillStyle = '#FFFBEB';
    ctx.fillText(sc1Num, sc1X + 58, sc1Y + 50);
    ctx.restore();
  }

  // #2 a #5 Estantería de 4 Pósteres Reales
  const restTop = st.topRated.slice(1, 5);
  const pW = 222, pH = 312, pGap = 18.6;
  restTop.forEach((m, idx) => {
    const px = 68 + idx * (pW + pGap);
    const py = 824;
    ctx.save();
    canvasRoundRect(ctx, px, py, pW, pH, 22);
    ctx.clip();
    drawCoverImage(ctx, assets.topPosters?.[idx + 1], px, py, pW, pH, m.title);

    // Degradado inferior para legibilidad del título
    const pScrim = ctx.createLinearGradient(px, py + 120, px, py + pH);
    pScrim.addColorStop(0, 'rgba(9,6,8,0.0)');
    pScrim.addColorStop(0.58, 'rgba(9,6,8,0.58)');
    pScrim.addColorStop(1, 'rgba(9,6,8,0.94)');
    ctx.fillStyle = pScrim; ctx.fillRect(px, py, pW, pH);

    // Rank pill top-left
    canvasRoundRect(ctx, px + 12, py + 12, 48, 34, 10);
    ctx.fillStyle = 'rgba(12, 10, 12, 0.84)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.font = '800 18px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'center';
    ctx.fillText(`#${idx + 2}`, px + 36, py + 35);

    // Score pill top-right
    const sNum = fmtScore(m.ratingAvg);
    ctx.font = '800 17px "IBM Plex Mono", monospace';
    const sTw = ctx.measureText(sNum).width + 40;
    const spX = px + pW - sTw - 12, spY = py + 12;
    canvasRoundRect(ctx, spX, spY, sTw, 34, 10);
    ctx.fillStyle = isDoubleFive(m) ? '#D97706' : 'rgba(12, 10, 12, 0.84)'; ctx.fill();
    drawPlumpStar(ctx, spX + 16, spY + 17, 7.2, '#FFFBEB');
    ctx.fillStyle = '#FFFBEB';
    ctx.textAlign = 'left';
    ctx.fillText(sNum, spX + 28, spY + 23);
    ctx.textAlign = 'left';

    // Título (hasta 2 líneas)
    ctx.font = '800 22px "Space Grotesk", sans-serif';
    ctx.fillStyle = '#FFFFFF';
    const lines = canvasWrapLines(ctx, m.title, pW - 28, 2);
    const baseY = lines.length === 2 ? py + pH - 42 : py + pH - 22;
    lines.forEach((ln, li) => ctx.fillText(ln, px + 14, baseY + li * 25));
    ctx.restore();

    // Borde sutil sobre cada póster
    canvasRoundRect(ctx, px, py, pW, pH, 22);
    ctx.strokeStyle = isDoubleFive(m) ? 'rgba(245, 158, 11, 0.55)' : pal.cardBorder;
    ctx.lineWidth = isDoubleFive(m) ? 2 : 1.4;
    ctx.stroke();
  });

  // ==================== 3. BENTO EDITORIAL (y=1168 .. 1606) ====================
  const bw = 462, bGap = 20;

  // --- Row 1, Left: Medias Personales con barras ---
  const r1y = 1168, r1h = 196;
  canvasRoundRect(ctx, 68, r1y, bw, r1h, 26);
  ctx.fillStyle = pal.card; ctx.fill();
  ctx.strokeStyle = pal.cardBorder; ctx.lineWidth = 1.5; ctx.stroke();

  ctx.font = '800 17px "IBM Plex Mono", monospace';
  ctx.fillStyle = pal.gold;
  ctx.fillText('MEDIA PERSONAL', 94, r1y + 38);

  const drawMiniPerson = (prof, avgVal, rowY) => {
    ctx.beginPath(); ctx.arc(110, rowY + 10, 16, 0, Math.PI * 2);
    ctx.fillStyle = prof.color; ctx.fill();
    ctx.font = '800 13px "Space Grotesk", sans-serif';
    ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'center';
    ctx.fillText(prof.initials, 110, rowY + 15); ctx.textAlign = 'left';

    ctx.font = '800 22px "Space Grotesk", sans-serif';
    ctx.fillStyle = pal.ink;
    ctx.fillText(prof.name, 138, rowY + 17);

    ctx.font = '800 26px "IBM Plex Mono", monospace';
    ctx.fillStyle = avgVal !== null ? prof.color : pal.muted;
    ctx.textAlign = 'right';
    ctx.fillText(avgVal !== null ? avgVal.toFixed(2) : '—', 68 + bw - 26, rowY + 18);
    ctx.textAlign = 'left';

    canvasRoundRect(ctx, 94, rowY + 32, bw - 52, 9, 4.5);
    ctx.fillStyle = pal.track; ctx.fill();
    if (avgVal !== null) {
      canvasRoundRect(ctx, 94, rowY + 32, Math.max(12, (avgVal / 5) * (bw - 52)), 9, 4.5);
      ctx.fillStyle = prof.color; ctx.fill();
    }
  };
  drawMiniPerson(profiles.sebas, st.avgSebas, r1y + 68);
  drawMiniPerson(profiles.raquel, st.avgRaquel, r1y + 132);

  // --- Row 1, Right: ADN Cinéfilo ---
  const r1rx = 68 + bw + bGap;
  canvasRoundRect(ctx, r1rx, r1y, bw, r1h, 26);
  ctx.fillStyle = pal.card; ctx.fill();
  ctx.strokeStyle = pal.cardBorder; ctx.lineWidth = 1.5; ctx.stroke();

  ctx.font = '800 17px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#0284C7';
  ctx.fillText('ADN CINÉFILO', r1rx + 26, r1y + 38);

  const adnRows = [
    { k: 'GÉNERO #1', v: st.topGenres[0] ? `${st.topGenres[0][0]} (${st.topGenres[0][1]})` : 'Variado', c: '#E11D48' },
    { k: 'ESTUDIO #1', v: st.studios[0] ? `${st.studios[0].name} (${st.studios[0].count})` : 'Varios estudios', c: '#F59E0B' },
    { k: 'ACUERDOS', v: `${st.exactMatches ? st.exactMatches.length : 0} notas clavadas`, c: '#10B981' },
  ];
  adnRows.forEach((row, ri) => {
    const ryRow = r1y + 78 + ri * 42;
    ctx.beginPath(); ctx.arc(r1rx + 32, ryRow - 6, 5, 0, Math.PI * 2);
    ctx.fillStyle = row.c; ctx.fill();
    ctx.font = '700 16px "IBM Plex Mono", monospace';
    ctx.fillStyle = pal.muted;
    ctx.fillText(row.k, r1rx + 48, ryRow);
    ctx.font = '800 21px "Space Grotesk", sans-serif';
    ctx.fillStyle = pal.ink; ctx.textAlign = 'right';
    ctx.fillText(canvasTrunc(ctx, row.v, 226), r1rx + bw - 26, ryRow);
    ctx.textAlign = 'left';
  });

  // --- Row 2: Tarjetas Visuales con Mini-Póster (Polémica + Hot Take) ---
  const r2y = 1384, r2h = 222;
  const drawVisualSpotlightCard = (x, tag, tagCol, movie, posterImg, badgeTxt, badgeBg, badgeFg, subLine) => {
    canvasRoundRect(ctx, x, r2y, bw, r2h, 26);
    ctx.fillStyle = pal.card; ctx.fill();
    ctx.strokeStyle = pal.cardBorder; ctx.lineWidth = 1.5; ctx.stroke();

    ctx.font = '800 16px "IBM Plex Mono", monospace';
    ctx.fillStyle = tagCol;
    ctx.fillText(tag, x + 24, r2y + 38);

    // Mini póster real (w=92, h=138)
    const mx = x + 24, my = r2y + 58, mw = 92, mh = 138;
    ctx.save();
    canvasRoundRect(ctx, mx, my, mw, mh, 14);
    ctx.clip();
    drawCoverImage(ctx, posterImg, mx, my, mw, mh, movie ? movie.title : tag);
    ctx.restore();
    canvasRoundRect(ctx, mx, my, mw, mh, 14);
    ctx.strokeStyle = pal.cardBorder; ctx.lineWidth = 1.4; ctx.stroke();

    // Texto a la derecha del mini-póster
    const tx = mx + mw + 20;
    const maxTw = bw - (tx - x) - 22;

    // Pill delta
    ctx.font = '800 20px "IBM Plex Mono", monospace';
    const bwPill = ctx.measureText(badgeTxt).width + 26;
    canvasRoundRect(ctx, tx, my + 2, bwPill, 34, 10);
    ctx.fillStyle = badgeBg; ctx.fill();
    ctx.fillStyle = badgeFg;
    ctx.fillText(badgeTxt, tx + 13, my + 25);

    ctx.font = '800 25px "Space Grotesk", sans-serif';
    ctx.fillStyle = pal.ink;
    const titleLines = canvasWrapLines(ctx, movie ? movie.title : 'Sin datos aún', maxTw, 2);
    titleLines.forEach((ln, li) => ctx.fillText(ln, tx, my + 72 + li * 29));

    ctx.font = '700 17px "IBM Plex Mono", monospace';
    ctx.fillStyle = pal.muted;
    ctx.fillText(canvasTrunc(ctx, subLine, maxTw), tx, my + 134);
  };

  const clash = st.biggestClashes[0] || null;
  drawVisualSpotlightCard(
    68,
    'MAYOR POLÉMICA',
    '#E11D48',
    clash ? clash.movie : null,
    assets.clashPoster,
    clash ? `Δ ${clash.diff.toFixed(1)}` : 'Δ 0.0',
    pal.isLight ? 'rgba(225,29,72,0.12)' : 'rgba(244,63,94,0.22)',
    pal.isLight ? '#BE123C' : '#FDA4AF',
    clash ? `${profiles.sebas.initials} ${fmtScore(clash.movie.ratingSebas)} vs ${profiles.raquel.initials} ${fmtScore(clash.movie.ratingRaquel)}` : 'Acuerdo casi total'
  );

  const ht = st.hotTakes?.biggestHotTake || null;
  const htPos = ht && ht.delta >= 0;
  drawVisualSpotlightCard(
    68 + bw + bGap,
    'MAYOR HOT TAKE VS TMDB',
    htPos ? '#059669' : '#E11D48',
    ht ? ht.movie : (st.doubleFives[0] || null),
    assets.hotTakePoster,
    ht ? (ht.delta > 0 ? `+${ht.delta.toFixed(1)}` : ht.delta.toFixed(1)) : '5.0 / 5',
    htPos ? (pal.isLight ? 'rgba(5,150,105,0.14)' : 'rgba(52,211,153,0.20)') : (pal.isLight ? 'rgba(225,29,72,0.12)' : 'rgba(244,63,94,0.22)'),
    htPos ? (pal.isLight ? '#047857' : '#6EE7B7') : (pal.isLight ? '#BE123C' : '#FDA4AF'),
    ht ? `Vosotros ${ht.yours.toFixed(1)} · Mundo ${ht.world.toFixed(1)}` : `${st.doubleFives.length} dobles 5.0`
  );

  drawFilmotecaFooter(ctx, W, H, pal);
  return canvas;
}

async function shareOrDownloadPng(canvas, filename, title, forceDownload = false) {
  return new Promise((resolve) => {
    canvas.toBlob(async (blob) => {
      if (!blob) { showToast('Error generando PNG', 'danger'); resolve(false); return; }
      const file = new File([blob], filename, { type: 'image/png' });
      if (!forceDownload && navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ title, files: [file] }); resolve(true); return; }
        catch (err) { if (err?.name === 'AbortError') { resolve(false); return; } }
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = filename; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      showToast('Tarjeta PNG descargada', 'success');
      resolve(true);
    }, 'image/png');
  });
}

async function openShareMoviePngModal(movieId) {
  const m = movies.find((x) => x.id === movieId);
  if (!m) return;
  if (getMovieVoteState(m).isHiddenForMe) {
    showToast('Puntúa primero para revelar y generar la tarjeta PNG', 'gold');
    openMovieDetailModal(movieId);
    return;
  }
  let theme = document.documentElement.classList.contains('dark') ? 'dark' : 'light';
  const img = await loadCorsImage(m.backdropUrl || m.posterUrl);
  const safeSlug = normStr(m.title).replace(/[^a-z0-9]+/g, '_') || 'pelicula';
  const filename = `filmoteca_${safeSlug}.png`;

  const render = () => {
    const canvas = buildMoviePngCanvas(m, img, theme);
    const dataUrl = canvas.toDataURL('image/png');
    openModal({
      title: 'Tarjeta de Película (PNG)',
      subtitle: `${m.title} · 1080px HD`,
      bodyHtml: `
        <div class="space-y-3">
          <div class="seg-rail grid-cols-2">
            <button type="button" data-sh-theme="light" class="seg-tab btn-tap ${theme === 'light' ? 'is-active' : ''}">Claro</button>
            <button type="button" data-sh-theme="dark" class="seg-tab btn-tap ${theme === 'dark' ? 'is-active' : ''}">Oscuro</button>
          </div>
          <div class="share-png-frame ${theme === 'light' ? 'is-light' : ''}">
            <img src="${dataUrl}" alt="Tarjeta PNG" class="w-full h-auto block" />
          </div>
        </div>
      `,
      actions: [
        { label: 'Descargar', keepOpen: true, onClick: () => shareOrDownloadPng(canvas, filename, m.title, true) },
        { label: 'Compartir', className: 'btn-tap btn-primary-pro px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold', keepOpen: true, onClick: () => shareOrDownloadPng(canvas, filename, m.title, false) },
      ],
    });
    document.getElementById('modal-body').onclick = (e) => {
      const b = e.target.closest('[data-sh-theme]');
      if (!b) return;
      theme = b.dataset.shTheme === 'light' ? 'light' : 'dark';
      render();
    };
  };
  render();
}

async function preloadWrappedAssets(yearFilter = 'all') {
  const yr = (yearFilter && yearFilter !== 'all') ? String(yearFilter) : 'all';
  const st = typeof computeCinemaStats === 'function' ? computeCinemaStats('movie', yr) : { topRated: [], biggestClashes: [], hotTakes: {}, doubleFives: [] };
  const top5 = (st.topRated || []).slice(0, 5);
  const heroUrl = top5[0] ? (top5[0].backdropUrl || top5[0].posterUrl || '') : '';
  const clashUrl = st.biggestClashes?.[0]?.movie?.posterUrl || '';
  const htMovie = st.hotTakes?.biggestHotTake?.movie || st.doubleFives?.[0] || null;
  const htUrl = htMovie?.posterUrl || '';

  const [heroBackdrop, clashPoster, hotTakePoster, ...topPosters] = await Promise.all([
    loadCorsImage(heroUrl),
    loadCorsImage(clashUrl),
    loadCorsImage(htUrl),
    ...top5.map((m) => loadCorsImage(m.posterUrl || m.backdropUrl || '')),
  ]);

  return { heroBackdrop, clashPoster, hotTakePoster, topPosters };
}

async function openRecapPngModal(initialYear = '') {
  let theme = document.documentElement.classList.contains('dark') ? 'dark' : 'light';
  const availYears = typeof getAvailableWatchedYears === 'function' ? getAvailableWatchedYears('movie') : [];
  let yearFilter = (initialYear && initialYear !== 'all' && availYears.includes(String(initialYear)))
    ? String(initialYear)
    : (uiState.statsYear && uiState.statsYear !== 'all' && availYears.includes(String(uiState.statsYear)) ? String(uiState.statsYear) : 'all');

  const assetsCache = new Map();

  const renderLoading = () => {
    openModal({
      title: yearFilter !== 'all' ? `Wrapped ${yearFilter} (PNG)` : 'Resumen Histórico (PNG)',
      subtitle: 'Componiendo pósteres en 1080px HD...',
      bodyHtml: `
        <div class="p-8 text-center space-y-2.5">
          <div class="inline-flex w-9 h-9 rounded-full items-center justify-center bg-surfaceAlt border text-crimson spin-fast mx-auto">
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>
          </div>
          <div class="font-display text-sm font-extrabold text-ink">Cargando tus portadas reales...</div>
          <p class="text-[11px] text-inkMuted">Preparando tu tarjeta visual en alta definición</p>
        </div>
      `,
      actions: [{ label: 'Cerrar' }],
    });
  };

  const render = async () => {
    let assets = assetsCache.get(yearFilter);
    if (!assets) {
      renderLoading();
      assets = await preloadWrappedAssets(yearFilter);
      assetsCache.set(yearFilter, assets);
    }

    const canvas = buildRecapPngCanvas(theme, yearFilter, assets);
    const dataUrl = canvas.toDataURL('image/png');
    const filename = yearFilter !== 'all'
      ? `filmoteca_wrapped_${yearFilter}.png`
      : `filmoteca_resumen_${todayISO()}.png`;

    openModal({
      title: yearFilter !== 'all' ? `Wrapped ${yearFilter} (PNG)` : 'Resumen Histórico (PNG)',
      subtitle: 'Pósteres reales · 1080px HD lista para Stories',
      bodyHtml: `
        <div class="space-y-3">
          ${availYears.length > 0 ? `
            <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              <button type="button" data-sh-year="all" class="btn-tap chip-pill ${yearFilter === 'all' ? 'is-active' : ''}">Histórico</button>
              ${availYears.map((yr) => `
                <button type="button" data-sh-year="${yr}" class="btn-tap chip-pill is-gold ${yearFilter === yr ? 'is-active' : ''}">Wrapped ${yr}</button>
              `).join('')}
            </div>
          ` : ''}
          <div class="seg-rail grid-cols-2">
            <button type="button" data-sh-theme="dark" class="seg-tab btn-tap ${theme === 'dark' ? 'is-active' : ''}">Oscuro Cine</button>
            <button type="button" data-sh-theme="light" class="seg-tab btn-tap ${theme === 'light' ? 'is-active' : ''}">Editorial Claro</button>
          </div>
          <div class="share-png-frame ${theme === 'light' ? 'is-light' : ''}">
            <img src="${dataUrl}" alt="Wrapped PNG" class="w-full h-auto block" />
          </div>
        </div>
      `,
      actions: [
        { label: 'Descargar', keepOpen: true, onClick: () => shareOrDownloadPng(canvas, filename, 'Filmoteca Wrapped', true) },
        { label: 'Compartir', className: 'btn-tap btn-primary-pro px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold', keepOpen: true, onClick: () => shareOrDownloadPng(canvas, filename, 'Filmoteca Wrapped', false) },
      ],
    });
    document.getElementById('modal-body').onclick = (e) => {
      const yBtn = e.target.closest('[data-sh-year]');
      if (yBtn) {
        yearFilter = yBtn.dataset.shYear || 'all';
        render();
        return;
      }
      const b = e.target.closest('[data-sh-theme]');
      if (!b) return;
      theme = b.dataset.shTheme === 'light' ? 'light' : 'dark';
      render();
    };
  };

  await render();
}

window.openShareMoviePngModal = openShareMoviePngModal;
window.openRecapPngModal = openRecapPngModal;
