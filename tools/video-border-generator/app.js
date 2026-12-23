(() => {
  "use strict";
  const canvas = document.getElementById("vb-canvas"), status = document.getElementById("vb-status");
  const engine = window.MohakVideoCanvas.create({ canvas, input: document.getElementById("vb-file"), status, renderFrame(ctx, video, surface) {
    const w = surface.width, h = surface.height, inset = Number(document.getElementById("vb-width").value), radius = Number(document.getElementById("vb-radius").value), color = document.getElementById("vb-color").value;
    ctx.fillStyle = "#0b0c0e"; ctx.fillRect(0, 0, w, h);
    const scale = Math.min((w - inset * 2) / video.videoWidth, (h - inset * 2) / video.videoHeight);
    const dw = video.videoWidth * scale, dh = video.videoHeight * scale, x = (w - dw) / 2, y = (h - dh) / 2;
    ctx.save(); rounded(ctx, x, y, dw, dh, Math.max(0, radius - inset / 2)); ctx.clip(); ctx.drawImage(video, x, y, dw, dh); ctx.restore();
    ctx.lineWidth = inset; ctx.strokeStyle = color; rounded(ctx, inset / 2, inset / 2, w - inset, h - inset, radius); ctx.stroke();
    const caption = document.getElementById("vb-caption").value.trim();
    if (caption) { ctx.fillStyle = "#080a0ddd"; ctx.fillRect(inset + 18, h - inset - 68, Math.min(w - inset * 2 - 36, 700), 46); ctx.fillStyle = "#fff"; ctx.font = "600 25px system-ui"; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillText(caption, inset + 32, h - inset - 45, w - inset * 2 - 65); }
  }});
  function rounded(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2))); }
  const ratio = document.getElementById("vb-ratio"), format = document.getElementById("vb-format"), mp4Option = format.querySelector("option[value=mp4]");
  const supportsMp4 = ["video/mp4;codecs=avc1.42E01E", "video/mp4"].some(type => window.MediaRecorder && MediaRecorder.isTypeSupported(type));
  mp4Option.disabled = !supportsMp4; mp4Option.textContent = supportsMp4 ? "MP4 · browser-supported" : "MP4 · unavailable in this browser";
  function updateRatio() { const dimensions = {"16:9":[1280,720],"9:16":[720,1280],"1:1":[1080,1080],"4:5":[1080,1350]}[ratio.value]; canvas.width = dimensions[0]; canvas.height = dimensions[1]; canvas.style.aspectRatio = `${dimensions[0]} / ${dimensions[1]}`; engine.frame(); }
  ratio.addEventListener("change", updateRatio); updateRatio();
  const update = () => { document.getElementById("vb-width-out").textContent = `${document.getElementById("vb-width").value} px`; document.getElementById("vb-radius-out").textContent = `${document.getElementById("vb-radius").value} px`; engine.frame(); };
  ["vb-color", "vb-width", "vb-radius", "vb-caption"].forEach(id => document.getElementById(id).addEventListener("input", update));
  document.getElementById("vb-export").addEventListener("click", () => engine.exportVideo({ duration: Number(document.getElementById("vb-length").value), filename: `video-with-border.${format.value}`, format: format.value }));
  document.getElementById("vb-width").addEventListener("input", update); document.getElementById("vb-radius").addEventListener("input", update);
})();
