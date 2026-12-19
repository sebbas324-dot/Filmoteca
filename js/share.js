// =========================================================================
// FILMOTECA v1.0 — MÓDULO LAZY: TARJETAS PNG 1080PX (CLARO / OSCURO)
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

function canvasTrunc(ctx, text, maxW) {
  const s = String(text || '');
  if (ctx.measureText(s).width <= maxW) return s;
  let out = s;
  while (out.length > 1 && ctx.measureText(out + '…').width > maxW) out = out.slice(0, -1);
  return out + '…';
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
    setTimeout(() => finish(null), 1500);
    img.src = url;
  });
}

function getSharePal(theme = 'dark') {
  if (theme === 'light') {
    return {
      isLight: true,
      bg1: '#F2F4F7', bg2: '#E9EDF2',
      frame: 'rgba(15, 23, 28, 0.10)',
      card: '#FFFFFF', cardBorder: 'rgba(15, 23, 28, 0.09)',
      ink: '#121316', muted: '#5D646E',
      gold: '#B45309', accent: '#9F1239', track: 'rgba(15, 23, 28, 0.08)',
    };
  }
  return {
    isLight: false,
    bg1: '#0C0709', bg2: '#140B0F',
    frame: 'rgba(255, 255, 255, 0.11)',
    card: '#151215', cardBorder: 'rgba(255, 255, 255, 0.10)',
    ink: '#FFFFFF', muted: 'rgba(255, 255, 255, 0.64)',
    gold: '#FCD34D', accent: '#FB7185', track: 'rgba(255, 255, 255, 0.10)',
  };
}

function drawFilmotecaFooter(ctx, W, H, pal) {
  const cy = H - 70;
  ctx.save();
  ctx.font = '800 22px "Space Grotesk", "Manrope", sans-serif';
  ctx.fillStyle = pal.muted;
  ctx.textAlign = 'center';
  ctx.fillText('FILMOTECA', W / 2, cy + 8);
  const wTxt = ctx.measureText('FILMOTECA').width;
  ctx.strokeStyle = pal.frame;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(W / 2 - wTxt / 2 - 140, cy); ctx.lineTo(W / 2 - wTxt / 2 - 22, cy);
  ctx.moveTo(W / 2 + wTxt / 2 + 22, cy); ctx.lineTo(W / 2 + wTxt / 2 + 140, cy);
  ctx.stroke();
  ctx.restore();
}

function buildMoviePngCanvas(movie, img, theme = 'dark') {
  const pal = getSharePal(theme);
  const W = 1080;
  const hasNote = Boolean((movie.notes || '').trim());
  const H = hasNote ? 1240 : 1120;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Fondo
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, pal.bg1); bg.addColorStop(1, pal.bg2);
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

  canvasRoundRect(ctx, 36, 36, W - 72, H - 72, 42);
  ctx.strokeStyle = pal.frame; ctx.lineWidth = 2; ctx.stroke();

  // Portada 16:9
  const bx = 68, by = 72, bw = W - 136, bh = 520;
  ctx.save();
  canvasRoundRect(ctx, bx, by, bw, bh, 32);
  ctx.clip();

  const [g1, g2] = getPlaceholderGradient(movie.title);
  const pGrad = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
  pGrad.addColorStop(0, g1); pGrad.addColorStop(1, g2);
  ctx.fillStyle = pGrad; ctx.fillRect(bx, by, bw, bh);

  if (img) {
    const scale = Math.max(bw / img.width, bh / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    ctx.drawImage(img, bx + (bw - dw) / 2, by + (bh - dh) / 2, dw, dh);
  }

  const scGrad = ctx.createLinearGradient(0, by + 120, 0, by + bh);
  scGrad.addColorStop(0, 'rgba(0,0,0,0.08)');
  scGrad.addColorStop(1, 'rgba(10,6,8,0.92)');
  ctx.fillStyle = scGrad; ctx.fillRect(bx, by, bw, bh);

  // Riel superior cine
  const rail = ctx.createLinearGradient(bx, by, bx + bw, by);
  rail.addColorStop(0, '#E11D48'); rail.addColorStop(1, '#F59E0B');
  ctx.fillStyle = rail; ctx.fillRect(bx, by, bw, 9);
  ctx.restore();

  // Badge media arriba derecha
  if (movie.ratingAvg !== null) {
    canvasRoundRect(ctx, bx + bw - 196, by + 32, 164, 72, 22);
    ctx.fillStyle = isDoubleFive(movie) ? '#D97706' : 'rgba(12, 10, 12, 0.84)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.font = '800 38px "Space Grotesk", sans-serif';
    ctx.fillStyle = '#FFFBEB'; ctx.textAlign = 'center';
    ctx.fillText(`★ ${fmtScore(movie.ratingAvg)}`, bx + bw - 114, by + 81);
    ctx.textAlign = 'left';
  }

  // Título y metadatos en la parte inferior de la portada
  ctx.font = '800 54px "Space Grotesk", "Manrope", sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(canvasTrunc(ctx, movie.title, bw - 72), bx + 36, by + bh - 76);

  const metaLine = [
    movie.dateWatched ? formatDisplayDate(movie.dateWatched) : '',
    movie.place || '',
    movie.year || '',
    formatRuntime(movie.runtime),
  ].filter(Boolean).join('  ·  ');
  ctx.font = '600 24px "IBM Plex Mono", monospace';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.fillText(canvasTrunc(ctx, metaLine || 'Película vista', bw - 72), bx + 36, by + bh - 34);

  // Tarjetas de notas Sebas y Raquel
  const drawScoreRow = (y, pKey, val) => {
    const prof = profiles[pKey];
    canvasRoundRect(ctx, 68, y, W - 136, 128, 26);
    ctx.fillStyle = pal.card; ctx.fill();
    ctx.strokeStyle = pal.cardBorder; ctx.lineWidth = 1.6; ctx.stroke();

    ctx.beginPath();
    ctx.arc(134, y + 64, 32, 0, Math.PI * 2);
    ctx.fillStyle = prof.color; ctx.fill();
    ctx.font = '800 24px "Space Grotesk", sans-serif';
    ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'center';
    ctx.fillText(prof.initials, 134, y + 73);
    ctx.textAlign = 'left';

    ctx.font = '800 32px "Space Grotesk", sans-serif';
    ctx.fillStyle = pal.ink;
    ctx.fillText(prof.name, 188, y + 54);

    // Barra 0-5
    const pct = val !== null ? Math.max(0.04, val / 5) : 0;
    canvasRoundRect(ctx, 188, y + 74, 580, 14, 7);
    ctx.fillStyle = pal.track; ctx.fill();
    if (pct > 0) {
      canvasRoundRect(ctx, 188, y + 74, Math.round(580 * pct), 14, 7);
      ctx.fillStyle = prof.color; ctx.fill();
    }

    ctx.font = '800 46px "IBM Plex Mono", monospace';
    ctx.fillStyle = val !== null ? prof.color : pal.muted;
    ctx.textAlign = 'right';
    ctx.fillText(fmtScore(val), W - 104, y + 80);
    ctx.textAlign = 'left';
  };

  drawScoreRow(630, 'sebas', movie.ratingSebas);
  drawScoreRow(778, 'raquel', movie.ratingRaquel);

  // Tira de afinidad / veredicto
  const diff = getRatingDiff(movie);
  const verdict = isDoubleFive(movie)
    ? '★ OBRA MAESTRA UNÁNIME (5.0 / 5.0)'
    : (diff === 0 ? 'ACUERDO PERFECTO EN LA NOTA' : (diff !== null ? `DIFERENCIA DE OPINIÓN: Δ ${diff.toFixed(1)}` : 'PENDIENTE DE SEGUNDA NOTA'));
  ctx.font = '800 22px "IBM Plex Mono", monospace';
  ctx.fillStyle = isDoubleFive(movie) ? pal.gold : pal.muted;
  ctx.textAlign = 'center';
  ctx.fillText(verdict, W / 2, 962);
  ctx.textAlign = 'left';

  if (hasNote) {
    canvasRoundRect(ctx, 68, 994, W - 136, 108, 24);
    ctx.fillStyle = pal.card; ctx.fill();
    ctx.strokeStyle = pal.cardBorder; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.font = 'italic 600 26px "Manrope", sans-serif';
    ctx.fillStyle = pal.ink; ctx.textAlign = 'center';
    ctx.fillText(canvasTrunc(ctx, `"${movie.notes.trim()}"`, W - 200), W / 2, 1058);
    ctx.textAlign = 'left';
  }

  drawFilmotecaFooter(ctx, W, H, pal);
  return canvas;
}

function buildRecapPngCanvas(theme = 'dark') {
  const pal = getSharePal(theme);
  const st = computeCinemaStats();
  const W = 1080, H = 1320;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, pal.bg1); bg.addColorStop(1, pal.bg2);
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  canvasRoundRect(ctx, 36, 36, W - 72, H - 72, 42);
  ctx.strokeStyle = pal.frame; ctx.lineWidth = 2; ctx.stroke();

  // Header
  ctx.font = '800 22px "IBM Plex Mono", monospace';
  ctx.fillStyle = pal.gold;
  ctx.fillText('FILMOTECA · RESUMEN DE PAREJA', 74, 114);

  ctx.font = '800 56px "Space Grotesk", sans-serif';
  ctx.fillStyle = pal.ink;
  ctx.fillText(`${profiles.sebas.name} & ${profiles.raquel.name}`, 74, 184);

  ctx.font = '600 24px "Manrope", sans-serif';
  ctx.fillStyle = pal.muted;
  ctx.fillText(`${st.watched.length} películas vistas · Afinidad del ${st.affinityPct ?? 0}%`, 74, 226);

  // 4 KPIs
  const kpis = [
    { l: 'VISTAS', v: String(st.watched.length), c: '#E11D48' },
    { l: 'MEDIA', v: st.avgGlobal ? st.avgGlobal.toFixed(2) : '—', c: '#F59E0B' },
    { l: 'AFINIDAD', v: st.affinityPct !== null ? `${st.affinityPct}%` : '—', c: '#10B981' },
    { l: 'DOBLE 5.0', v: String(st.doubleFives.length), c: '#0284C7' },
  ];
  const kw = (W - 148 - 36) / 4;
  kpis.forEach((k, i) => {
    const x = 74 + i * (kw + 12), y = 274;
    canvasRoundRect(ctx, x, y, kw, 142, 22);
    ctx.fillStyle = pal.card; ctx.fill();
    ctx.strokeStyle = pal.cardBorder; ctx.lineWidth = 1.5; ctx.stroke();
    canvasRoundRect(ctx, x + 22, y + 18, 36, 5, 2.5);
    ctx.fillStyle = k.c; ctx.fill();
    ctx.font = '800 17px "IBM Plex Mono", monospace'; ctx.fillStyle = pal.muted;
    ctx.fillText(k.l, x + 22, y + 54);
    ctx.font = '800 44px "Space Grotesk", sans-serif'; ctx.fillStyle = pal.ink;
    ctx.fillText(k.v, x + 22, y + 112);
  });

  // Top 5 películas
  ctx.font = '800 22px "IBM Plex Mono", monospace';
  ctx.fillStyle = pal.muted;
  ctx.fillText('TOP 5 PELÍCULAS MEJOR VALORADAS', 74, 480);

  st.topRated.slice(0, 5).forEach((m, i) => {
    const ry = 508 + i * 96;
    canvasRoundRect(ctx, 74, ry, W - 148, 80, 20);
    ctx.fillStyle = pal.card; ctx.fill();
    ctx.strokeStyle = pal.cardBorder; ctx.lineWidth = 1.4; ctx.stroke();

    ctx.font = '800 24px "IBM Plex Mono", monospace';
    ctx.fillStyle = i < 3 ? pal.gold : pal.muted;
    ctx.fillText(`0${i + 1}`, 104, ry + 49);

    ctx.font = '800 28px "Space Grotesk", sans-serif';
    ctx.fillStyle = pal.ink;
    ctx.fillText(canvasTrunc(ctx, m.title, 540), 162, ry + 49);

    ctx.font = '700 22px "IBM Plex Mono", monospace';
    ctx.fillStyle = pal.muted; ctx.textAlign = 'right';
    ctx.fillText(`${profiles.sebas.initials} ${fmtScore(m.ratingSebas)} · ${profiles.raquel.initials} ${fmtScore(m.ratingRaquel)}`, W - 210, ry + 48);

    ctx.font = '800 30px "Space Grotesk", sans-serif';
    ctx.fillStyle = pal.gold;
    ctx.fillText(`★ ${fmtScore(m.ratingAvg)}`, W - 104, ry + 50);
    ctx.textAlign = 'left';
  });

  // Medias individuales
  const my = 1020;
  canvasRoundRect(ctx, 74, my, W - 148, 150, 26);
  ctx.fillStyle = pal.card; ctx.fill();
  ctx.strokeStyle = pal.cardBorder; ctx.lineWidth = 1.5; ctx.stroke();

  ctx.font = '800 20px "IBM Plex Mono", monospace'; ctx.fillStyle = pal.muted;
  ctx.fillText('MEDIA PERSONAL', 108, my + 44);

  ctx.font = '800 42px "Space Grotesk", sans-serif';
  ctx.fillStyle = profiles.sebas.color;
  ctx.fillText(`${profiles.sebas.name}: ${st.avgSebas ? st.avgSebas.toFixed(2) : '—'}`, 108, my + 110);

  ctx.textAlign = 'right';
  ctx.fillStyle = profiles.raquel.color;
  ctx.fillText(`${profiles.raquel.name}: ${st.avgRaquel ? st.avgRaquel.toFixed(2) : '—'}`, W - 108, my + 110);
  ctx.textAlign = 'left';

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

function openRecapPngModal() {
  let theme = document.documentElement.classList.contains('dark') ? 'dark' : 'light';
  const filename = `filmoteca_resumen_${todayISO()}.png`;

  const render = () => {
    const canvas = buildRecapPngCanvas(theme);
    const dataUrl = canvas.toDataURL('image/png');
    openModal({
      title: 'Resumen de Filmoteca (PNG)',
      subtitle: 'Alta resolución (1080px) lista para compartir',
      bodyHtml: `
        <div class="space-y-3">
          <div class="seg-rail grid-cols-2">
            <button type="button" data-sh-theme="light" class="seg-tab btn-tap ${theme === 'light' ? 'is-active' : ''}">Claro</button>
            <button type="button" data-sh-theme="dark" class="seg-tab btn-tap ${theme === 'dark' ? 'is-active' : ''}">Oscuro</button>
          </div>
          <div class="share-png-frame ${theme === 'light' ? 'is-light' : ''}">
            <img src="${dataUrl}" alt="Resumen PNG" class="w-full h-auto block" />
          </div>
        </div>
      `,
      actions: [
        { label: 'Descargar', keepOpen: true, onClick: () => shareOrDownloadPng(canvas, filename, 'Resumen Filmoteca', true) },
        { label: 'Compartir', className: 'btn-tap btn-primary-pro px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold', keepOpen: true, onClick: () => shareOrDownloadPng(canvas, filename, 'Resumen Filmoteca', false) },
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

window.openShareMoviePngModal = openShareMoviePngModal;
window.openRecapPngModal = openRecapPngModal;
