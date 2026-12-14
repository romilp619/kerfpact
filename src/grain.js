// Analytic birch veneer texture with wavy growth bands and fine fibres.
import { finishColor } from "./furniture.js";
const surfaces = new Map(),
  urls = new Map();
export function veneer(material = "Birch plywood") {
  if (!urls.has(material))
    urls.set(material, veneerCanvas(material).toDataURL("image/jpeg", 0.91));
  return urls.get(material);
}
export function veneerCanvas(material = "Birch plywood") {
  if (surfaces.has(material)) return surfaces.get(material);
  const base = finishColor("Natural", material);
  const [r, g, b] = base
    .slice(1)
    .match(/../g)
    .map((s) => parseInt(s, 16));
  const c = document.createElement("canvas"),
    w = (c.width = 1400),
    h = (c.height = 850);
  const ctx = c.getContext("2d"),
    img = ctx.createImageData(w, h);
  if (material === "Acrylic") {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    surfaces.set(material, c);
    return c;
  }
  let seed = 44477;
  const rand = () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const ns = Float32Array.from({ length: 65536 }, () => rand() - 0.5);
  function noise(x, y) {
    const i = Math.floor(x),
      j = Math.floor(y),
      f = x - i,
      g = y - j,
      a = (i + 256 * j) & 65535;
    return (
      (1 - g) * (ns[a] * (1 - f) + ns[(a + 1) & 65535] * f) +
      g * (ns[(a + 256) & 65535] * (1 - f) + ns[(a + 257) & 65535] * f)
    );
  }
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const yy =
        y +
        8 * Math.sin(x * 0.004 + y * 0.018) +
        6 * noise(x / 330, y / 65) +
        1.4 * noise(x / 80, y / 22) +
        0.5 * noise(x / 11, y / 5);
      const z =
        yy +
        0.00004 * (x - 620) * (x - 620) * Math.sin(y * 0.016) +
        14 * Math.cos(0.025 * yy);
      const line = Math.sin(z * 0.45 + noise(x / 110, yy / 40) * 2);
      const band = Math.pow((1 + line) / 2, 9);
      const shade =
        (material === "MDF" ? 0.16 : 1) *
        (12 * noise(x / 490, yy / 48) +
          14 * noise(x / 200, yy / 8) +
          10 * noise(x / 50, yy * 1.35) +
          9 * noise(x / 15, yy * 2) +
          12 * (rand() - 0.5) -
          band * (10 + 12 * noise(x / 300, yy / 80)) +
          2 * Math.sin(yy * 1.8));
      img.data[i++] = r + shade * 0.63;
      img.data[i++] = g + shade;
      img.data[i++] = b + shade * 1.2;
      img.data[i++] = 255;
    }
  ctx.putImageData(img, 0, 0);
  surfaces.set(material, c);
  return c;
}
