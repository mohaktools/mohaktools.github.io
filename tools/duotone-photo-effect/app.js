(() => {
  "use strict";
  const $ = id => document.getElementById(`dpe-${id}`), canvas = $("canvas"), ctx = canvas.getContext("2d", { willReadFrequently: true });
  let bitmap = null;
  function color(hex) { return [1,3,5].map(i => parseInt(hex.slice(i, i + 2), 16)); }
  function render() {
    if (!bitmap) return;
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height)); canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale); ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height), data = pixels.data, shadow = color($("shadow").value), highlight = color($("highlight").value), midpoint = Number($("mid").value) / 100;
    for (let i = 0; i < data.length; i += 4) {
      const lum = (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
      const t = lum < midpoint ? .5 * lum / midpoint : .5 + .5 * (lum - midpoint) / (1 - midpoint);
      data[i] = Math.round(shadow[0] + (highlight[0] - shadow[0]) * t); data[i + 1] = Math.round(shadow[1] + (highlight[1] - shadow[1]) * t); data[i + 2] = Math.round(shadow[2] + (highlight[2] - shadow[2]) * t);
    }
    ctx.putImageData(pixels, 0, 0); $("mid-label").textContent = `${$("mid").value}%`;
  }
  $("file").addEventListener("change", async () => {
    const file = $("file").files?.[0]; if (!file) return;
    try { bitmap?.close?.(); bitmap = await createImageBitmap(file); $("download").disabled = false; $("status").textContent = `${file.name} · ${bitmap.width} × ${bitmap.height}`; render(); }
    catch (_) { $("status").textContent = "Could not open this image."; }
  });
  ["shadow","highlight","mid"].forEach(id => $(id).addEventListener("input", render));
  $("download").addEventListener("click", () => canvas.toBlob(blob => {
    if (!blob) { $("status").textContent = "Could not export the image."; return; }
    const url = URL.createObjectURL(blob), a = document.createElement("a"); a.href = url; a.download = "duotone-photo.png"; a.click(); setTimeout(() => URL.revokeObjectURL(url), 30000); $("status").textContent = `Downloaded ${canvas.width} × ${canvas.height} PNG.`;
  }, "image/png"));
})();
