(() => {
  "use strict";
  const $ = id => document.getElementById(`aie-${id}`), canvas = $("canvas"), ctx = canvas.getContext("2d");
  let image = null, rotation = 0;
  function draw() {
    if (!image) return;
    const quarter = Math.abs(rotation % 180) === 90, iw = image.naturalWidth, ih = image.naturalHeight;
    const outW = quarter ? ih : iw, outH = quarter ? iw : ih;
    const crop = Number($("crop").value) / 100, sx = iw * crop, sy = ih * crop, sw = iw * (1 - crop * 2), sh = ih * (1 - crop * 2);
    canvas.width = Math.max(1, Math.round(outW * (1 - crop * 2))); canvas.height = Math.max(1, Math.round(outH * (1 - crop * 2)));
    ctx.save(); ctx.filter = `brightness(${$("brightness").value}%) contrast(${$("contrast").value}%) saturate(${$("saturation").value}%)`;
    ctx.translate(canvas.width / 2, canvas.height / 2); ctx.rotate(rotation * Math.PI / 180);
    ctx.drawImage(image, sx, sy, sw, sh, -sw / 2, -sh / 2, sw, sh); ctx.restore();
    ["brightness","contrast","saturation","crop"].forEach(key => { const value = $(key).value; $(`${key}-label`).textContent = key === "crop" ? `${value}%` : `${value}%`; });
  }
  $("file").addEventListener("change", async () => {
    const file = $("file").files?.[0]; if (!file) return;
    if (!file.type.startsWith("image/")) { $("status").textContent = "Choose a valid image file."; return; }
    try { image = await createImageBitmap(file); rotation = 0; $("download").disabled = false; $("status").textContent = `${file.name} · ${image.width} × ${image.height}`; draw(); }
    catch (_) { $("status").textContent = "This image could not be opened in your browser."; }
  });
  ["brightness","contrast","saturation","crop"].forEach(key => $(key).addEventListener("input", draw));
  $("rotate-left").addEventListener("click", () => { rotation = (rotation + 270) % 360; draw(); });
  $("rotate-right").addEventListener("click", () => { rotation = (rotation + 90) % 360; draw(); });
  $("reset").addEventListener("click", () => { rotation = 0; ["brightness","contrast","saturation"].forEach(key => { $(key).value = 100; }); $("crop").value = 0; draw(); });
  $("download").addEventListener("click", () => {
    if (!image) return; const type = $("format").value;
    canvas.toBlob(blob => {
      if (!blob) { $("status").textContent = "Could not export this image in the selected format."; return; }
      const url = URL.createObjectURL(blob), a = document.createElement("a"), extension = type === "image/jpeg" ? "jpg" : type === "image/webp" ? "webp" : "png";
      a.href = url; a.download = `edited-image.${extension}`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 30000); $("status").textContent = `Downloaded ${canvas.width} × ${canvas.height} ${extension.toUpperCase()}.`;
    }, type, .92);
  });
})();
