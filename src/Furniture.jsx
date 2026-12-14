import React, { useEffect, useState, useMemo, useRef } from "react";
import {
  ChevronLeft,
  History,
  Undo2,
  Redo2,
  Save,
  Download,
  Box,
  PanelTop,
  PanelLeft,
  Columns2,
  DoorClosed,
  Square,
  BetweenVerticalStart,
  Plus,
  Layers,
  Scan,
  Check,
  Trash2,
  SlidersHorizontal,
  Scissors,
  Network,
  Sparkles,
  Send,
  Palette,
  Ruler,
  PackageOpen,
  Scale,
  Lightbulb,
  TriangleAlert,
  GripVertical,
  MonitorSmartphone,
  BookOpen,
  Focus,
  ArrowLeftRight,
  RefreshCw,
} from "lucide-react";
import { Choice } from "./Controls";
import { Dialog } from "./Dialogs";
import { Projection } from "./Model";
import DecorPanel from "./DecorPanel";
import ColourPicker from "./ColourPicker";
import { veneer } from "./grain";
import { catalog, layoutDecor } from "./decor";
import Viewport from "./Viewport";
import { stock, materials, format, shops } from "./data";
import {
  alter,
  chooseCell,
  build,
  components,
  componentNames,
  finishes,
  finishColor,
  result,
  alternatives,
  leaves,
} from "./furniture";
import { describe, localEdits, applyEdits } from "./edits";
import { download } from "./export";
import { api } from "./client";
import { Drawing } from "./Board";
import { Room } from "./Room";
import "./furniture.css";
const icons = {
  shelf: PanelTop,
  divider: PanelLeft,
  door: DoorClosed,
  drawer: PackageOpen,
  legs: BetweenVerticalStart,
  back: Square,
};
function NumberBox({ label, value, set, empty = false }) {
  const [draft, write] = useState(String(value));
  useEffect(() => write(String(value)), [value]);
  function apply() {
    const v = draft === "" && empty ? "" : Number(draft);
    if (v !== value) set(v);
    write(String(value));
  }
  return (
    <label>
      {label}
      <input
        aria-label={label}
        type="number"
        inputMode="numeric"
        min="0"
        value={draft}
        onChange={(e) => write(e.target.value)}
        placeholder="Any"
        onBlur={apply}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") write(String(value));
        }}
      />
    </label>
  );
}
function Summary({ data, title }) {
  const { model, spec, plan, fit } = data;
  return (
    <article className="edSummary">
      <b>{title}</b>
      <Projection model={model} material={spec.material} />
      <small>{model.size.join(" × ")} mm</small>
      <small>
        {spec.material} · {spec.thickness} mm · {spec.finish}
      </small>
      <strong>
        {format(plan.price)}
        {!fit ? " partial" : ""}
      </strong>
      <small>
        {plan.placed}/{model.panels.length} parts ·{" "}
        {plan.utilization.toFixed(1)}% used
      </small>
      <small>
        {plan.pages.length} sheets ·{" "}
        {((plan.area - plan.used) / 1e6).toFixed(3)} m² unused
      </small>
    </article>
  );
}
export default function Furniture({
  openLab,
  workspace,
  setWorkspace,
  inventory,
  network,
  back,
  openPlan,
  saveDesign,
  notify,
  stockInfo,
}) {
  const { past, spec, future } = workspace;
  const [motion, drag] = useState(null),
    lastMove = useRef(null);
  const [opened, openComponent] = useState(null);
  const designRef = useRef();
  designRef.current = spec;
  const [selected, pick] = useState(null),
    [hovered, hover] = useState(null),
    [modal, dialog] = useState(""),
    [message, tell] = useState(""),
    [brief, write] = useState(""),
    [proposal, preview] = useState(null),
    [pending, wait] = useState(false),
    [name, rename] = useState(""),
    [mode, route] = useState("Local"),
    [scope, paintScope] = useState("All"),
    [tab, switchTab] = useState("Components");
  const current = useMemo(
    () => result(motion || spec, inventory),
    [motion, spec, inventory],
  );
  const { model, plan, fit, p } = current;
  const decor = useMemo(
    () => layoutDecor(motion || spec, model),
    [motion, spec, model],
  );
  const hidden = decor.filter((x) => x.issue).length;
  const [propId, pickProp] = useState(null);
  function inspectProp(id) {
    if (!opened) select(null);
    pickProp(id);
    switchTab("Decor");
  }
  function moveProp(id, u, v) {
    const next = {
      ...spec,
      decor: spec.decor.map((q) => (q.id === id ? { ...q, u, v } : q)),
    };
    if (layoutDecor(next, model).filter((q) => q.issue).length > hidden) return;
    commit(next, "Moved prop");
    inspectProp(id);
  }
  const panel = model.panels.find((x) => x.key === selected),
    target = panel?.group || selected;
  const [livePaint, setLivePaint] = useState(null);
  const paintKey = scope === "Panel" && panel ? panel.key : null;
  const finish = paintKey ? panel.finish : spec.finish;
  function applyFinish(value) {
    setLivePaint(null);
    update(
      paintKey
        ? { paint: { ...spec.paint, [paintKey]: value } }
        : { finish: value, paint: {} },
      value + " finish",
    );
  }
  const cell = model.cells.find((c) => c.path === target);
  const openings = leaves(model);
  const chosen = chooseCell(model, "", target);
  const pendingCell = model.cells.find((c) => c.path === hovered);
  const active = motion || spec,
    focus = active.type;
  const hasLegs = !!spec.legs;
  const options = useMemo(
    () => (modal === "Optimize" ? alternatives(spec, inventory) : []),
    [modal, spec, inventory],
  );
  function commit(next, label) {
    build(next);
    if (JSON.stringify(next) === JSON.stringify(spec)) return;
    setWorkspace({
      spec: next,
      past: [...past.slice(-49), { spec, label }],
      future: [],
    });
    tell("");
    preview(null);
  }
  function safe(fn) {
    try {
      fn();
    } catch (e) {
      tell(e.message);
    }
  }
  function update(changes, label) {
    safe(() => commit({ ...spec, ...changes }, label));
  }
  function select(key) {
    setLivePaint(null);
    pickProp(null);
    if (!opened || model.panels.find((p) => p.key === key)?.group !== opened)
      openComponent(null);
    pick(key);
    tell("");
    if (!model.panels.some((p) => p.key === key)) paintScope("All");
  }
  function add(action, path, offset) {
    if (!components[focus].includes(action)) return;
    safe(() => {
      const where = path || chosen?.path;
      if ((action === "back" && spec.back) || (action === "legs" && hasLegs))
        throw Error("This component is already installed.");
      let next = alter(spec, action, where);
      if (offset != null && ["shelf", "divider"].includes(action))
        next = alter(next, "move", where, offset);
      commit(next, "Added " + componentNames[action]);
      select(
        action === "legs" ? "foot-1-1" : action === "back" ? "back" : where,
      );
    });
  }
  function remove() {
    safe(() => {
      const next =
        target === "legs"
          ? alter(spec, "legs", null, 0)
          : target === "back"
            ? alter(spec, "back", null, false)
            : alter(spec, "remove", target);
      commit(next, "Removed " + panel.name);
      if (cell?.drawer) switchTab("Components");
      select(null);
    });
  }
  function undo() {
    if (!past.length) return;
    const prev = past.at(-1);
    setWorkspace({
      past: past.slice(0, -1),
      spec: prev.spec,
      future: [{ label: prev.label, spec }, ...future],
    });
    select(null);
  }
  function redo() {
    if (!future.length) return;
    const next = future[0];
    setWorkspace({
      past: [...past, { spec, label: next.label }],
      spec: next.spec,
      future: future.slice(1),
    });
    select(null);
  }
  function move(path, n) {
    try {
      const next = alter(spec, "move", path, n);
      lastMove.current = next;
      drag(next);
      select(path);
      tell("");
    } catch {
      tell("Movement limited by adjacent panels.");
    }
  }
  function finishMove(cancel) {
    if (!cancel && lastMove.current)
      commit(lastMove.current, "Moved partition");
    drag(null);
    lastMove.current = null;
  }
  useEffect(() => {
    const handler = (e) => {
      if (modal || /input|textarea|select/i.test(e.target.tagName)) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        e.shiftKey ? redo() : undo();
      }
      if (e.key === "Escape") select(null);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  });
  function compare(next, label) {
    const data = result(next, inventory);
    preview({ data, label });
    dialog("Compare");
    tell("");
  }
  async function assistant(e) {
    e.preventDefault();
    if (!brief.trim() || pending) return;
    wait(true);
    tell("");
    try {
      const edits =
        mode === "Local"
          ? localEdits(brief)
          : (await api("edit", { brief, context: describe(spec, target) }))
              .edits;
      if (spec !== designRef.current)
        throw Error(
          "The design changed while the assistant was working. Preview again to use the new dimensions.",
        );
      const { next, summary } = applyEdits(spec, edits, target);
      compare(next, summary);
    } catch (e) {
      tell(e.message);
    } finally {
      wait(false);
    }
  }
  function guide() {
    download(
      "KerfPact-" + model.id + "-custom.txt",
      [
        model.name + " · " + model.size.join(" × ") + " mm",
        spec.material +
          " " +
          spec.thickness +
          " mm · Kerf " +
          spec.kerf +
          " mm",
        fit
          ? "Sheet cost " + format(plan.price)
          : "Incomplete plan · " + plan.missing.length + " parts missing",
        "Panel · cut size · finish · center XYZ from design center (mm)",
        ...model.panels.map(
          (q) =>
            q.label +
            " " +
            q.name +
            " · " +
            [p.parts[q.i].w, p.parts[q.i].h].join(" × ") +
            " · " +
            q.finish +
            " · " +
            q.pos.join(", "),
        ),
        "Assembly notes",
        ...model.steps,
        "Layout concept only. Check joint allowances, hardware, support and stability before building.",
      ].join("\n"),
    );
  }
  const close = () => {
    dialog("");
    preview(null);
  };
  const removable =
    panel &&
    (cell || target === "legs" || (target === "back" && focus === "shelf"));
  const selectedProp = decor.find((q) => q.id === propId);
  const componentType =
    cell?.content ||
    (cell?.axis != null ? (cell.axis ? "shelf" : "divider") : target);
  const deleteLabel = selectedProp
    ? catalog[selectedProp.kind][0].toLowerCase()
    : removable
      ? componentNames[componentType]?.toLowerCase()
      : null;
  function deleteSelection() {
    if (selectedProp) {
      commit(
        { ...spec, decor: spec.decor.filter((q) => q.id !== selectedProp.id) },
        "Deleted " + deleteLabel,
      );
      pickProp(null);
    } else if (removable) remove();
  }
  const dimension = (label, key) => (
    <NumberBox
      {...{
        label,
        value: active[key],
        empty: key === "budget",
        set: (v) => update({ [key]: v }, label + " changed"),
      }}
    />
  );
  return (
    <div className="atelier">
      <header className="edhead">
        <button className="outline" onClick={back}>
          <ChevronLeft />
          Studio
        </button>
        <div>
          <h1>{model.name}</h1>
          <small>Furniture editor</small>
        </div>
        <div className="edtools">
          <button
            title="Undo"
            className="icon"
            disabled={!past.length || pending}
            onClick={undo}
          >
            <Undo2 />
          </button>
          <button
            title="Redo"
            className="icon"
            disabled={!future.length || pending}
            onClick={redo}
          >
            <Redo2 />
          </button>
          <button
            className="icon"
            title="Design history"
            onClick={() => dialog("History")}
          >
            <History />
          </button>
        </div>
        <div className="grow" />
        <button
          className="outline"
          disabled={!past.length}
          onClick={() => compare(past.at(-1).spec, "Previous version")}
        >
          <Scale />
          Compare
        </button>
        <button className="outline" onClick={() => dialog("Room preview")}>
          <Scan />
          View in AR
        </button>
        <button
          className="outline"
          onClick={() => {
            rename(model.name + " " + (past.length + 1));
            dialog("Save design");
          }}
        >
          <Save />
          Save
        </button>
        <button className="primary" onClick={() => openPlan(p)}>
          <Scissors />
          View cut plan
        </button>
      </header>
      <div className="edgrid">
        <aside className="edleft card">
          <div className="edtabs">
            {["Components", "Panels", "Decor"].map((x) => (
              <button
                key={x}
                className={tab === x ? "edactive" : ""}
                onClick={() => switchTab(x)}
              >
                {x}
              </button>
            ))}
          </div>
          {tab === "Decor" ? (
            <DecorPanel
              key={opened || "scene"}
              {...{
                model,
                spec,
                commit,
                selected: propId,
                pick: inspectProp,
                drawer: opened === target ? cell?.drawer : null,
              }}
            />
          ) : tab === "Components" ? (
            <div className="edpad">
              <p>Drag into an opening or click to add.</p>
              <div className="edparts">
                {components[focus].map((a) => {
                  const Icon = icons[a],
                    disabled =
                      (a === "legs" && hasLegs) || (a === "back" && spec.back);
                  return (
                    <button
                      key={a}
                      draggable={!disabled}
                      aria-label={"Add " + componentNames[a]}
                      disabled={disabled}
                      onDragStart={(e) => {
                        e.dataTransfer.setData("text/plain", a);
                        e.dataTransfer.effectAllowed = "copy";
                      }}
                      onClick={() => add(a)}
                    >
                      <GripVertical />
                      <Icon />
                      {componentNames[a]}
                    </button>
                  );
                })}
              </div>
              <h2>
                <Focus />
                Openings
              </h2>
              <div className="edopenings">
                {openings.map((c, i) => (
                  <button
                    key={c.path}
                    className={chosen === c ? "edactive" : ""}
                    onClick={() => select(c.path)}
                  >
                    <span>{i + 1}</span>
                    {c.W} × {c.Y} mm
                    <div className="grow" />
                    {chosen === c && <Check />}
                  </button>
                ))}
                {!openings.length && <small>All openings are filled.</small>}
              </div>
              <small>
                New parts go into the selected opening. Dimensions show clear
                width and height.
              </small>
            </div>
          ) : (
            <div className="edpad edlist">
              {model.panels.map((q) => (
                <button
                  key={q.key}
                  onClick={() => select(q.key)}
                  className={selected === q.key ? "edactive" : ""}
                >
                  <span>{q.label}</span>
                  <div>
                    {q.name}
                    <small>
                      {p.parts[q.i].w} × {p.parts[q.i].h} mm
                    </small>
                  </div>
                </button>
              ))}
            </div>
          )}
          <button className="sourcelink" onClick={network}>
            <Network />
            {stockInfo}
            <div className="grow" />
            <RefreshCw />
          </button>
        </aside>
        <div className="edcenter">
          <section className="card">
            <div className="edbar">
              <span className={"badge " + (fit ? "" : "warning")}>
                {fit ? <Check /> : <TriangleAlert />}
                {fit ? "Fits inventory" : plan.missing.length + " unplaced"}
              </span>
              {cell?.drawer ? (
                <button
                  className="dark drawerToggle"
                  onClick={() => {
                    const opening = opened !== target;
                    pickProp(null);
                    openComponent(opening ? target : null);
                    if (opening) {
                      switchTab("Decor");
                    }
                  }}
                >
                  {opened === target ? "Close drawer" : "Open drawer"}
                </button>
              ) : (
                <small>{model.size.join(" × ")} mm</small>
              )}
              <div className="grow" />
              <button
                className="icon"
                title="Assembly notes"
                onClick={() => dialog("Assembly")}
              >
                <BookOpen />
              </button>
              <button
                className="icon"
                title="Download build guide"
                onClick={guide}
              >
                <Download />
              </button>
            </div>
            <Viewport
              {...{
                model,
                decor,
                inspectProp,
                deleteLabel:
                  !motion && !hovered && !selectedProp?.issue
                    ? deleteLabel
                    : null,
                propSelected: !!selectedProp,
                deleteSelection,
                moveProp,
                material: active.material,
                paintKey,
                livePaint,
                selected,
                pick: select,
                add,
                move,
                finishMove,
                hover,
                locked: pending,
                hovered,
                opened: cell?.content ? opened : null,
                miss: () =>
                  tell("Drop onto an opening or select it in the list."),
                thickness: spec.thickness,
                hint: pendingCell
                  ? "Drop · " + pendingCell.W + " × " + pendingCell.Y + " mm"
                  : motion
                    ? "Clearance " + cell?.offset + " mm"
                    : panel
                      ? panel.label + " · " + panel.name
                      : null,
              }}
            />
            {hidden > 0 && (
              <button className="decorWarn" onClick={() => switchTab("Decor")}>
                {hidden} hidden · Review decor fit
              </button>
            )}
            <div className="edmetrics">
              <div>
                <small>{fit ? "Sheet cost" : "Partial cost"}</small>
                <strong>{format(plan.price)}</strong>
              </div>
              <div>
                <small>Parts</small>
                <strong>
                  {plan.placed}/{model.panels.length}
                </strong>
              </div>
              <div>
                <small>Sheets</small>
                <strong>{plan.pages.length}</strong>
              </div>
              <div>
                <small>Used</small>
                <strong>{plan.utilization.toFixed(1)}%</strong>
              </div>
              <button className="dark" onClick={() => dialog("Optimize")}>
                <Lightbulb />
                Optimize
              </button>
            </div>
          </section>
          {message && (
            <div className="callout error" role="alert">
              {message}
            </div>
          )}
          {decor.length > 0 && (
            <button className="labLaunch" onClick={() => openLab(spec)}>
              <Sparkles />
              Design around my {decor.length} items →
            </button>
          )}
          <form className="card edask" onSubmit={assistant}>
            <div className="edbar">
              <h2>
                <Sparkles />
                Design assistant
              </h2>
              <div className="grow" />
              <div className="segments">
                {["Local", "Mistral"].map((m) => (
                  <button
                    type="button"
                    className={m === mode ? "active" : ""}
                    key={m}
                    onClick={() => route(m)}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
            <div className="edquery">
              <input
                aria-label="Design request"
                maxLength={400}
                value={brief}
                placeholder="Add a drawer on the left…"
                onChange={(e) => write(e.target.value)}
              />
              <button
                className="dark"
                aria-label="Preview edits"
                disabled={!brief.trim() || pending}
              >
                {pending ? "Working…" : <Send />}
              </button>
            </div>
            <div className="edexamples">
              {[
                focus === "desk" || focus === "box"
                  ? "Add a divider"
                  : "Add a drawer on the left",
                "Make it 500 mm wide",
                "Walnut finish",
              ].map((x) => (
                <button type="button" key={x} onClick={() => write(x)}>
                  {x}
                </button>
              ))}
            </div>
            <small>
              {mode === "Local"
                ? "Simple edits run on this device. Choose Mistral for natural language."
                : "Mistral receives the request and dimensions, material, budget and layout. Uses one shared AI request."}
            </small>
          </form>
        </div>
        <aside className="card edright">
          <div className="edpad">
            <h2>
              <SlidersHorizontal />
              Properties
            </h2>
            <div className="edthree">
              {dimension("Width", "w")}
              {dimension("Height", "h")}
              {dimension("Depth", "d")}
            </div>
            <small>Overall dimensions in mm, including legs</small>
            {hasLegs && dimension("Leg height", "legs")}
            {focus === "laptop" && dimension("Support inset", "inset")}
            <label>
              Material
              <Choice
                label="Editor material"
                wood
                values={materials}
                value={spec.material}
                set={(material) => update({ material }, "Material changed")}
              />
            </label>
            <div className="edtwo">
              <label>
                Thickness
                <Choice
                  label="Panel thickness"
                  value={spec.thickness}
                  values={[6, 9, 12, 18]}
                  suffix=" mm"
                  set={(thickness) =>
                    update({ thickness }, "Thickness changed")
                  }
                />
              </label>
              {dimension("Kerf (mm)", "kerf")}
            </div>
            {dimension("Budget (₹)", "budget")}
          </div>
          <div className="edpad">
            <div className="line">
              <h2>
                <Palette />
                Finish
              </h2>
              <div className="grow" />
              {panel && (
                <div className="segments">
                  {["All", "Panel"].map((m) => (
                    <button
                      key={m}
                      className={scope === m ? "active" : ""}
                      aria-pressed={scope === m}
                      onClick={() => {
                        setLivePaint(null);
                        paintScope(m);
                      }}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="edcolors">
              {Object.keys(finishes).map((name) => (
                <button
                  key={name}
                  title={name}
                  aria-label={name + " finish"}
                  aria-pressed={!livePaint && finish === name}
                  style={{
                    backgroundColor: finishColor(name, spec.material),
                    backgroundImage:
                      name === "Natural" && spec.material !== "Acrylic"
                        ? "url(" + veneer(spec.material) + ")"
                        : undefined,
                  }}
                  onClick={() => applyFinish(name)}
                />
              ))}
            </div>
            <ColourPicker
              colour={finishColor(finish, spec.material)}
              custom={finish.startsWith("#")}
              target={
                paintKey ? panel.label + " · " + panel.name : "All panels"
              }
              onPreview={setLivePaint}
              onCommit={applyFinish}
            />
            <small>
              {livePaint || finish} · Finish and hardware costs excluded
            </small>
          </div>
          <div className="edpad">
            <h2>
              <Box />
              {panel
                ? panel.label + " · " + panel.name
                : cell
                  ? "Opening"
                  : "Selection"}
            </h2>
            {panel ? (
              <small>{panel.dim.join(" × ")} mm</small>
            ) : cell ? (
              <small>
                {cell.W} × {cell.Y} mm clear
              </small>
            ) : (
              <p>Select a panel in 3D or from the Panels list.</p>
            )}
            {cell?.axis != null && (
              <>
                <NumberBox
                  label={cell.axis ? "Clear below (mm)" : "Clear left (mm)"}
                  value={cell.offset}
                  set={(n) =>
                    safe(() =>
                      commit(
                        alter(spec, "move", cell.path, n),
                        "Partition moved",
                      ),
                    )
                  }
                />
                <input
                  aria-label="Partition position"
                  type="range"
                  min="1"
                  max={cell.span - 1}
                  value={cell.offset}
                  onChange={(e) => move(cell.path, +e.target.value)}
                  onPointerUp={() => finishMove(false)}
                  onPointerCancel={() => finishMove(true)}
                  onKeyUp={() => finishMove(false)}
                  onBlur={() => finishMove(false)}
                />
              </>
            )}
            {cell?.content === "door" && (
              <button
                className="dark"
                onClick={() => openComponent(opened === target ? null : target)}
              >
                {opened === target ? "Close" : "Open"} {cell.content}
              </button>
            )}
            {removable && !selectedProp && (
              <button className="outline" onClick={remove}>
                <Trash2 />
                Remove component
              </button>
            )}
          </div>
        </aside>
      </div>
      <section className="card edstock">
        <header className="cardhead">
          <h2>
            <Layers />
            Live cut layout
          </h2>
          <div className="grow" />
          <small>{((plan.area - plan.used) / 1e6).toFixed(3)} m² unused</small>
        </header>
        {!fit && (
          <p>
            {plan.missing.length} unplaced ·{" "}
            {plan.missing.map((c) => c.label).join(", ")}. Try Optimize or sync
            more workshops.
          </p>
        )}
        <div className="edboards">
          {plan.pages.map((page, i) => (
            <article key={page.sheet.id}>
              <Drawing page={page} identity={"live" + i} />
              <b>
                {page.sheet.id} · {format(page.sheet.price)}
              </b>
              <small>
                {page.sheet.name ||
                  shops.find((x) => x.id === page.sheet.shop)?.name}{" "}
                · {page.sheet.w} × {page.sheet.h} mm
              </small>
            </article>
          ))}
        </div>
      </section>
      {modal && (
        <Dialog title={modal} close={close}>
          {modal === "Room preview" && <Room {...{ model, spec }} />}
          {modal === "Assembly" && (
            <>
              <ol>
                {model.steps.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ol>
              <small>
                Concept only. Confirm joints, hardware, loads and stability
                before building.
              </small>
              <button className="outline" onClick={guide}>
                Download guide
              </button>
            </>
          )}
          {modal === "Save design" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (saveDesign(name.trim(), spec, p)) close();
              }}
            >
              <label>
                Design name
                <input
                  required
                  maxLength={75}
                  value={name}
                  onChange={(e) => rename(e.target.value)}
                />
              </label>
              <p>
                Reopen this editable design from Saved plans on this device.
                Stock will be checked again.
              </p>
              <button disabled={!name.trim()} className="primary">
                Save design
              </button>
            </form>
          )}
          {modal === "History" && (
            <>
              <p>
                Restore a version from this session. Undo and redo keep up to 50
                changes.
              </p>
              {!past.length && <small>No previous versions yet.</small>}
              {past
                .map((entry, i) => (
                  <button
                    className="outline"
                    key={i}
                    onClick={() => {
                      compare(entry.spec, "Before " + entry.label);
                    }}
                  >
                    Before {entry.label} · {entry.spec.w} × {entry.spec.h} mm
                  </button>
                ))
                .reverse()}
            </>
          )}
          {modal === "Optimize" && (
            <>
              <p>
                Tested nearby dimensions, partition spacing, available materials
                and budget using the current stock.
              </p>
              {!options.length && (
                <p>
                  No better complete layout found in the tested options. Try
                  other sheets or update workshop availability.
                </p>
              )}
              {options.map((r) => (
                <button
                  key={r.what}
                  className="edoption"
                  onClick={() => compare(r.spec, r.what)}
                >
                  <div>
                    {r.what}
                    <small>
                      {r.model.size.join(" × ")} mm ·{" "}
                      {r.plan.utilization.toFixed(1)}% used
                    </small>
                  </div>
                  <div className="grow" />
                  {format(r.plan.price)}
                </button>
              ))}
              <button
                className="outline"
                onClick={() => {
                  close();
                  network();
                }}
              >
                <Network />
                Check workshop inventory
              </button>
            </>
          )}
          {modal === "Compare" && proposal && (
            <>
              <p>{proposal.label}</p>
              <div className="edtwo">
                <Summary title="Current" data={current} />
                <Summary title="Preview" data={proposal.data} />
              </div>
              {!proposal.data.fit && (
                <small>
                  The proposed layout is incomplete. Partial cost only covers
                  placed parts.
                </small>
              )}
              <div className="line">
                <button className="outline" onClick={close}>
                  Keep current
                </button>
                <button
                  className="primary"
                  onClick={() => {
                    commit(proposal.data.spec, proposal.label);
                    select(null);
                    write("");
                    close();
                  }}
                >
                  Apply changes
                </button>
              </div>
            </>
          )}
        </Dialog>
      )}
    </div>
  );
}
