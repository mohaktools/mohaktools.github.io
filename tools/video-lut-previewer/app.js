(() => {
  "use strict";

  const $ = id => document.getElementById(`vlp-${id}`);
  const canvas = $("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const mediaInput = $("media");
  const presetSelect = $("preset");
  const cubeInput = $("cube");
  const lutNameEl = $("lut-name");
  const intensityInput = $("intensity");
  const intensityLabel = $("intensity-label");
  const splitInput = $("split");
  const splitLabel = $("split-label");
  const snapshotBtn = $("snapshot");
  const resetBtn = $("reset");
  const statusEl = $("status");
  const transportEl = $("transport");
  const playBtn = $("play");
  const seekInput = $("seek");
  const timeEl = $("time");

  let mode = "none"; // "none" | "image" | "video"
  let bitmap = null;
  let videoEl = null;
  let videoUrl = "";
  let rafId = 0;
  let customLut = null; // { title, size, data: Float32Array, min: [r,g,b], max: [r,g,b] }

  const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);

  function fmtTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return "0:00";
    const s = Math.floor(sec);
    const m = Math.floor(s / 60);
    return `${m}:${String(s % 60).padStart(2, "0")}`;
  }

  function drawPlaceholder() {
    canvas.width = 960;
    canvas.height = 540;
    const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    grad.addColorStop(0, "#1e293b");
    grad.addColorStop(1, "#0f172a");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle color bars to hint at LUT grading
    const bars = ["#2563eb", "#0ea5e9", "#14b8a6", "#eab308", "#f97316", "#ef4444"];
    const barW = 54;
    const startX = (canvas.width - bars.length * barW) / 2;
    bars.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.fillRect(startX + i * barW, 210, barW, 10);
    });

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "700 26px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Load a video or photo to preview LUTs", canvas.width / 2, 266);
    ctx.fillStyle = "#94a3b8";
    ctx.font = "500 16px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.fillText("Supports built-in cinematic looks and custom .cube 3D LUT files", canvas.width / 2, 300);
  }

  function parseCube(text, fallbackName) {
    const lines = text.split(/\r?\n/);
    let size = 0;
    let title = fallbackName;
    let min = [0, 0, 0];
    let max = [1, 1, 1];
    const values = [];

    for (const raw of lines) {
      const line = raw.trim();
      if (!line || line.startsWith("#")) continue;
      const upper = line.toUpperCase();
      if (upper.startsWith("TITLE")) {
        const m = line.match(/TITLE\s+"?([^"]+)"?/i);
        if (m) title = m[1].trim();
        continue;
      }
      if (upper.startsWith("LUT_3D_SIZE")) {
        const parts = line.split(/\s+/);
        size = parseInt(parts[1], 10);
        continue;
      }
      if (upper.startsWith("DOMAIN_MIN")) {
        const p = line.split(/\s+/).slice(1).map(Number);
        if (p.length === 3 && p.every(Number.isFinite)) min = p;
        continue;
      }
      if (upper.startsWith("DOMAIN_MAX")) {
        const p = line.split(/\s+/).slice(1).map(Number);
        if (p.length === 3 && p.every(Number.isFinite)) max = p;
        continue;
      }
      if (/^[A-Z_]/i.test(line)) continue;
      const parts = line.split(/\s+/);
      if (parts.length >= 3) {
        const r = Number(parts[0]);
        const g = Number(parts[1]);
        const b = Number(parts[2]);
        if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
          values.push(r, g, b);
        }
      }
    }

    if (!size || size < 2 || size > 128) {
      throw new Error("Invalid or missing LUT_3D_SIZE in .cube file.");
    }
    const expected = size * size * size * 3;
    if (values.length < expected) {
      throw new Error(`Expected ${size}³ (${size * size * size}) RGB entries, found ${Math.floor(values.length / 3)}.`);
    }

    return {
      title,
      size,
      min,
      max,
      data: new Float32Array(values.slice(0, expected))
    };
  }

  function sampleLut3D(lut, r, g, b) {
    const { size, data, min, max } = lut;
    const rn = clamp01((r - min[0]) / (max[0] - min[0] || 1)) * (size - 1);
    const gn = clamp01((g - min[1]) / (max[1] - min[1] || 1)) * (size - 1);
    const bn = clamp01((b - min[2]) / (max[2] - min[2] || 1)) * (size - 1);

    const r0 = Math.floor(rn), r1 = Math.min(size - 1, r0 + 1), fr = rn - r0;
    const g0 = Math.floor(gn), g1 = Math.min(size - 1, g0 + 1), fg = gn - g0;
    const b0 = Math.floor(bn), b1 = Math.min(size - 1, b0 + 1), fb = bn - b0;

    const s2 = size * size;
    const idx = (ri, gi, bi) => (bi * s2 + gi * size + ri) * 3;
    const lerp = (a, c, t) => a + (c - a) * t;

    const i000 = idx(r0, g0, b0), i100 = idx(r1, g0, b0);
    const i010 = idx(r0, g1, b0), i110 = idx(r1, g1, b0);
    const i001 = idx(r0, g0, b1), i101 = idx(r1, g0, b1);
    const i011 = idx(r0, g1, b1), i111 = idx(r1, g1, b1);

    const out = [0, 0, 0];
    for (let ch = 0; ch < 3; ch += 1) {
      const c00 = lerp(data[i000 + ch], data[i100 + ch], fr);
      const c10 = lerp(data[i010 + ch], data[i110 + ch], fr);
      const c01 = lerp(data[i001 + ch], data[i101 + ch], fr);
      const c11 = lerp(data[i011 + ch], data[i111 + ch], fr);
      const c0 = lerp(c00, c10, fg);
      const c1 = lerp(c01, c11, fg);
      out[ch] = clamp01(lerp(c0, c1, fb));
    }
    return out;
  }

  function applyPreset(preset, r, g, b) {
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    switch (preset) {
      case "teal-orange": {
        const sh = (1 - lum) * (1 - lum);
        const hi = lum * lum;
        const nr = r - 0.14 * sh + 0.16 * hi;
        const ng = g + 0.04 * sh + 0.04 * hi;
        const nb = b + 0.16 * sh - 0.13 * hi;
        return [
          clamp01((nr - 0.5) * 1.12 + 0.5),
          clamp01((ng - 0.5) * 1.06 + 0.5),
          clamp01((nb - 0.5) * 1.10 + 0.5)
        ];
      }
      case "warm-film": {
        const lift = 0.035;
        return [
          clamp01(lift + Math.pow(r, 0.94) * 1.02),
          clamp01(lift * 0.8 + Math.pow(g, 0.98) * 0.97),
          clamp01(lift * 0.6 + Math.pow(b, 1.06) * 0.88)
        ];
      }
      case "cool-slate": {
        const mr = lum * 0.22 + r * 0.78;
        const mg = lum * 0.16 + g * 0.84;
        const mb = lum * 0.10 + b * 0.90;
        return [
          clamp01(mr * 0.92),
          clamp01(mg * 0.98 + 0.01),
          clamp01(mb * 1.08 + 0.03)
        ];
      }
      case "moody-matte": {
        const c = x => clamp01(0.06 + ((x - 0.5) * 0.88 + 0.5) * 0.9);
        const sr = lum * 0.28 + r * 0.72;
        const sg = lum * 0.28 + g * 0.72;
        const sb = lum * 0.28 + b * 0.72;
        return [c(sr * 0.97), c(sg * 0.98), c(sb * 1.02)];
      }
      case "mono": {
        const m = clamp01((lum - 0.5) * 1.2 + 0.5);
        return [m, m, m];
      }
      case "vibrant": {
        const boost = 1.38;
        const nr = clamp01(lum + (r - lum) * boost);
        const ng = clamp01(lum + (g - lum) * boost);
        const nb = clamp01(lum + (b - lum) * boost);
        return [
          clamp01((nr - 0.5) * 1.08 + 0.5),
          clamp01((ng - 0.5) * 1.08 + 0.5),
          clamp01((nb - 0.5) * 1.08 + 0.5)
        ];
      }
      case "golden": {
        const hi = Math.pow(lum, 0.85);
        return [
          clamp01(r * 1.08 + 0.06 * hi),
          clamp01(g * 1.01 + 0.03 * hi),
          clamp01(b * 0.82)
        ];
      }
      default:
        return [r, g, b];
    }
  }

  function renderFrame({ includeSplit = true } = {}) {
    const source = mode === "image" ? bitmap : mode === "video" ? videoEl : null;
    if (!source) return false;
    const srcW = mode === "image" ? bitmap.width : videoEl.videoWidth;
    const srcH = mode === "image" ? bitmap.height : videoEl.videoHeight;
    if (!srcW || !srcH) return false;

    const maxW = 1280;
    const scale = Math.min(1, maxW / srcW);
    const w = Math.max(1, Math.round(srcW * scale));
    const h = Math.max(1, Math.round(srcH * scale));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    ctx.drawImage(source, 0, 0, w, h);

    const preset = presetSelect.value;
    const intensity = Number(intensityInput.value) / 100;
    const splitPct = Number(splitInput.value) / 100;
    const splitX = includeSplit ? Math.round(w * splitPct) : 0;

    if (intensity > 0 && (preset !== "none")) {
      const img = ctx.getImageData(0, 0, w, h);
      const data = img.data;
      const useCustom = preset === "custom" && customLut;

      for (let y = 0; y < h; y += 1) {
        const rowStart = y * w * 4;
        for (let x = splitX; x < w; x += 1) {
          const i = rowStart + x * 4;
          const r = data[i] / 255;
          const g = data[i + 1] / 255;
          const b = data[i + 2] / 255;
          const [tr, tg, tb] = useCustom ? sampleLut3D(customLut, r, g, b) : applyPreset(preset, r, g, b);
          data[i] = Math.round((r + (tr - r) * intensity) * 255);
          data[i + 1] = Math.round((g + (tg - g) * intensity) * 255);
          data[i + 2] = Math.round((b + (tb - b) * intensity) * 255);
        }
      }
      ctx.putImageData(img, 0, 0);
    }

    if (includeSplit && splitPct > 0 && splitPct < 1) {
      ctx.save();
      ctx.strokeStyle = "rgba(255,255,255,0.92)";
      ctx.lineWidth = Math.max(2, Math.round(w / 480));
      ctx.beginPath();
      ctx.moveTo(splitX, 0);
      ctx.lineTo(splitX, h);
      ctx.stroke();

      const drawTag = (label, x, align) => {
        ctx.font = `700 ${Math.max(12, Math.round(w / 72))}px system-ui, -apple-system, sans-serif`;
        const padX = 10;
        const padY = 6;
        const tw = ctx.measureText(label).width;
        const bx = align === "left" ? x : x - tw - padX * 2;
        const by = 14;
        ctx.fillStyle = "rgba(15,23,42,0.7)";
        ctx.fillRect(bx, by, tw + padX * 2, 26 + (padY - 4));
        ctx.fillStyle = "#ffffff";
        ctx.textBaseline = "middle";
        ctx.textAlign = "left";
        ctx.fillText(label, bx + padX, by + 14);
      };
      if (splitX > 90) drawTag("BEFORE", 14, "left");
      if (w - splitX > 90) drawTag("AFTER", w - 14, "right");
      ctx.restore();
    }

    return true;
  }

  function stopLoop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function videoLoop() {
    if (mode !== "video" || !videoEl || videoEl.paused || videoEl.ended) {
      stopLoop();
      return;
    }
    renderFrame();
    seekInput.value = String(videoEl.currentTime);
    timeEl.textContent = `${fmtTime(videoEl.currentTime)} / ${fmtTime(videoEl.duration)}`;
    rafId = requestAnimationFrame(videoLoop);
  }

  function cleanupMedia() {
    stopLoop();
    if (bitmap?.close) {
      bitmap.close();
      bitmap = null;
    }
    if (videoEl) {
      videoEl.pause();
      videoEl.removeAttribute("src");
      videoEl.load();
    }
    if (videoUrl) {
      URL.revokeObjectURL(videoUrl);
      videoUrl = "";
    }
  }

  mediaInput.addEventListener("change", async () => {
    const file = mediaInput.files?.[0];
    if (!file) return;
    cleanupMedia();

    if (file.type.startsWith("image/")) {
      try {
        bitmap = await createImageBitmap(file);
        mode = "image";
        transportEl.hidden = true;
        snapshotBtn.disabled = false;
        statusEl.textContent = `${file.name} · ${bitmap.width} × ${bitmap.height}`;
        renderFrame();
      } catch (_) {
        mode = "none";
        snapshotBtn.disabled = true;
        statusEl.textContent = "Could not decode this image file.";
      }
      return;
    }

    if (file.type.startsWith("video/")) {
      if (!videoEl) {
        videoEl = document.createElement("video");
        videoEl.muted = true;
        videoEl.playsInline = true;
        videoEl.preload = "metadata";
        videoEl.loop = true;
        videoEl.addEventListener("seeked", () => {
          if (mode === "video") renderFrame();
        });
        videoEl.addEventListener("pause", () => {
          playBtn.textContent = "Play";
          stopLoop();
        });
        videoEl.addEventListener("play", () => {
          playBtn.textContent = "Pause";
          videoLoop();
        });
      }
      videoUrl = URL.createObjectURL(file);
      videoEl.src = videoUrl;
      videoEl.load();
      videoEl.onloadedmetadata = () => {
        mode = "video";
        transportEl.hidden = false;
        snapshotBtn.disabled = false;
        seekInput.max = String(videoEl.duration || 0);
        seekInput.value = "0";
        timeEl.textContent = `0:00 / ${fmtTime(videoEl.duration)}`;
        statusEl.textContent = `${file.name} · ${videoEl.videoWidth} × ${videoEl.videoHeight} · ${fmtTime(videoEl.duration)}`;
        videoEl.currentTime = 0;
      };
      videoEl.onerror = () => {
        mode = "none";
        transportEl.hidden = true;
        snapshotBtn.disabled = true;
        statusEl.textContent = "This video could not be decoded by your browser.";
      };
      return;
    }

    statusEl.textContent = "Please choose a video or image file.";
  });

  cubeInput.addEventListener("change", async () => {
    const file = cubeInput.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      customLut = parseCube(text, file.name);
      const customOpt = presetSelect.querySelector('option[value="custom"]');
      if (customOpt) {
        customOpt.disabled = false;
        customOpt.textContent = `Custom: ${customLut.title} (${customLut.size}³)`;
      }
      presetSelect.value = "custom";
      lutNameEl.textContent = `Loaded ${customLut.title} (${customLut.size}³ 3D LUT)`;
      statusEl.textContent = `Applied custom LUT "${customLut.title}".`;
      renderFrame();
    } catch (err) {
      lutNameEl.textContent = "Could not parse .cube file.";
      statusEl.textContent = err.message || "Invalid .cube LUT file.";
    }
  });

  playBtn.addEventListener("click", async () => {
    if (mode !== "video" || !videoEl) return;
    if (videoEl.paused) {
      try { await videoEl.play(); } catch (_) { statusEl.textContent = "Playback could not start."; }
    } else {
      videoEl.pause();
    }
  });

  seekInput.addEventListener("input", () => {
    if (mode !== "video" || !videoEl) return;
    const t = Number(seekInput.value);
    videoEl.currentTime = t;
    timeEl.textContent = `${fmtTime(t)} / ${fmtTime(videoEl.duration)}`;
  });

  presetSelect.addEventListener("change", () => renderFrame());
  intensityInput.addEventListener("input", () => {
    intensityLabel.textContent = `${intensityInput.value}%`;
    renderFrame();
  });
  splitInput.addEventListener("input", () => {
    splitLabel.textContent = `${splitInput.value}%`;
    renderFrame();
  });

  resetBtn.addEventListener("click", () => {
    presetSelect.value = customLut ? "custom" : "teal-orange";
    intensityInput.value = "80";
    intensityLabel.textContent = "80%";
    splitInput.value = "50";
    splitLabel.textContent = "50%";
    renderFrame();
  });

  snapshotBtn.addEventListener("click", () => {
    if (!renderFrame({ includeSplit: false })) {
      statusEl.textContent = "Load a video or image first.";
      return;
    }
    canvas.toBlob(blob => {
      renderFrame({ includeSplit: true });
      if (!blob) {
        statusEl.textContent = "Could not export PNG snapshot.";
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "lut-graded-frame.png";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      statusEl.textContent = `Downloaded ${canvas.width} × ${canvas.height} graded PNG.`;
    }, "image/png");
  });

  drawPlaceholder();
})();
