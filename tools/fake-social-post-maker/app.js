(() => {
  "use strict";

  const $ = id => document.getElementById(`spm-${id}`);
  const canvas = $("canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const nameInput = $("name");
  const handleInput = $("handle");
  const copyInput = $("copy");
  const colorInput = $("color");
  const statusEl = $("status");
  const downloadBtn = $("download");

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function wrapLines(text, maxWidth, maxLines) {
    const paragraphs = String(text || "").split(/\r?\n/);
    const lines = [];
    for (const para of paragraphs) {
      const words = para.split(/\s+/).filter(Boolean);
      if (!words.length) {
        lines.push("");
        if (lines.length >= maxLines) break;
        continue;
      }
      let current = words[0];
      for (let i = 1; i < words.length; i += 1) {
        const candidate = `${current} ${words[i]}`;
        if (ctx.measureText(candidate).width <= maxWidth) {
          current = candidate;
        } else {
          lines.push(current);
          current = words[i];
          if (lines.length >= maxLines) return lines;
        }
      }
      lines.push(current);
      if (lines.length >= maxLines) return lines;
    }
    return lines;
  }

  function initialsOf(name) {
    const parts = String(name || "SN").trim().split(/\s+/).filter(Boolean);
    return parts.slice(0, 2).map(p => p[0].toUpperCase()).join("") || "M";
  }

  function render() {
    const W = canvas.width;
    const H = canvas.height;
    const displayName = (nameInput.value || "Studio North").trim();
    const rawHandle = (handleInput.value || "@studio.north").trim();
    const handle = rawHandle.startsWith("@") ? rawHandle : `@${rawHandle}`;
    const copy = (copyInput.value || "").trim() || "Write a short fictional message to preview your concept card.";
    const accent = /^#[0-9a-f]{6}$/i.test(colorInput.value) ? colorInput.value : "#4f46e5";

    // Background
    ctx.fillStyle = "#eef0f5";
    ctx.fillRect(0, 0, W, H);

    // Subtle accent band
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, `${accent}18`);
    bgGrad.addColorStop(1, "#e2e6f0");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Card shadow + container
    const cardX = 76;
    const cardY = 128;
    const cardW = W - cardX * 2;
    const cardH = H - 256;

    ctx.save();
    ctx.shadowColor = "rgba(15, 23, 42, 0.14)";
    ctx.shadowBlur = 40;
    ctx.shadowOffsetY = 18;
    roundRect(cardX, cardY, cardW, cardH, 36);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.restore();

    roundRect(cardX, cardY, cardW, cardH, 36);
    ctx.strokeStyle = "rgba(15, 23, 42, 0.08)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Accent top bar inside card
    ctx.save();
    roundRect(cardX, cardY, cardW, cardH, 36);
    ctx.clip();
    ctx.fillStyle = accent;
    ctx.fillRect(cardX, cardY, cardW, 12);
    ctx.restore();

    // Avatar
    const avX = cardX + 92;
    const avY = cardY + 102;
    const avR = 46;
    ctx.beginPath();
    ctx.arc(avX, avY, avR, 0, Math.PI * 2);
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 32px system-ui, -apple-system, Segoe UI, Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(initialsOf(displayName), avX, avY + 1);

    // Name & handle
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#111827";
    ctx.font = "700 32px system-ui, -apple-system, Segoe UI, Arial, sans-serif";
    ctx.fillText(displayName, avX + 68, avY - 4);
    ctx.fillStyle = "#64748b";
    ctx.font = "500 24px system-ui, -apple-system, Segoe UI, Arial, sans-serif";
    ctx.fillText(handle, avX + 68, avY + 30);

    // Visible MOCKUP badge (top-right of card)
    const badgeW = 152;
    const badgeH = 44;
    const badgeX = cardX + cardW - badgeW - 44;
    const badgeY = cardY + 78;
    roundRect(badgeX, badgeY, badgeW, badgeH, 22);
    ctx.fillStyle = `${accent}1a`;
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.font = "800 18px system-ui, -apple-system, Segoe UI, Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("MOCKUP", badgeX + badgeW / 2, badgeY + badgeH / 2 + 1);

    // Post copy
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#1e293b";
    ctx.font = "400 38px system-ui, -apple-system, Segoe UI, Arial, sans-serif";
    const lines = wrapLines(copy, cardW - 96, 8);
    let textY = cardY + 230;
    for (const line of lines) {
      ctx.fillText(line, cardX + 48, textY);
      textY += 54;
    }

    // Visual concept placeholder frame
    const frameY = Math.max(textY + 28, cardY + 470);
    const frameH = Math.max(120, cardY + cardH - frameY - 122);
    if (frameH >= 120) {
      roundRect(cardX + 48, frameY, cardW - 96, frameH, 22);
      const grad = ctx.createLinearGradient(cardX + 48, frameY, cardX + cardW - 48, frameY + frameH);
      grad.addColorStop(0, `${accent}24`);
      grad.addColorStop(1, `${accent}0d`);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = `${accent}44`;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = accent;
      ctx.font = "700 22px system-ui, -apple-system, Segoe UI, Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("FICTIONAL CONCEPT PREVIEW", W / 2, frameY + frameH / 2);
    }

    // Footer divider & placeholder metadata line
    const footY = cardY + cardH - 76;
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cardX + 48, footY - 22);
    ctx.lineTo(cardX + cardW - 48, footY - 22);
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#64748b";
    ctx.font = "500 22px system-ui, -apple-system, Segoe UI, Arial, sans-serif";
    ctx.fillText("Draft concept · Not a real social post", cardX + 48, footY + 14);

    ctx.textAlign = "right";
    ctx.fillStyle = "#94a3b8";
    ctx.font = "600 20px system-ui, -apple-system, Segoe UI, Arial, sans-serif";
    ctx.fillText("MOHAKTOOLS MOCKUP", cardX + cardW - 48, footY + 14);

    // Subtle outer diagonal MOCKUP watermark
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.rotate(-0.28);
    ctx.fillStyle = "rgba(15, 23, 42, 0.045)";
    ctx.font = "900 108px system-ui, -apple-system, Segoe UI, Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("MOCKUP", 0, 0);
    ctx.restore();

    // Top & bottom disclaimer captions outside card
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#475569";
    ctx.font = "600 22px system-ui, -apple-system, Segoe UI, Arial, sans-serif";
    ctx.fillText("FICTIONAL MOCKUP — FOR PRESENTATION & DESIGN USE ONLY", W / 2, 70);
    ctx.fillStyle = "#64748b";
    ctx.font = "500 20px system-ui, -apple-system, Segoe UI, Arial, sans-serif";
    ctx.fillText("Created locally with MohakTools Social Post Mockup Maker", W / 2, H - 64);
  }

  [nameInput, handleInput, copyInput, colorInput].forEach(el => {
    if (el) el.addEventListener("input", render);
  });

  if (downloadBtn) {
    downloadBtn.addEventListener("click", () => {
      render();
      canvas.toBlob(blob => {
        if (!blob) {
          if (statusEl) statusEl.textContent = "Could not export PNG. Try again.";
          return;
        }
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "social-post-mockup.png";
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 30000);
        if (statusEl) statusEl.textContent = "Mockup PNG downloaded.";
      }, "image/png");
    });
  }

  render();
})();
