import React from "react";
import {
  Layers,
  Plus,
  Trash2,
  ChevronDown,
  SlidersHorizontal,
  RotateCw,
  ScanLine,
  Sparkles,
  LayoutGrid,
  Info,
  Scissors,
} from "lucide-react";
import { materials, letter } from "./data.js";
import { total } from "./solver.js";
export function Field({
  label,
  value,
  set,
  unit = "",
  placeholder = "",
  max = 10000,
}) {
  return (
    <div className="field">
      <input
        aria-label={label}
        type="number"
        min="0"
        max={max}
        inputMode="numeric"
        value={value}
        placeholder={placeholder}
        onChange={(e) =>
          set(e.target.value === "" ? "" : Number(e.target.value))
        }
      />
      {unit && <span>{unit}</span>}
    </div>
  );
}
export function Choice({
  label,
  value,
  set,
  values,
  suffix = "",
  wood = false,
}) {
  return (
    <div className={"choice " + (wood ? "withwood" : "")}>
      {wood && <i className={"wood " + value.split(" ")[0]} />}
      <select
        aria-label={label}
        value={value}
        onChange={(e) =>
          set(typeof value === "number" ? +e.target.value : e.target.value)
        }
      >
        {values.map((v) => (
          <option key={v} value={v}>
            {v}
            {suffix}
          </option>
        ))}
      </select>
      <ChevronDown />
    </div>
  );
}
export function MaterialFields({ p, change, stock = false }) {
  return (
    <>
      <label>
        Material
        <Choice
          label="Material"
          value={p.material}
          set={(material) => change({ material })}
          values={materials}
          wood
        />
      </label>
      <div className="double">
        <label>
          Thickness
          <Choice
            label="Thickness"
            value={p.thickness}
            set={(thickness) => change({ thickness })}
            values={[6, 9, 12, 18]}
            suffix=" mm"
          />
        </label>
        {stock ? (
          <label>
            Price (₹)
            <Field
              label="Price"
              value={p.price}
              set={(price) => change({ price })}
            />
          </label>
        ) : (
          <label>
            <span>
              Cut kerf{" "}
              <Info size={14} aria-label="Width removed by each cut">
                <title>Width removed by the blade between parts</title>
              </Info>
            </span>
            <Field
              label="Cut kerf"
              value={p.kerf}
              unit="mm"
              set={(kerf) => change({ kerf })}
            />
          </label>
        )}
      </div>
    </>
  );
}
export default function Controls({ p, change, go, modal, busy }) {
  const update = (i, f, v) =>
    change({ parts: p.parts.map((r, j) => (i === j ? { ...r, [f]: v } : r)) });
  return (
    <section className="card controls">
      <header className="cardhead">
        <h2>
          <Layers />
          Material settings
        </h2>
        <div className="grow" />
        <button
          className="icon"
          title="Budget and edge margin"
          aria-label="More settings"
          onClick={() => modal("options")}
        >
          <SlidersHorizontal />
        </button>
      </header>
      <div className="fields">
        <MaterialFields p={p} change={change} />
        {(p.budget !== "" || p.margin > 0) && (
          <button className="plain limits" onClick={() => modal("options")}>
            {[
              p.budget !== "" ? "₹" + p.budget + " budget" : "",
              p.margin > 0 ? p.margin + " mm margin" : "",
            ]
              .filter(Boolean)
              .join(" · ")}{" "}
            <SlidersHorizontal />
          </button>
        )}
      </div>
      <div className="parts">
        <div className="line">
          <h2>
            <Scissors />
            Cut list
          </h2>
          <span className="count">
            {total(p)} {total(p) === 1 ? "piece" : "pieces"}
          </span>
          <div className="grow" />
          <button className="textbtn" onClick={() => modal("agent")}>
            <Sparkles />
            Ask AI
          </button>
        </div>
        <div className="partrow labels">
          <span>Part</span>
          <span>Width</span>
          <span>Height</span>
          <span>Qty</span>
        </div>
        {p.parts.map((r, i) => (
          <div className="partrow" key={i}>
            <span className="letter">{letter(i)}</span>
            {["w", "h", "q"].map((f, j) => (
              <Field
                key={f}
                label={letter(i) + " " + ["width", "height", "quantity"][j]}
                value={r[f]}
                set={(v) => update(i, f, v)}
              />
            ))}
            <button
              className="icon delete"
              aria-label={"Remove part " + letter(i)}
              onClick={() =>
                change({ parts: p.parts.filter((_, j) => i !== j) })
              }
            >
              <Trash2 />
            </button>
          </div>
        ))}
        <button
          className="add"
          disabled={p.parts.length >= 26}
          onClick={() =>
            change({ parts: [...p.parts, { w: "", h: "", q: 1 }] })
          }
        >
          <Plus />
          Add part
        </button>
      </div>
      <div className="controlbottom">
        <button
          className="rotation"
          role="switch"
          aria-checked={p.rotate}
          onClick={() => change({ rotate: !p.rotate })}
        >
          <RotateCw />
          Allow rotation
          <div className="grow" />
          <i />
        </button>
        <button disabled={busy} className="primary optimize" onClick={go}>
          <LayoutGrid />
          {busy ? "Optimizing…" : "Optimize layout"}
        </button>
      </div>
    </section>
  );
}
