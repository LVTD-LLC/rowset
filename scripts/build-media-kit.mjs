// Offline export only. The app serves the checked-in assets without these tools.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, rmSync, utimesSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, URL } from "node:url";

const images = fileURLToPath(new URL("../frontend/vendors/images/", import.meta.url));
const kit = mkdtempSync(join(tmpdir(), "rowset-folio-"));
const files = [];
const ink = "#171411";
const orange = "#ff481a";
const paper = "#fff5e8";
const white = "#ffffff";
const tagline = "The open-source database for AI agents";

function artwork(name) {
  const svg = readFileSync(join(images, name), "utf8");
  return svg.split("</title>")[1].split("</svg>")[0].trim();
}

const mark = artwork("folio.svg");
const type = artwork("rowset-wordmark.svg");

function svg(w, h, content, title = "Rowset") {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <title>${title}</title>
  ${content}
</svg>\n`;
}

function logo(color = ink, symbol = orange) {
  return `<g fill="${symbol}">${mark}</g>
  <g transform="translate(418 36)" fill="${color}">${type}</g>`;
}

function save(name, data, publish = false) {
  files.push(name);
  writeFileSync(join(kit, name), data);
  if (publish) writeFileSync(join(images, name), data);
}

function png(source, width) {
  return execFileSync("rsvg-convert", ["-w", String(width)], { input: source, maxBuffer: 8e6 });
}

function icon(size, background, scale, color = orange) {
  const width = size * scale;
  const height = width * 320 / 364;
  return svg(size, size, `<rect width="${size}" height="${size}" fill="${background}"/>
  <g transform="translate(${(size-width)/2} ${(size-height)/2}) scale(${width/364})" fill="${color}">${mark}</g>`);
}

// The cropped fans use the same pivot and silhouette as the primary mark.
function poster(w, h, dark = false, header = false) {
  const bg = dark ? ink : paper;
  const fg = dark ? paper : ink;
  if (h >= w) {
    const text = (y, line) => `<text x="540" y="${y}" text-anchor="middle" fill="${fg}"
      font-family="Liberation Sans, Arial, sans-serif" font-size="49">${line}</text>`;
    return svg(w, h, `<rect width="${w}" height="${h}" fill="${bg}"/>
  <g transform="translate(0 ${h/2})">
    <g transform="translate(358 -364)" fill="${orange}">${mark}</g>
    <g transform="translate(113 18) scale(.7)" fill="${fg}">${type}</g>
    ${text(310, "The open-source database")}
    ${text(368, "for AI agents")}
  </g>`, `Rowset — ${tagline}`);
  }
  const width = Math.min(w * (header ? 0.38 : 0.57), h * 1.55);
  const scale = width / 1638;
  const center = header ? w * 0.55 : w / 2;
  const y = (h - scale * 320) / 2 - (header ? 0 : width * 0.052);
  const fan = Math.min(w * (header ? 0.3 : 0.35), h * 0.94);
  const corner = `<g transform="translate(${-fan*0.21} ${h-fan*0.69}) scale(${fan/364})" fill="${orange}">${mark}</g>`;
  return svg(w, h, `<rect width="${w}" height="${h}" fill="${bg}"/>
  ${corner}
  <g transform="translate(${w} ${h}) rotate(180)">${corner}</g>
  <g transform="translate(${center-width/2} ${y}) scale(${scale})">${logo(fg)}</g>
  ${header ? "" : `<text x="${center}" y="${y+width*0.305}" font-family="Liberation Sans, Arial, sans-serif" font-size="${width*0.049}" fill="${fg}" text-anchor="middle">${tagline}</text>`}`,
  header ? "Rowset" : `Rowset — ${tagline}`);
}

try {
  save("Brand-guide.md", readFileSync(join(images, "Brand-guide.md")));
  save("site.webmanifest", readFileSync(join(images, "site.webmanifest")));
  for (const [name, color, symbol] of [
    ["rowset", ink, orange], ["rowset-dark", white, orange],
    ["rowset-black", "#000000", "#000000"], ["rowset-white", white, white],
  ]) {
    const source = svg(1638, 320, logo(color, symbol));
    save(name + ".svg", source, name === "rowset" || name === "rowset-dark");
    save(name + ".png", png(source, 3276));
  }
  for (const name of ["folio", "rowset-wordmark"]) {
    const source = readFileSync(join(images, name + ".svg"), "utf8");
    save(name + ".svg", source);
    save(name + ".png", png(source, name === "folio" ? 1456 : 2440));
  }
  for (const color of ["black", "white"]) {
    save(`folio-${color}.svg`, svg(364, 320, `<g fill="${color}">${mark}</g>`));
  }

  save("logo.png", png(icon(512, "none", 0.94), 512), true);
  save("apple-touch-icon.png", png(icon(180, paper, 0.68), 180), true);
  for (const size of [192, 512, 1024]) {
    save(`app-icon-${size}.png`, png(icon(size, paper, 0.68), size), size !== 1024);
  }
  for (const [name, bg, color] of [["light", paper, orange], ["dark", ink, orange], ["orange", orange, ink]]) {
    save(`avatar-${name}.png`, png(icon(1080, bg, 0.61, color), 1080));
  }
  const favicon = icon(64, "none", 0.98);
  save("favicon.svg", favicon, true);
  const layers = [16, 32, 48].map(size => {
    const name = `favicon-${size}x${size}.png`;
    save(name, png(favicon, size), size !== 48);
    return join(kit, name);
  });
  save("favicon.ico", execFileSync("magick", [...layers, "ico:-"]), true);

  for (const [name, w, h, dark, header] of [
    ["rowset-social-card", 1200, 630],
    ["github-preview", 1280, 640, true],
    ["post-landscape", 1600, 900, true],
    ["post-square", 1080, 1080],
    ["post-portrait", 1080, 1350, true],
    ["story", 1080, 1920],
    ["x-header", 1500, 500, true, true],
    ["linkedin-header", 1584, 396, false, true],
    ["linkedin-company-cover", 1128, 191, true, true],
    ["github-header", 1600, 400, false, true],
  ]) {
    const source = poster(w, h, dark, header);
    const publish = name === "rowset-social-card";
    save(name + ".svg", source, publish);
    save(name + ".png", png(source, w), publish);
  }

  // Stable zip metadata for repeatable exports.
  for (const name of files) utimesSync(join(kit, name), 946684800, 946684800);
  const archive = execFileSync("zip", ["-Xq", "-", ...files], {
    cwd: kit, env: { ...process.env, TZ: "UTC" }, maxBuffer: 8e6,
  });
  writeFileSync(join(images, "rowset-media-kit.zip"), archive);
} finally {
  rmSync(kit, { recursive: true, force: true });
}
