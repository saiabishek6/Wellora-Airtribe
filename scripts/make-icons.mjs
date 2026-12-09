// Renders the Wellora mark to the PNG sizes browsers and phones ask for.
// Run: node scripts/make-icons.mjs
import sharp from "sharp";

const mark = (bg, rx, scale = 1) => {
  const pad = (40 - 40 * scale) / 2;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40">
  <rect width="40" height="40" rx="${rx}" fill="${bg}"/>
  <g transform="translate(${pad} ${pad}) scale(${scale})">
    <circle cx="24" cy="9" r="6" fill="#D9A441"/>
    <path d="M20 36C20 26 14 19 5 18c0 9 6 16 15 18z" fill="#6B8F5E"/>
    <path d="M20 36c0-10 6-17 15-18 0 9-6 16-15 18z" fill="#8FB07F"/>
  </g></svg>`);
};

const out = [
  ["public/icon-192.png", 192, mark("#F7F3EC", 9, 0.86)],
  ["public/icon-512.png", 512, mark("#F7F3EC", 9, 0.86)],
  // Maskable: full-bleed background, mark inside the 80% safe zone
  ["public/icon-maskable-512.png", 512, mark("#F7F3EC", 0, 0.66)],
  ["public/apple-icon.png", 180, mark("#F7F3EC", 0, 0.78)],
  // Small monochrome badge for the Android status bar
  ["public/badge-96.png", 96, Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><circle cx="24" cy="9" r="6" fill="#fff"/><path d="M20 36C20 26 14 19 5 18c0 9 6 16 15 18zM20 36c0-10 6-17 15-18 0 9-6 16-15 18z" fill="#fff"/></svg>`)],
];
for (const [file, size, svg] of out) {
  await sharp(svg, { density: 600 }).resize(size, size).png().toFile(file);
  console.log("wrote", file);
}
