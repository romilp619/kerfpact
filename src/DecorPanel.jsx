import React, { useState } from "react";
import {
  Laptop,
  Tablet,
  Smartphone,
  BookOpen,
  Flower2,
  Amphora,
  Clock,
  ShoppingBasket,
  Layers,
  Camera,
  Pencil,
  StickyNote,
  Ruler,
  Image,
  Coffee,
  Trash2,
  RotateCw,
  Sparkles,
} from "lucide-react";
import {
  catalog,
  collections,
  layoutDecor,
  surfaces,
  place,
  preset,
} from "./decor";
const icons = {
  laptop: Laptop,
  tablet: Tablet,
  phone: Smartphone,
  books: BookOpen,
  plant: Flower2,
  vase: Amphora,
  clock: Clock,
  basket: ShoppingBasket,
  towels: Layers,
  camera: Camera,
  pens: Pencil,
  notes: StickyNote,
  ruler: Ruler,
  frame: Image,
  mug: Coffee,
};
export default function DecorPanel({
  spec,
  model,
  commit,
  selected,
  pick,
  drawer,
}) {
  const [error, fail] = useState(""),
    [scale, size] = useState(100);
  const rows = layoutDecor(spec, model).filter(
      (q) => !drawer || q.path === drawer.path,
    ),
    areas = surfaces(model);
  const options = drawer
    ? ["phone", "notes", "camera", "tablet", "books", "towels"]
    : collections[spec.type];
  const item = rows.find((x) => x.id === selected) || rows.at(-1);
  function change(make, label, id) {
    try {
      const decor = make();
      commit({ ...spec, decor }, label);
      pick(id || decor.at(-1)?.id || null);
      fail("");
    } catch (e) {
      fail(e.message);
    }
  }
  const patch = (values) =>
    change(
      () => spec.decor.map((x) => (x.id === item.id ? { ...x, ...values } : x)),
      "Adjusted decor",
      item.id,
    );
  return (
    <div className="edpad library">
      {drawer ? (
        <div className="insideDrawer">
          <b>Inside the drawer</b>
          <small>
            {drawer.W} × {drawer.D} mm floor · {drawer.H} mm clear height
          </small>
        </div>
      ) : (
        <button
          className="dark"
          onClick={() => change(() => preset(spec, model), "Styled project")}
        >
          <Sparkles />
          {rows.length ? "Restyle scene" : "Style for me"}
        </button>
      )}
      <p>
        {drawer
          ? "Choose an item to put inside. Close the drawer to store it."
          : "Choose a prop for your " +
            model.name.toLowerCase() +
            ". Props never affect the cut list."}
      </p>
      <div className="segments">
        {[50, 75, 100].map((n) => (
          <button
            key={n}
            className={scale === n ? "active" : ""}
            onClick={() => size(n)}
          >
            {n}%
          </button>
        ))}
      </div>
      <div className="edparts">
        {options.map((kind) => {
          const Icon = icons[kind];
          return (
            <button
              key={kind}
              title={catalog[kind].slice(1).join(" × ") + " mm at full scale"}
              onClick={() =>
                change(
                  () =>
                    place(
                      spec,
                      model,
                      { id: crypto.randomUUID(), kind, turn: 0, scale },
                      drawer?.path,
                      !!drawer,
                    ),
                  "Added " + catalog[kind][0],
                )
              }
            >
              <Icon />
              {catalog[kind][0]}
            </button>
          );
        })}
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {item && (
        <>
          <label>
            Scene objects
            <select
              aria-label="Scene objects"
              value={item.id}
              onChange={(e) => pick(e.target.value)}
            >
              {rows.map((r, i) => (
                <option key={r.id} value={r.id}>
                  {i + 1}. {r.name || catalog[r.kind][0]}
                  {r.issue ? " · Check fit" : ""}
                </option>
              ))}
            </select>
          </label>
          <label>
            Surface
            <select
              aria-label="Surface"
              value={item.area ? item.path : ""}
              onChange={(e) =>
                change(
                  () =>
                    place(
                      spec,
                      model,
                      spec.decor.find((q) => q.id === item.id),
                      e.target.value,
                      true,
                    ),
                  "Moved prop",
                  item.id,
                )
              }
            >
              {!item.area && <option value="">Select surface</option>}
              {areas.map((s) => (
                <option key={s.path} value={s.path}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <b>
            {item.w} × {item.h} × {item.d} mm
          </b>
          {item.issue && (
            <p className="error" role="alert">
              {item.issue} Hidden until it fits.
            </p>
          )}
          {["scale", "u", "v"].map((key, i) => (
            <label key={key + item.id}>
              {
                ["Scale · " + item.scale + "%", "Left / right", "Back / front"][
                  i
                ]
              }
              <input
                aria-label={
                  [
                    "Object size",
                    "Object horizontal position",
                    "Object depth position",
                  ][i]
                }
                type="range"
                min={i ? -100 : 30}
                max={i ? 100 : 150}
                step={5}
                value={item[key]}
                onChange={(e) => patch({ [key]: +e.target.value })}
              />
            </label>
          ))}
          <div className="line">
            <button
              className="outline"
              onClick={() => patch({ turn: (item.turn + 1) % 4 })}
            >
              <RotateCw />
              Rotate
            </button>
            <button
              className="outline"
              aria-label="Remove prop"
              onClick={() =>
                change(
                  () => spec.decor.filter((x) => x.id !== item.id),
                  "Removed prop",
                )
              }
            >
              <Trash2 />
            </button>
          </div>
          <button
            onClick={() =>
              change(
                () =>
                  drawer
                    ? spec.decor.filter((q) => q.path !== drawer.path)
                    : [],
                drawer ? "Emptied drawer" : "Cleared decor",
              )
            }
          >
            {drawer ? "Empty drawer" : "Clear decor"}
          </button>
        </>
      )}
    </div>
  );
}
