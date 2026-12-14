import React, { useMemo, useState } from "react";
import {
  Box,
  Sparkles,
  SlidersHorizontal,
  CheckCircle2,
  Scissors,
  Layers,
  Store,
  BookOpen,
  ArrowUpRight,
  Check,
  RefreshCw,
  Download,
  ImagePlus,
  Network,
  Shapes,
  AlertCircle,
} from "lucide-react";
import { Model, Projection } from "./Model";
import { sizes, matches, designs, geometry } from "./designs";
import { api } from "./client";
import { Choice, Field } from "./Controls";
import { letter, format, shops, materials } from "./data";
import { Dialog } from "./Dialogs";
import { download } from "./export";
export const defaults = {
  type: "shelf",
  scale: 1,
  material: "Birch plywood",
  thickness: 12,
  budget: 800,
};
export const sourceName = (s) =>
  s.name || shops.find((x) => x.id === s.shop)?.name || s.id;
export function findDesigns(params, inventory) {
  return designs.map((d) => matches({ ...params, type: d.id }, inventory));
}
export default function Studio({
  openLab,
  prefs,
  setPrefs,
  inventory,
  synced,
  network,
  openPlan,
  exchange,
  custom,
  reset,
  customize,
  resume,
}) {
  const [brief, setBrief] = useState(""),
    [pending, busy] = useState(false),
    [note, message] = useState(""),
    [highlight, pick] = useState(null),
    [panel, tab] = useState("Offcuts"),
    [modal, show] = useState(false);
  const edit = (v) => {
    pick(null);
    message("");
    setPrefs({ ...prefs, ...v });
  };
  const list = useMemo(() => findDesigns(prefs, inventory), [prefs, inventory]);
  const current = list.find((x) => x.model.id === prefs.type),
    { model, p, plan, fit } = current;
  const related = useMemo(
    () =>
      fit
        ? null
        : [0, 1, 2]
            .map((scale) => matches({ ...prefs, scale }, inventory))
            .find((x) => x.fit),
    [fit, inventory, prefs],
  );
  const [w, h, d] = model.size;
  const stockInfo = custom
    ? "Selected sheets"
    : synced === null
      ? "Sample inventory"
      : synced.length + " workshops synced";
  async function suggest(e) {
    e.preventDefault();
    busy(true);
    message("");
    try {
      const ai = await api("design", { brief });
      const params = {
        ...prefs,
        material: ai.material || prefs.material,
        budget: ai.budget ?? prefs.budget,
      };
      const candidates = [prefs.scale, 0, 1, 2].flatMap((scale) =>
        findDesigns({ ...params, scale }, inventory).map((r) => ({
          ...r,
          scale,
        })),
      );
      const found =
        candidates.find((r) => r.fit && (!ai.type || r.model.id === ai.type)) ||
        candidates.find((r) => r.fit);
      const type = found?.model.id || ai.type || prefs.type;
      edit({ ...params, type, scale: found?.scale ?? prefs.scale });
      show(false);
      message(
        found
          ? (type !== ai.type && ai.type
              ? "Requested design unavailable. "
              : "") +
              found.model.name +
              " fits in " +
              sizes[found.scale].toLowerCase() +
              " size for " +
              format(found.plan.price) +
              "."
          : "No full match in the chosen stock. Try a different thickness or budget.",
      );
    } catch (error) {
      message(error.message);
    } finally {
      busy(false);
    }
  }
  function guide() {
    download(
      "KerfPact-" + model.id + ".txt",
      [
        model.name + " • " + sizes[prefs.scale],
        model.size.join(" × ") + " mm (W × H × D)",
        p.material + " " + p.thickness + " mm. Kerf 3 mm. " + stockInfo + ".",
        fit
          ? "Material total " + format(plan.price)
          : "Partial fit. Additional material required.",
        ...model.parts.map(
          (r, i) =>
            letter(i) +
            " " +
            r.name +
            " • " +
            r.q +
            " × " +
            r.w +
            " × " +
            r.h +
            " mm",
        ),
        "Assembly sequence",
        ...model.steps.map((step, i) => i + 1 + ". " + step),
        "Confirm joinery, hardware and material condition before building. These are layout concepts with no structural rating.",
      ].join("\n"),
    );
  }
  return (
    <>
      <div className="lead">
        <div>
          <h1>Design studio</h1>
          <p>Find what you can build with the offcuts available to you.</p>
        </div>
        <div className="actions">
          {resume && (
            <button className="outline" onClick={resume}>
              Resume edit
            </button>
          )}
          <button className="outline" onClick={() => exchange("Add stock")}>
            <ImagePlus />
            Add material
          </button>
          <button
            className="dark"
            onClick={() => {
              show(true);
              message("");
            }}
          >
            <Sparkles />
            Describe a project
          </button>
          <button className="primary" onClick={customize}>
            <SlidersHorizontal />
            Customize in 3D
          </button>
        </div>
      </div>
      <button className="labLaunch" onClick={() => openLab()}>
        <span className="labStamp">
          <Sparkles />
        </span>
        <span>
          <b>Design around my items</b>
          <small>
            Fit your belongings, compare workshop offers and reuse what’s left.
          </small>
        </span>
        <span className="grow" />
        <strong>Open design lab →</strong>
      </button>
      <div className="studio">
        <section className="card choices">
          <header className="cardhead">
            <h2>
              <SlidersHorizontal />
              Design settings
            </h2>
            <div className="grow" />
            <button
              title="Reset settings"
              aria-label="Reset settings"
              className="icon"
              onClick={() => edit(defaults)}
            >
              <RefreshCw />
            </button>
          </header>
          <div className="designfields">
            <label>
              Material
              <Choice
                label="Studio material"
                wood
                value={prefs.material}
                set={(material) => edit({ material })}
                values={[
                  ...new Set([
                    ...materials,
                    ...inventory.map((s) => s.material),
                  ]),
                ]}
              />
            </label>
            <div className="double">
              <label>
                Thickness
                <Choice
                  label="Studio thickness"
                  value={prefs.thickness}
                  set={(thickness) => edit({ thickness })}
                  values={[6, 9, 12, 18]}
                  suffix=" mm"
                />
              </label>
              <label>
                Budget (₹)
                <Field
                  label="Budget"
                  value={prefs.budget}
                  set={(budget) =>
                    edit({
                      budget:
                        budget === "" ? "" : Math.max(0, Math.floor(budget)),
                    })
                  }
                  placeholder="No limit"
                />
              </label>
            </div>
            <label>
              Project size
              <div className="segments">
                {sizes.map((s, i) => (
                  <button
                    key={s}
                    className={prefs.scale === i ? "active" : ""}
                    onClick={() => edit({ scale: i })}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </label>
          </div>
          <div className="choosetitle">
            <h2>
              <Shapes />
              Projects
            </h2>
            <span className="count">
              {list.filter((x) => x.fit).length} fit
            </span>
          </div>
          <div className="designs">
            {list.map(({ model: m, plan: cost, fit: ok }) => (
              <button
                key={m.id}
                className={"designrow " + (prefs.type === m.id ? "chosen" : "")}
                aria-pressed={prefs.type === m.id}
                onClick={() => {
                  edit({ type: m.id });
                  if (innerWidth <= 900)
                    document
                      .querySelector(".concept")
                      ?.scrollIntoView({ behavior: "smooth" });
                }}
              >
                <Projection model={m} material={prefs.material} />
                <div>
                  <b>{m.name}</b>
                  <small>{m.panels.length} parts</small>
                </div>
                <div className="grow" />
                <span>{ok ? format(cost.price) : "No fit"}</span>
                {prefs.type === m.id && <Check />}
              </button>
            ))}
          </div>
          <button className="sourcelink" onClick={custom ? reset : network}>
            <Network />
            {stockInfo}
            <div className="grow" />
            <span>{custom ? "Use sample" : "Manage"}</span>
          </button>
        </section>
        <div className="designright">
          <section className="card concept">
            <header className="cardhead">
              <h2>{model.name}</h2>
              <span className={"badge " + (!fit ? "warning" : "")}>
                {fit ? <Check /> : <AlertCircle />}
                {fit ? "Fits inventory" : "Partial fit"}
              </span>
              <div className="grow" />
              <span className="dimensions">
                {w} × {h} × {d} mm
              </span>
            </header>
            <Model
              model={model}
              material={prefs.material}
              highlight={highlight}
            />
            <div className="designfoot">
              <div>
                <small>Material cost</small>
                <strong>{format(plan.price)}</strong>
              </div>
              <div>
                <small>Sheets</small>
                <strong>{plan.pages.length}</strong>
              </div>
              <div>
                <small>Utilization</small>
                <strong>{plan.utilization.toFixed(1)}%</strong>
              </div>
              <div className="grow" />
              <button className="primary" onClick={() => openPlan(p)}>
                <Scissors />
                View cut plan
              </button>
            </div>
          </section>
          {(note || !fit) && (
            <div className="card studioalert">
              {!fit
                ? plan.missing.length +
                  " pieces unplaced. " +
                  (related
                    ? "Another size fits."
                    : "Try other material or a higher budget.")
                : note}
              {related && (
                <button
                  className="outline"
                  onClick={() =>
                    edit({
                      scale: sizes.findIndex(
                        (_, scale) =>
                          geometry(prefs.type, scale, prefs.thickness)
                            .size[0] === related.model.size[0],
                      ),
                    })
                  }
                >
                  Use {related.model.size[0]} mm width
                </button>
              )}
            </div>
          )}
          <section className="card details">
            <div className="line">
              <div className="tabs">
                {[
                  ["Offcuts", Layers],
                  ["Parts", Box],
                  ["Assembly", BookOpen],
                ].map(([t, Icon]) => (
                  <button
                    key={t}
                    className={panel === t ? "active" : ""}
                    onClick={() => {
                      tab(t);
                      pick(null);
                    }}
                  >
                    <Icon />
                    {t}
                  </button>
                ))}
              </div>
              <div className="grow" />
              <button
                className="icon"
                onClick={guide}
                aria-label="Download assembly guide"
                title="Download assembly guide"
              >
                <Download />
              </button>
            </div>
            {panel === "Offcuts" && (
              <>
                {plan.pages.map(({ sheet: s }) => (
                  <div key={s.id} className="match">
                    <i className={"swatch wood " + p.material.split(" ")[0]} />
                    <div>
                      <b>
                        {s.material} · {s.thickness} mm
                      </b>
                      <small>
                        {s.w} × {s.h} mm · {s.id}
                      </small>
                    </div>
                    <div className="grow" />
                    <span>
                      <Store />
                      {sourceName(s)}
                    </span>
                    <b>{format(s.price)}</b>
                  </div>
                ))}
                {!plan.pages.length && <p>No sheet fits these settings.</p>}
              </>
            )}
            {panel === "Parts" &&
              model.parts.map((r, i) => (
                <button
                  key={i}
                  aria-pressed={highlight === i}
                  className={
                    "match partfocus " + (highlight === i ? "selected" : "")
                  }
                  onClick={() => pick(highlight === i ? null : i)}
                >
                  <i className="letter">{letter(i)}</i>
                  {r.name}
                  <div className="grow" />
                  {r.w} × {r.h} mm <b>× {r.q}</b>
                </button>
              ))}
            {panel === "Assembly" && (
              <>
                <ol>
                  {model.steps.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ol>
                <p>
                  Concept dimensions only. Check material, joints and mounting
                  before building. Hardware is excluded.
                </p>
              </>
            )}
          </section>
        </div>
      </div>
      {modal && (
        <Dialog title="Describe a project" close={() => show(false)}>
          <form onSubmit={suggest}>
            <p>
              Describe what you need. Mistral reads your brief, then KerfPact
              checks every design against your available sheets.
            </p>
            <textarea
              aria-label="Project brief"
              placeholder="What can I make for my desk with ₹800?"
              maxLength={400}
              value={brief}
              onChange={(e) => setBrief(e.target.value)}
            />
            <div className="suggestions">
              {[
                "A compact desk organizer under ₹200",
                "A birch bookshelf for ₹800",
              ].map((v) => (
                <button type="button" key={v} onClick={() => setBrief(v)}>
                  {v}
                </button>
              ))}
            </div>
            <small>
              Only the brief goes to Mistral. Uses one shared AI request.
            </small>
            {note && <p className="error">{note}</p>}
            <button className="primary" disabled={!brief.trim() || pending}>
              <Sparkles />
              {pending ? "Checking designs…" : "Find a design"}
            </button>
          </form>
        </Dialog>
      )}
    </>
  );
}
