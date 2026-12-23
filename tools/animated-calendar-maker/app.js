(() => {
  "use strict";
  const canvas = document.getElementById("acm-canvas");
  const artwork = document.createElement("canvas"); artwork.width = 1280; artwork.height = 720;
  const ctx = artwork.getContext("2d", { alpha: false });
  const output = canvas.getContext("2d", { alpha: false });
  const $ = id => document.getElementById(`acm-${id}`);
  const monthNames = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  monthNames.forEach((name, index) => { const option = document.createElement("option"); option.value = index; option.textContent = name; $("month").append(option); });
  const today = new Date(); $("month").value = today.getMonth(); $("year").value = today.getFullYear();
  let startedAt = performance.now(), pausedAt = 0, running = true;
  function settings() { return { title: $("title").value.trim() || "A month to remember", month: Number($("month").value), year: Math.max(1900, Math.min(2200, Number($("year").value) || today.getFullYear())), accent: $("accent").value, bg: $("bg").value, seconds: Number($("speed").value), monday: $("monday").checked }; }
  function draw(now = performance.now(), forceProgress = null) {
    const s = settings(), W = artwork.width, H = artwork.height;
    const bg = { midnight: ["#0b1220","#16253a"], paper: ["#eee9df","#d9d0c1"], forest: ["#0e2823","#174238"], plum: ["#24162d","#40264d"] }[s.bg];
    const progress = forceProgress === null ? ((now - startedAt) / (s.seconds * 1000)) % 1 : forceProgress;
    const reveal = Math.max(0, Math.min(1, progress / .78));
    const gradient = ctx.createLinearGradient(0, 0, W, H); gradient.addColorStop(0, bg[0]); gradient.addColorStop(1, bg[1]); ctx.fillStyle = gradient; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = s.accent; ctx.globalAlpha = .12; ctx.beginPath(); ctx.arc(W * .84, H * .1, 280, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
    const light = s.bg === "paper", fg = light ? "#24282d" : "#f5f7fb", muted = light ? "#60666c" : "#adbacb";
    ctx.textAlign = "left"; ctx.fillStyle = muted; ctx.font = "600 20px system-ui"; ctx.fillText(s.title.toUpperCase(), 84, 84);
    ctx.fillStyle = fg; ctx.font = "700 58px system-ui"; ctx.fillText(monthNames[s.month], 82, 158);
    ctx.fillStyle = s.accent; ctx.font = "600 28px system-ui"; ctx.fillText(String(s.year), 86, 199);
    const first = new Date(s.year, s.month, 1).getDay();
    const offset = s.monday ? (first + 6) % 7 : first;
    const days = new Date(s.year, s.month + 1, 0).getDate();
    const labels = s.monday ? ["MON","TUE","WED","THU","FRI","SAT","SUN"] : ["SUN","MON","TUE","WED","THU","FRI","SAT"];
    const x0 = 84, y0 = 246, cw = 158, ch = 65, gap = 8;
    ctx.font = "600 15px system-ui"; ctx.textAlign = "center";
    labels.forEach((day, col) => { ctx.fillStyle = muted; ctx.fillText(day, x0 + col * (cw + gap) + cw / 2, y0 + 17); });
    const maxVisible = Math.ceil(reveal * days);
    for (let day = 1; day <= days; day++) {
      const index = offset + day - 1, col = index % 7, row = Math.floor(index / 7);
      const x = x0 + col * (cw + gap), y = y0 + 30 + row * (ch + gap);
      const local = Math.max(0, Math.min(1, reveal * days - day + 1));
      ctx.globalAlpha = Math.max(.12, local);
      ctx.fillStyle = day <= maxVisible ? s.accent : (light ? "#ffffff" : "#ffffff");
      ctx.globalAlpha *= day <= maxVisible ? .16 : .055;
      roundRect(x, y, cw, ch, 12); ctx.fill();
      ctx.globalAlpha = local;
      ctx.fillStyle = day <= maxVisible ? fg : muted;
      ctx.font = "600 23px system-ui"; ctx.textAlign = "left"; ctx.fillText(String(day).padStart(2, "0"), x + 17, y + 39);
      if (day <= maxVisible && ((day + s.month) % 7 === 2)) { ctx.fillStyle = s.accent; ctx.beginPath(); ctx.arc(x + cw - 20, y + 19, 5, 0, Math.PI * 2); ctx.fill(); }
      ctx.globalAlpha = 1;
    }
    const barW = 1112; ctx.fillStyle = light ? "#00000016" : "#ffffff1b"; roundRect(84, 675, barW, 5, 3); ctx.fill();
    ctx.fillStyle = s.accent; roundRect(84, 675, barW * progress, 5, 3); ctx.fill();
    ctx.textAlign = "right"; ctx.fillStyle = muted; ctx.font = "500 15px system-ui"; ctx.fillText("MOHAKTOOLS  /  CALENDAR", 1196, 625);
    composite();
  }
  function composite() { const scale=Math.min(canvas.width/artwork.width,canvas.height/artwork.height),w=artwork.width*scale,h=artwork.height*scale; output.fillStyle="#101820";output.fillRect(0,0,canvas.width,canvas.height);output.drawImage(artwork,(canvas.width-w)/2,(canvas.height-h)/2,w,h); }
  function setRatio(){const size={"16:9":[1280,720],"9:16":[720,1280],"1:1":[1080,1080],"4:5":[1080,1350]}[$("ratio").value];canvas.width=size[0];canvas.height=size[1];canvas.style.aspectRatio=`${size[0]} / ${size[1]}`;draw();}
  const format=$("format"),mp4Option=format.querySelector("option[value=mp4]");const supportsMp4=["video/mp4;codecs=avc1.42E01E","video/mp4"].some(type=>window.MediaRecorder&&MediaRecorder.isTypeSupported(type));mp4Option.disabled=!supportsMp4;mp4Option.textContent=supportsMp4?"MP4 · browser-supported":"MP4 · unavailable in this browser";$("ratio").addEventListener("change",setRatio);setRatio();
  function roundRect(x,y,w,h,r) { ctx.beginPath(); ctx.roundRect(x,y,w,h,r); }
  function animate() { if (running) draw(); requestAnimationFrame(animate); }
  function replay() { startedAt = performance.now(); running = true; $("status").textContent = "Playing preview…"; }
  $("replay").addEventListener("click", replay);
  ["title","month","year","accent","bg","monday"].forEach(key => $(key).addEventListener("input", () => draw()));
  $("speed").addEventListener("input", () => { $("speed-label").value = `${$("speed").value} seconds`; $("speed-label").textContent = `${$("speed").value} seconds`; replay(); });
  $("export").addEventListener("click", async event => {
    if (!canvas.captureStream || !window.MediaRecorder) { $("status").textContent = "This browser cannot record canvas video. Try a current desktop Chrome, Edge, or Firefox."; return; }
    const button = event.currentTarget; button.disabled = true; running = false;
    const stream = canvas.captureStream(30), choices = format.value === "mp4" ? ["video/mp4;codecs=avc1.42E01E","video/mp4"] : ["video/webm;codecs=vp9","video/webm;codecs=vp8","video/webm"], type = choices.find(t => MediaRecorder.isTypeSupported(t));
    if (!type) { stream.getTracks().forEach(track => track.stop()); $("status").textContent = "WebM recording is unavailable in this browser."; button.disabled = false; running = true; return; }
    const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 5000000 });
    const chunks = []; recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    recorder.onerror = () => { $("status").textContent = "Recording failed. Try a shorter clip or another browser."; button.disabled = false; running = true; stream.getTracks().forEach(track => track.stop()); };
    recorder.onstop = () => {
      stream.getTracks().forEach(track => track.stop());
      const blob = new Blob(chunks, { type }); const url = URL.createObjectURL(blob); const a = document.createElement("a");
      a.href = url; a.download = `calendar-${settings().year}-${String(settings().month + 1).padStart(2,"0")}.${format.value}`; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000); $("status").textContent = `Export complete · ${(blob.size / 1048576).toFixed(1)} MB`; button.disabled = false; replay();
    };
    const start = performance.now(), duration = settings().seconds * 1000;
    recorder.start(250); $("status").textContent = "Rendering your calendar video…";
    await new Promise(resolve => { const step = now => { const p = Math.min(1, (now - start) / duration); draw(now, p); if (p < 1) requestAnimationFrame(step); else resolve(); }; requestAnimationFrame(step); });
    await new Promise(resolve => setTimeout(resolve, 400)); recorder.stop();
  });
  replay(); animate();
})();
