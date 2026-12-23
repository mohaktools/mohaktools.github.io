(() => {
  "use strict";
  const $ = id => document.getElementById(`vct-${id}`), canvas = $("canvas"), start = $("start"), end = $("end"), status = $("status");
  function setOutputRatio() {
    const ratio = $("ratio").value;
    const size = ratio === "9:16" ? [720,1280] : ratio === "1:1" ? [1080,1080] : ratio === "4:5" ? [1080,1350] : [1280,720];
    if (ratio === "source" && engine?.video.videoWidth) { canvas.width = engine.video.videoWidth; canvas.height = engine.video.videoHeight; }
    else { canvas.width = size[0]; canvas.height = size[1]; }
    canvas.style.aspectRatio = `${canvas.width} / ${canvas.height}`; engine?.frame();
  }
  const engine = window.MohakVideoCanvas.create({ canvas, input: $("file"), status, renderFrame(ctx, video, surface) {
    const w = surface.width, h = surface.height, sourceRatio = video.videoWidth / video.videoHeight, outputRatio = w / h;
    let sx = 0, sy = 0, sw = video.videoWidth, sh = video.videoHeight;
    if ($("ratio").value !== "source") {
      if (sourceRatio > outputRatio) { sw = video.videoHeight * outputRatio; sx = (video.videoWidth - sw) / 2; }
      else { sh = video.videoWidth / outputRatio; sy = (video.videoHeight - sh) / 2; }
    } else { const scale = Math.min(w / video.videoWidth, h / video.videoHeight); sw = w / scale; sh = h / scale; sx = (video.videoWidth - sw) / 2; sy = (video.videoHeight - sh) / 2; }
    ctx.fillStyle = "#090b0e"; ctx.fillRect(0, 0, w, h); ctx.drawImage(video, sx, sy, sw, sh, 0, 0, w, h);
  }});
  engine.video.addEventListener("loadedmetadata", () => {
    start.max = end.max = String(engine.video.duration); start.value = "0"; end.value = String(engine.video.duration);
    start.disabled = end.disabled = false; $("export").disabled = false; $("end-label").textContent = `${engine.video.duration.toFixed(1)} s`; setOutputRatio();
  });
  $("ratio").addEventListener("change", setOutputRatio);
  const format = $("format"), mp4Option = format.querySelector("option[value=mp4]");
  const supportsMp4 = ["video/mp4;codecs=avc1.42E01E", "video/mp4"].some(type => window.MediaRecorder && MediaRecorder.isTypeSupported(type));
  mp4Option.disabled = !supportsMp4; mp4Option.textContent = supportsMp4 ? "MP4 · browser-supported" : "MP4 · unavailable in this browser";
  function seek(time) { engine.video.pause(); engine.video.currentTime = Math.max(0, Math.min(time, engine.video.duration || time)); }
  start.addEventListener("input", () => { if (Number(start.value) >= Number(end.value)) end.value = String(Math.min(Number(start.max), Number(start.value) + .1)); $("start-label").textContent = `${Number(start.value).toFixed(1)} s`; seek(Number(start.value)); });
  end.addEventListener("input", () => { if (Number(end.value) <= Number(start.value)) start.value = String(Math.max(0, Number(end.value) - .1)); $("end-label").textContent = `${Number(end.value).toFixed(1)} s`; seek(Number(end.value)); });
  $("export").addEventListener("click", () => {
    const from = Number(start.value), to = Number(end.value);
    if (to <= from) { status.textContent = "Set an end point later than the start point."; return; }
    engine.exportVideo({ start: from, duration: to - from, filename: `cropped-video.${format.value}`, format: format.value });
  });
})();
