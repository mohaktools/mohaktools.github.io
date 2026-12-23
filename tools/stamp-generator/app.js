(() => {
  "use strict";
  const $ = id => document.getElementById(`sg-${id}`), preview = $("preview"); let currentSvg = "";
  const xml = text => String(text).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" }[ch]));
  function render() {
    const main = xml($("main").value.trim() || "STAMP"), sub = xml($("sub").value.trim()), shape = $("shape").value, color = $("color").value, weight = Number($("weight").value);
    const mainSize = Math.max(58, Math.min(130, Math.floor(900 / Math.max(4, $("main").value.trim().length * .7))));
    const subSize = Math.max(24, Math.min(42, Math.floor(700 / Math.max(5, $("sub").value.trim().length * .65))));
    const body = shape === "circle"
      ? `<circle cx="600" cy="600" r="510" fill="none" stroke="${color}" stroke-width="${weight}"/><circle cx="600" cy="600" r="475" fill="none" stroke="${color}" stroke-width="${Math.max(2,weight/2)}"/><circle cx="600" cy="600" r="395" fill="none" stroke="${color}" stroke-width="${Math.max(2,weight/2)}"/><text x="600" y="565" text-anchor="middle" font-family="Arial,sans-serif" font-size="${mainSize}" font-weight="800" letter-spacing="5" fill="${color}">${main}</text><text x="600" y="690" text-anchor="middle" font-family="Arial,sans-serif" font-size="${subSize}" font-weight="700" letter-spacing="5" fill="${color}">${sub}</text><path d="M300 770H900" stroke="${color}" stroke-width="${Math.max(2,weight/2)}"/>`
      : `<rect x="95" y="275" width="1010" height="650" rx="44" fill="none" stroke="${color}" stroke-width="${weight}"/><rect x="130" y="310" width="940" height="580" rx="28" fill="none" stroke="${color}" stroke-width="${Math.max(2,weight/2)}"/><text x="600" y="585" text-anchor="middle" font-family="Arial,sans-serif" font-size="${mainSize}" font-weight="800" letter-spacing="5" fill="${color}">${main}</text><text x="600" y="720" text-anchor="middle" font-family="Arial,sans-serif" font-size="${subSize}" font-weight="700" letter-spacing="5" fill="${color}">${sub}</text>`;
    currentSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1200" viewBox="0 0 1200 1200"><title>${main} stamp</title>${body}</svg>`;
    const blob = new Blob([currentSvg], { type: "image/svg+xml" }), url = URL.createObjectURL(blob); preview.replaceChildren(); const image = new Image(); image.onload = () => URL.revokeObjectURL(url); image.src = url; image.alt = `${$("main").value || "Custom"} stamp preview`; preview.append(image); $("weight-label").textContent = `${weight} px`;
  }
  ["main","sub","shape","color","weight"].forEach(id => $(id).addEventListener("input", render));
  function download(name, blob) { const url = URL.createObjectURL(blob), a = document.createElement("a"); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 30000); $("status").textContent = `${name} downloaded.`; }
  $("svg").addEventListener("click", () => download("custom-stamp.svg", new Blob([currentSvg], { type: "image/svg+xml" })));
  $("png").addEventListener("click", () => {
    const image = new Image(), url = URL.createObjectURL(new Blob([currentSvg], { type: "image/svg+xml" }));
    image.onload = () => { const canvas = document.createElement("canvas"); canvas.width = canvas.height = 1200; canvas.getContext("2d").drawImage(image, 0, 0); canvas.toBlob(blob => { URL.revokeObjectURL(url); if (blob) download("custom-stamp.png", blob); else $("status").textContent = "PNG export failed."; }, "image/png"); };
    image.onerror = () => { URL.revokeObjectURL(url); $("status").textContent = "Could not render the PNG."; }; image.src = url;
  });
  render();
})();
