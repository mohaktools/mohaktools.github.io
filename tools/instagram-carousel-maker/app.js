(() => {
  "use strict";
  const $ = id => document.getElementById(`icm-${id}`), files = $("files"), slides = $("slides");
  let images = [];
  async function load() {
    images.forEach(item => item.bitmap.close?.()); images = [];
    const selected = [...files.files].slice(0, 10).filter(file => file.type.startsWith("image/"));
    try { images = await Promise.all(selected.map(async file => ({ file, bitmap: await createImageBitmap(file) }))); }
    catch (_) { $("status").textContent = "One or more photos could not be opened. Try JPG, PNG, or WebP."; return; }
    $("render").disabled = images.length === 0;
    $("status").textContent = images.length ? `${images.length} slide${images.length === 1 ? "" : "s"} ready. Use Prepare slides to preview.` : "Choose photos to begin.";
  }
  function makeCanvas(bitmap) {
    const portrait = $("size").value === "portrait", width = 1080, height = portrait ? 1350 : 1080, canvas = document.createElement("canvas"), ctx = canvas.getContext("2d");
    canvas.width = width; canvas.height = height; ctx.fillStyle = $("bg").value; ctx.fillRect(0, 0, width, height);
    const contain = $("fit").value === "contain", scale = contain ? Math.min(width / bitmap.width, height / bitmap.height) : Math.max(width / bitmap.width, height / bitmap.height);
    const dw = bitmap.width * scale, dh = bitmap.height * scale; ctx.drawImage(bitmap, (width - dw) / 2, (height - dh) / 2, dw, dh);
    return canvas;
  }
  function render() {
    slides.replaceChildren();
    images.forEach(({ file, bitmap }, index) => {
      const canvas = makeCanvas(bitmap), card = document.createElement("article"), label = document.createElement("strong"), button = document.createElement("button");
      card.className = "icm-slide"; label.textContent = `${String(index + 1).padStart(2,"0")} · ${file.name}`; button.type = "button"; button.textContent = "Download PNG";
      button.addEventListener("click", () => canvas.toBlob(blob => {
        if (!blob) { $("status").textContent = `Slide ${index + 1} could not be exported.`; return; }
        const url = URL.createObjectURL(blob), a = document.createElement("a"); a.href = url; a.download = `carousel-${String(index + 1).padStart(2,"0")}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 30000);
      }, "image/png"));
      card.append(canvas, label, button); slides.appendChild(card);
    });
    $("status").textContent = `${images.length} slides prepared. Download them in order.`;
  }
  files.addEventListener("change", load); $("render").addEventListener("click", render);
})();
