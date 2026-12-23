/* Shared video decoding and browser recording primitives. Individual tools supply their own frame renderer. */
(() => {
  "use strict";
  function create({ canvas, input, status, renderFrame }) {
    const ctx = canvas.getContext("2d", { alpha: false });
    const video = document.createElement("video");
    video.muted = true; video.playsInline = true; video.preload = "metadata"; video.loop = true;
    video.style.position = "fixed"; video.style.width = "1px"; video.style.height = "1px"; video.style.opacity = "0"; video.style.pointerEvents = "none";
    document.body.appendChild(video);
    let objectUrl = "", file = null, raf = 0, busy = false;
    function message(text) { status.textContent = text; }
    function frame(progress = null) {
      if (video.readyState >= 2) renderFrame(ctx, video, canvas, progress);
    }
    function loop() { frame(); raf = requestAnimationFrame(loop); }
    function load(nextFile) {
      if (!nextFile || !nextFile.type.startsWith("video/")) { message("Choose a video file to begin."); return; }
      file = nextFile; if (objectUrl) URL.revokeObjectURL(objectUrl);
      objectUrl = URL.createObjectURL(file); video.src = objectUrl; video.load();
      video.onloadedmetadata = () => { message(`${file.name} · ${video.videoWidth} × ${video.videoHeight} · ${video.duration.toFixed(1)} s`); video.currentTime = 0; };
      video.onerror = () => message("This video could not be decoded by your browser.");
      if (!raf) loop();
    }
    input.addEventListener("change", () => load(input.files?.[0]));
    async function exportVideo({ duration = 6, filename = "mohaktools-video.webm", start = 0, format = "webm" } = {}) {
      if (busy || !file) { if (!file) message("Choose a video first."); return; }
      if (!canvas.captureStream || !window.MediaRecorder) { message("Canvas video export is not supported in this browser."); return; }
      const candidates = format === "mp4" ? ["video/mp4;codecs=avc1.42E01E","video/mp4"] : ["video/webm;codecs=vp9","video/webm;codecs=vp8","video/webm"];
      const mimeType = candidates.find(type => MediaRecorder.isTypeSupported(type));
      if (!mimeType) { message("WebM recording is unavailable in this browser."); return; }
      busy = true;
      const stream = canvas.captureStream(30), chunks = [], recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 5000000 });
      const length = Math.max(.1, Math.min(duration, video.duration || duration));
      await new Promise(resolve => {
        const begin = async () => {
          try { video.currentTime = Math.min(start, Math.max(0, video.duration - .05)); await video.play(); } catch (_) {}
          recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
          recorder.onstop = () => {
            video.pause(); stream.getTracks().forEach(track => track.stop()); busy = false;
            const blob = new Blob(chunks, { type: mimeType }); const url = URL.createObjectURL(blob);
            const anchor = document.createElement("a"); anchor.href = url; anchor.download = filename; anchor.click();
            setTimeout(() => URL.revokeObjectURL(url), 30000); message(`Exported ${filename} · ${(blob.size / 1048576).toFixed(1)} MB`); resolve();
          };
          recorder.onerror = () => { video.pause(); stream.getTracks().forEach(track => track.stop()); busy = false; message("Video export failed. Try a shorter clip."); resolve(); };
          recorder.start(200); message("Rendering video in your browser…"); setTimeout(() => { if (recorder.state !== "inactive") recorder.stop(); }, length * 1000);
        };
        if (video.readyState >= 1) begin(); else video.addEventListener("loadedmetadata", begin, { once: true });
      });
    }
    return { video, frame, load, exportVideo, message };
  }
  window.MohakVideoCanvas = Object.freeze({ create });
})();
