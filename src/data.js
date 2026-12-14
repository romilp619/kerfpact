export const materials = [
  "Birch plywood",
  "MDF",
  "Oak plywood",
  "Acrylic",
  "Plywood",
];
export const shops = [
  {
    id: "grainworks",
    name: "Grainworks",
    area: "Indiranagar",
    time: "10 am – 6 pm",
  },
  { id: "formlab", name: "FormLab", area: "Koramangala", time: "9 am – 5 pm" },
  { id: "remake", name: "ReMake", area: "HSR Layout", time: "11 am – 7 pm" },
];
export const initial = {
  material: materials[0],
  thickness: 12,
  kerf: 3,
  margin: 0,
  rotate: true,
  budget: "",
  parts: [
    { w: 560, h: 310, q: 2 },
    { w: 360, h: 210, q: 3 },
    { w: 260, h: 120, q: 4 },
  ],
};
export function samples(shop) {
  const idx = shops.findIndex((s) => s.id === shop);
  const group = [
    [
      [1200, 680, 480],
      [810, 500, 270],
      [410, 310, 120, 6],
    ],
    [
      [900, 640, 390],
      [590, 340, 155],
      [210, 310, 60, 6],
    ],
    [
      [760, 540, 295],
      [540, 310, 135],
      [202, 310, 45, 6],
    ],
  ][idx];
  const rows = [
    ...group,
    ...materials
      .slice(0, 4)
      .flatMap((_, m) =>
        [6, 9, 12, 18]
          .filter((t) => !(m === 0 && (t === 12 || t === 6)))
          .map((t) => [
            [1220, 915, 600][idx],
            [760, 610, 440][idx],
            Math.round(([560, 410, 190][idx] * (1 + m * 0.2) * t) / 12),
            t,
            m,
          ]),
      ),
  ];
  return rows.map(([w, h, price, t = 12, m = 0], i) => ({
    shop,
    id: shop[0].toUpperCase() + String(i + 1).padStart(2, "0"),
    w,
    h,
    price,
    thickness: t,
    material: materials[m],
    available: true,
  }));
}
export const stock = shops.flatMap((x) => samples(x.id));
export const localUrls = Object.fromEntries(
  shops.map((x, i) => [x.id, "http://127.0.0.1:" + (5181 + i)]),
);
export const format = (n) => "₹" + n.toLocaleString("en-IN");
export const letter = (i) => String.fromCharCode(65 + i);
export function validInventory(rows, id) {
  return (
    Array.isArray(rows) &&
    rows.length <= 50 &&
    new Set(rows.map((s) => s?.id)).size === rows.length &&
    rows.every(
      (s) =>
        s &&
        s.shop === id &&
        /^[A-Z0-9-]{1,16}$/.test(s.id) &&
        materials.includes(s.material) &&
        Number.isInteger(s.price) &&
        s.price >= 0 &&
        s.price <= 1e6 &&
        [6, 9, 12, 18].includes(s.thickness) &&
        [s.w, s.h].every((n) => Number.isInteger(n) && n > 0 && n <= 10000) &&
        typeof s.available === "boolean",
    )
  );
}
