(() => {
  "use strict";
  const $ = id => document.getElementById(`ica-${id}`), canvas = $("canvas"), ctx = canvas.getContext("2d");
  let stream = null, video = null, raf = 0;
  function paint(source, width, height) {
    const scale = Math.min(1, 1600 / Math.max(width, height)); canvas.width = Math.max(1, Math.round(width * scale)); canvas.height = Math.max(1, Math.round(height * scale));
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  }
  function analyze(source, width, height, name, size) {
    paint(source, width, height);
    const sample = document.createElement("canvas"), sampleCtx = sample.getContext("2d", { willReadFrequently: true }); sample.width = 96; sample.height = 96; sampleCtx.drawImage(source, 0, 0, 96, 96);
    const data = sampleCtx.getImageData(0, 0, 96, 96).data, buckets = new Map(); let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < data.length; i += 16) {
      if (data[i + 3] < 128) continue;
      const cr = data[i], cg = data[i + 1], cb = data[i + 2]; r += cr; g += cg; b += cb; n += 1;
      const key = `${Math.round(cr / 32) * 32},${Math.round(cg / 32) * 32},${Math.round(cb / 32) * 32}`; buckets.set(key, (buckets.get(key) || 0) + 1);
    }
    const ratio = width / height, colors = [...buckets.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([key]) => { const [rr,gg,bb] = key.split(",").map(x => Math.max(0,Math.min(255,x))); return `#${[rr,gg,bb].map(x => x.toString(16).padStart(2,"0")).join("")}`; });
    const rows = [["File", name], ["Dimensions", `${width.toLocaleString()} × ${height.toLocaleString()} px`], ["Aspect ratio", `${ratio.toFixed(3)}:1`], ["File size", size == null ? "Camera capture" : `${(size / 1048576).toFixed(2)} MB`], ["Decoded memory", `${(width * height * 4 / 1048576).toFixed(1)} MB approx.`], ["Sampled average", n ? `rgb(${Math.round(r/n)}, ${Math.round(g/n)}, ${Math.round(b/n)})` : "n/a"]];
    const dataBox = $("data"); dataBox.replaceChildren();
    rows.forEach(([label, value]) => { const item = document.createElement("div"), small = document.createElement("small"), strong = document.createElement("strong"); item.className = "ica-stat"; small.textContent = label; strong.textContent = value; item.append(small, strong); dataBox.append(item); });
    const swatches = $("swatches"); swatches.replaceChildren(); colors.forEach(color => { const el = document.createElement("span"); el.className = "ica-swatch"; el.style.backgroundColor = color; el.title = color; el.setAttribute("aria-label", color); swatches.append(el); });
    $("status").textContent = "Analysis complete. Color palette is sampled and approximate.";
  }
  $("file").addEventListener("change", async () => {
    const file = $("file").files?.[0]; if (!file) return;
    stopCamera();
    try { const bitmap = await createImageBitmap(file); analyze(bitmap, bitmap.width, bitmap.height, file.name, file.size); bitmap.close?.(); }
    catch (_) { $("status").textContent = "This image could not be opened by your browser."; }
  });
  $("camera").addEventListener("click", async () => {
    if (!navigator.mediaDevices?.getUserMedia) { $("status").textContent = "Camera capture is unavailable. Use HTTPS and a browser with camera support."; return; }
    try {
      stopCamera(); stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      video = document.createElement("video"); video.muted = true; video.playsInline = true; video.srcObject = stream; await video.play(); $("capture").disabled = false;
      const preview = () => { if (video?.videoWidth) paint(video, video.videoWidth, video.videoHeight); raf = requestAnimationFrame(preview); }; preview();
      $("status").textContent = "Camera is active. Capture a frame when ready.";
    } catch (_) { $("status").textContent = "Camera permission was denied or no camera is available."; }
  });
  $("capture").addEventListener("click", () => { if (video?.videoWidth) analyze(video, video.videoWidth, video.videoHeight, "Camera capture", null); });
  function stopCamera() { cancelAnimationFrame(raf); stream?.getTracks().forEach(track => track.stop()); stream = null; video = null; $("capture").disabled = true; }
  window.addEventListener("pagehide", stopCamera);
})();
