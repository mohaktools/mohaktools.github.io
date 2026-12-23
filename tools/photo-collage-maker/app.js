(() => {
  "use strict";
  const $ = id => document.getElementById(`pcm-${id}`), canvas = $("canvas"), ctx = canvas.getContext("2d");
  let photos = [];
  async function readFiles(files) {
    photos.forEach(item => item.close?.()); photos = [];
    const chosen = [...files].slice(0, 8).filter(file => file.type.startsWith("image/"));
    try { photos = await Promise.all(chosen.map(async file => ({ file, bitmap: await createImageBitmap(file) }))); }
    catch (_) { photos = []; $("status").textContent = "At least one photo could not be opened. Try standard JPG, PNG, or WebP files."; return; }
    if (files.length > 8) $("status").textContent = "Using the first 8 images. Choose fewer for a simpler collage.";
    else $("status").textContent = photos.length ? `${photos.length} photos ready · original files remain on this device.` : "Choose 2–8 images to begin.";
    $("export").disabled = photos.length < 2; draw();
  }
  function draw() {
    const columns = Number($("columns").value), gap = Number($("gap").value), aspect = { square: 1, landscape: 4 / 3, portrait: 3 / 4 }[$("shape").value];
    const width = 1080, tile = (width - gap * (columns + 1)) / columns, tileH = tile / aspect, rows = Math.max(1, Math.ceil(photos.length / columns));
    canvas.width = width; canvas.height = Math.ceil(rows * tileH + gap * (rows + 1)); ctx.fillStyle = $("bg").value; ctx.fillRect(0, 0, canvas.width, canvas.height);
    photos.forEach(({ bitmap }, index) => {
      const col = index % columns, row = Math.floor(index / columns), x = gap + col * (tile + gap), y = gap + row * (tileH + gap);
      const scale = Math.max(tile / bitmap.width, tileH / bitmap.height), sourceW = tile / scale, sourceH = tileH / scale;
      ctx.drawImage(bitmap, (bitmap.width - sourceW) / 2, (bitmap.height - sourceH) / 2, sourceW, sourceH, x, y, tile, tileH);
    });
    $("gap-label").textContent = `${gap} px`;
  }
  $("files").addEventListener("change", () => readFiles($("files").files));
  ["columns","gap","bg","shape"].forEach(id => $(id).addEventListener("input", draw));
  $("export").addEventListener("click", () => canvas.toBlob(blob => {
    if (!blob) { $("status").textContent = "Could not export the collage."; return; }
    const url = URL.createObjectURL(blob), a = document.createElement("a"); a.href = url; a.download = "photo-collage.png"; a.click(); setTimeout(() => URL.revokeObjectURL(url), 30000); $("status").textContent = `Downloaded ${canvas.width} × ${canvas.height} PNG.`;
  }, "image/png"));
})();
