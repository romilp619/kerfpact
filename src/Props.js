import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { catalog } from "./decor";
const ink = 0x242831,
  cream = 0xfaf0da,
  green = 0x446e60,
  clay = 0xdd6845,
  gold = 0xe8ac46,
  silver = 0xb1b7c2;
// Each prop has a local origin at its bottom center.
export function objectMesh(item) {
  const root = new T.Group(),
    kind = item.kind;
  const mesh = (geometry, color, x, y, z) => {
    const o = new T.Mesh(
      geometry,
      new T.MeshStandardMaterial({ color, roughness: 0.64 }),
    );
    o.position.set(x, y, z);
    o.castShadow = true;
    o.receiveShadow = true;
    o.userData.decorId = item.id;
    root.add(o);
    return o;
  };
  const box = (x, y, z, a, b, c, color, r = 1) =>
    mesh(
      r ? new RoundedBoxGeometry(a, b, c, 1, r) : new T.BoxGeometry(a, b, c),
      color,
      x,
      y,
      z,
    );
  const cyl = (x, y, z, a, b, h, c) =>
    mesh(new T.CylinderGeometry(a, b, h, 32), c, x, y, z);
  const disc = (x, y, z, r, d, c) => {
    const m = cyl(x, y, z, r, r, d, c);
    m.rotation.x = Math.PI / 2;
    return m;
  };
  const orb = (x, y, z, a, b, c, col) => {
    const m = mesh(new T.SphereGeometry(1, 16, 12), col, x, y, z);
    m.scale.set(a, b, c);
    return m;
  };
  const screen = (w, h, x, y, z) => {
    const c = document.createElement("canvas");
    c.width = 640;
    c.height = 400;
    const g = c.getContext("2d"),
      gradient = g.createLinearGradient(0, 0, 500, 360);
    gradient.addColorStop(0, "#112544");
    gradient.addColorStop(0.6, "#7a8cd1");
    gradient.addColorStop(1, "#ffc69e");
    g.fillStyle = gradient;
    g.fillRect(0, 0, 640, 400);
    g.fillStyle = "#ffd9ad";
    g.beginPath();
    g.arc(440, 160, 70, 0, Math.PI * 2);
    g.fill();
    for (const [i, col] of [
      "#ef9671",
      "#ad555c",
      "#4e4264",
      "#1c2b43",
    ].entries()) {
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(0, 400);
      for (let a = 0; a <= 640; a += 4)
        g.lineTo(
          a,
          210 +
            i * 45 +
            Math.sin(a / 85 + i * 1.7) * 34 +
            Math.cos(a / 44 + i) * 14,
        );
      g.lineTo(640, 400);
      g.fill();
    }
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    const o = mesh(new T.PlaneGeometry(w, h), 0xffffff, x, y, z);
    o.material.map = map;
    o.material.emissiveMap = map;
    o.material.emissive.set(0x555555);
    o.castShadow = false;
    return o;
  };
  if (kind === "parcel") {
    box(0, 50, 0, 100, 100, 100, 0x639489, 5);
  } else if (kind === "laptop") {
    box(0, 6, 0, 310, 12, 213, silver, 5);
    box(0, 113, -96, 310, 204, 7, ink, 3);
    screen(298, 186, 0, 114, -92);
    box(0, 12, -26, 283, 1, 106, 0x747981);
    for (let j = 0; j < 6; j++)
      for (let i = 0; i < 15; i++) {
        if (j === 5 && i > 4 && i < 10) continue;
        box(
          (i - 7) * 18.5 + (j === 5 && i === 4 ? 46 : 0),
          13,
          -69 + j * 17,
          j === 5 && i === 4 ? 109 : 16.8,
          1.6,
          15,
          ink,
          0,
        );
      }
    box(0, 12, 65, 117, 1, 66, 0x929aa8);
    box(0, 12.6, 65, 114, 0.5, 63, silver);
  } else if (["phone", "tablet"].includes(kind)) {
    const [, w, h, d] = catalog[kind];
    box(0, h / 2, 0, w, h, d, ink, 4);
    screen(w - 8, d - 8, 0, h + 0.1, 0).rotation.x = -Math.PI / 2;
  } else if (kind === "books") {
    for (const [i, color] of [green, cream, clay, ink, gold].entries()) {
      const h = [132, 144, 118, 126, 137][i],
        x = -34 + i * 17;
      box(x, h / 2, 0, 16, h, 94, color, 1.5);
      box(x, h - 1, 1, 13, 1, 86, cream);
      for (const y of [10, 14, h - 12, h - 17])
        box(x, y, 47, 12, 1, 0.5, i === 1 ? clay : cream, 0);
    }
  } else if (kind === "plant") {
    cyl(0, 19, 0, 29, 21, 38, clay);
    cyl(0, 38, 0, 31, 31, 7, 0xce5338);
    cyl(0, 42, 0, 27, 27, 2, 0x4b3528);
    for (let i = 0; i < 15; i++) {
      const a = i * 2.4,
        h = 26 + (i % 4) * 7;
      const leaf = orb(
        Math.cos(a) * 14,
        47 + h,
        Math.sin(a) * 14,
        8,
        h,
        5,
        [green, 0x638448, 0x8eac67][i % 3],
      );
      leaf.quaternion.setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        new T.Vector3(Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5).normalize(),
      );
    }
  } else if (kind === "vase") {
    orb(0, 40, 0, 29, 40, 29, green);
    cyl(0, 86, 0, 10, 13, 57, green);
    cyl(0, 114, 0, 13, 13, 4, gold);
  } else if (kind === "clock") {
    box(0, 4, 0, 54, 8, 37, ink);
    disc(0, 45, 0, 40, 27, green);
    disc(0, 45, 14, 36, 2, cream);
    for (let i = 0; i < 12; i++)
      disc(
        30 * Math.cos((i * Math.PI) / 6),
        45 + 30 * Math.sin((i * Math.PI) / 6),
        16,
        1.5,
        1,
        ink,
      );
    box(0, 53, 16, 3, 19, 2, ink);
    box(9, 45, 16, 22, 3, 2, ink);
    disc(0, 45, 17, 3, 2, clay);
  } else if (kind === "camera") {
    box(0, 31, -10, 112, 62, 51, ink, 6);
    box(0, 54, -10, 112, 16, 51, silver);
    box(0, 64, -10, 43, 12, 32, ink);
    disc(0, 30, 22, 27, 27, 0x363a40);
    disc(0, 30, 35, 23, 3, silver);
    disc(0, 30, 37, 19, 2, 0x142b3a);
  } else if (kind === "basket") {
    box(0, 44, 0, 144, 88, 103, 0xb48758, 8);
    for (let i = 0; i < 10; i++)
      box(0, 5 + i * 8.5, 0, 145, 4, 104, 0xd3a572, 2);
    box(0, 60, 52, 41, 13, 2, 0x60432b, 1);
  } else if (kind === "towels" || kind === "notes") {
    const [, w, h, d] = catalog[kind];
    for (let i = 0; i < 4; i++)
      box(
        0,
        ((i + 0.5) * h) / 4,
        0,
        w,
        h / 4,
        d,
        [green, cream, 0xe3b87c, 0xed9e84][i],
        h / 10,
      );
  } else if (kind === "pens") {
    for (let i = 0; i < 6; i++) {
      const x = ((i % 3) - 1) * 12,
        y = 140 + (i % 3) * 8,
        z = ((i % 2) - 0.5) * 13;
      cyl(x, y / 2, z, 4, 4, y, [gold, green, clay][i % 3]);
      cyl(x, y + 5, z, 0, 4, 10, cream);
    }
  } else if (kind === "ruler") {
    box(0, 98, 0, 29, 196, 13, 0xe3bd80);
    for (let i = 0; i < 38; i++)
      box(-10, 5 + i * 5, 6.6, i % 2 ? 6 : 10, 1, 1, ink, 0);
  } else if (kind === "frame") {
    box(0, 4, 0, 70, 8, 34, 0x764327);
    box(0, 58, 0, 92, 116, 8, 0x764327);
    box(0, 58, 4, 83, 106, 1, cream);
    screen(72, 91, 0, 58, 5);
  } else if (kind === "mug") {
    cyl(-12, 43, 0, 38, 34, 86, cream);
    cyl(-12, 86, 0, 34, 34, 1, 0x63442e);
    mesh(new T.TorusGeometry(18, 5, 12, 26), cream, 27, 50, 0);
  }
  const bounds = new T.Box3().setFromObject(root),
    center = bounds.getCenter(new T.Vector3()),
    size = bounds.getSize(new T.Vector3());
  root.position.set(-center.x, -bounds.min.y, -center.z);
  const outer = new T.Group();
  outer.add(root);
  const [w, h, d] = item.dims || catalog[kind].slice(1);
  outer.scale
    .set(w / size.x, h / size.y, d / size.z)
    .multiplyScalar(item.scale / 100);
  outer.rotation.y = (item.turn * Math.PI) / 2;
  outer.position.set(item.x, item.y, item.z);
  outer.name = catalog[kind][0];
  return outer;
}
