(() => {
  "use strict";
  const $ = id => document.getElementById(id), canvas = $("vx-canvas"), slider = $("vx-time"), status = $("vx-status");
  const engine = window.MohakVideoCanvas.create({ canvas, input: $("vx-file"), status, renderFrame(ctx, video, surface) {
    if (surface.width !== video.videoWidth || surface.height !== video.videoHeight) { surface.width = video.videoWidth; surface.height = video.videoHeight; }
    ctx.drawImage(video, 0, 0, surface.width, surface.height);
  }});
  engine.video.addEventListener("loadedmetadata", () => { slider.max = String(Math.max(0, engine.video.duration)); slider.value = "0"; slider.disabled = false; $("vx-save").disabled = false; engine.frame(); });
  slider.addEventListener("input", () => {
    engine.video.pause(); const target = Number(slider.value); $("vx-time-label").textContent = `${target.toFixed(2)} s`;
    if (Math.abs(engine.video.currentTime - target) < .02) { engine.frame(); return; }
    engine.video.currentTime = target;
  });
  engine.video.addEventListener("seeked", () => engine.frame());
  $("vx-save").addEventListener("click", () => {
    if (!engine.video.videoWidth) return;
    const type = $("vx-format").value;
    canvas.toBlob(blob => {
      if (!blob) { status.textContent = "Could not create this frame. Try another video or image format."; return; }
      const url = URL.createObjectURL(blob), anchor = document.createElement("a");
      anchor.href = url; anchor.download = `video-frame-${engine.video.currentTime.toFixed(2).replace(".", "-")}.${type === "image/png" ? "png" : "webp"}`; anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000); status.textContent = `Saved ${engine.video.videoWidth} × ${engine.video.videoHeight} ${type === "image/png" ? "PNG" : "WebP"} frame.`;
    }, type, .92);
  });
})();
