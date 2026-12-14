import React, { useEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter/index.css";
import {
  LayoutDashboard,
  Cuboid,
  Store,
  Bookmark,
  Settings,
  Download,
  ChevronDown,
  Network,
  Check,
  Layers,
  Trash2,
  Plus,
  RefreshCw,
  PackageOpen,
  Grid2x2,
  IndianRupee,
  ChartPie,
  Sparkles,
  TriangleAlert,
  CircleCheck,
  Box,
  FolderOpen,
  Activity,
  RotateCcw,
} from "lucide-react";
import {
  initial,
  shops,
  stock,
  format,
  letter,
  samples,
  validInventory,
} from "./data";
import { solve, problem } from "./solver";
import { runNetwork } from "./network";
import Controls from "./Controls";
import Board from "./Board";
import { WorkshopList } from "./Workshops";
import {
  Dialog,
  Settings as SettingsDialog,
  Options,
  AgentPanel,
  NetworkPanel,
  ExportPanel,
} from "./Dialogs";
import { veneer } from "./grain";
import "./style.css";
import { output } from "./export.jsx";

import Studio, { defaults, findDesigns } from "./Studio";
import Exchange from "./Exchange";
import Lab from "./Lab";
import Furniture from "./Furniture.jsx";
import { startDesign, build } from "./furniture";
import "./studio.css";
import { setHosted } from "./client";
const site = await (await fetch("./site.json")).json();
setHosted(site.hosted);
const peer = shops.find((s) => s.id === site.id);
const read = (k, fallback) => {
  try {
    return (
      JSON.parse(
        localStorage.getItem("kerfpact-" + k) ??
          localStorage.getItem("offcut-" + k),
      ) ?? fallback
    );
  } catch {
    return fallback;
  }
};
const start = peer ? read("stock-" + peer.id, samples(peer.id)) : stock;
const initialPlan = solve(initial, stock);
document.documentElement.style.setProperty("--wood", "url(" + veneer() + ")");
if (peer) document.title = peer.name + " · KerfPact workshop";
function App() {
  const [tab, setTab] = useState(
    peer
      ? "Workshops"
      : location.hash === "#editor"
        ? "3D Editor"
        : location.hash === "#lab"
          ? "Design lab"
          : location.hash === "#planner"
            ? "Planner"
            : "Design studio",
  );
  const [labSeed, seedLab] = useState(null);
  function openLab(spec) {
    if (spec?.decor?.length) seedLab({ spec });
    switchTab("Design lab");
  }
  const [workspace, setWorkspace] = useState(() =>
    !peer && location.hash === "#editor"
      ? { spec: startDesign(defaults), past: [], future: [] }
      : null,
  );
  function customize(spec) {
    try {
      build(spec);
      setWorkspace({ spec, past: [], future: [] });
      switchTab("3D Editor");
    } catch (e) {
      notify(e.message);
    }
  }
  function saveDesign(name, spec, p) {
    const ok = persist([
      {
        id: crypto.randomUUID(),
        name,
        p,
        spec,
        date: new Date().toLocaleDateString("en-IN"),
      },
      ...saved,
    ]);
    if (ok) notify("Editable design saved on this device.");
    return ok;
  }
  const [prefs, setPrefs] = useState(defaults),
    [exchangeTab, pickTab] = useState("Community"),
    [custom, selectedStock] = useState(null);
  const [selected, shop] = useState(null);
  const [baseInventory, update] = useState(start),
    [synced, sync] = useState(null);
  const inventory = custom || baseInventory;
  function exchange(where) {
    pickTab(where);
    switchTab("Exchange");
  }
  function enterStudio(rows) {
    if (!rows.length) return;
    selectedStock(rows);
    setPrefs({
      ...prefs,
      material: rows[0].material,
      thickness: rows[0].thickness,
      budget: "",
    });
    switchTab("Design studio");
  }
  function restore() {
    selectedStock(null);
    optimize(p, baseInventory, true);
  }
  const [p, setP] = useState(initial),
    [result, setResult] = useState({
      plan: initialPlan,
      p: initial,
      inventory: stock,
    });
  const { plan, alt } = result;
  const [index, setIndex] = useState(0),
    [expanded, expand] = useState(false);
  const [modal, show] = useState(""),
    [msg, setMsg] = useState(""),
    [saved, save] = useState(() => read("plans", [])),
    [name, namePlan] = useState("");
  const [busy, working] = useState(false),
    [agent, setAgent] = useState({}),
    [logs, log] = useState([]),
    [settings, configure] = useState({}),
    [proposal, propose] = useState(null),
    [consent, ask] = useState(null);
  const timeout = useRef(),
    job = useRef();
  const stale =
    JSON.stringify(p) !== JSON.stringify(result.p) ||
    inventory !== result.inventory;
  function notify(text) {
    clearTimeout(timeout.current);
    setMsg(text);
    timeout.current = setTimeout(() => setMsg(""), 4000);
  }
  function switchTab(t) {
    setTab(t);
    shop(null);
    window.scrollTo(0, 0);
  }
  function openEditor() {
    if (workspace) switchTab("3D Editor");
    else customize(startDesign(prefs));
  }
  function change(data) {
    setP((prev) => ({ ...prev, ...data }));
  }
  const close = () => show("");
  function optimize(pick = p, list = inventory, quiet = false) {
    const issue = problem(pick);
    if (issue) {
      notify(issue);
      return;
    }
    job.current?.terminate();
    working(true);
    const w = new Worker(new URL("./worker.js", import.meta.url), {
      type: "module",
    });
    job.current = w;
    const done = () => {
      working(false);
      w.terminate();
    };
    w.onmessage = ({ data }) => {
      done();
      if (data.error) return notify(data.error);
      setResult({ ...data, p: pick, inventory: list });
      setIndex(0);
      if (!quiet)
        notify(
          data.plan.missing.length
            ? "Some parts didn’t fit. Review the layout."
            : data.plan.placed + " pieces placed · " + format(data.plan.price),
        );
      if (!quiet && window.innerWidth < 850)
        document
          .querySelector(".board")
          ?.scrollIntoView({ behavior: "smooth" });
    };
    w.onerror = () => {
      done();
      notify("Could not calculate this layout.");
    };
    w.postMessage({ p: pick, inventory: list });
  }
  function summary() {
    const current = problem(p) ? null : solve(p, inventory);
    return {
      inputs: p,
      summary: current
        ? current.placed +
          " parts placed on " +
          current.pages.length +
          " sheets at " +
          format(current.price) +
          ". " +
          current.utilization.toFixed(1) +
          "% used · " +
          (100 - current.utilization).toFixed(1) +
          "% unused. " +
          (current.missing.length
            ? "Missing " + current.missing.map((m) => m.label).join(", ")
            : "All parts fit.")
        : "Complete the cut list first.",
      sheets: current?.pages.map((g) => g.sheet) || [],
    };
  }
  async function run(request, forceLocal = false) {
    if (agent.busy) return;
    setAgent({ busy: true });
    propose(null);
    log([]);
    const event = (l) => log((old) => [...old, String(l)].slice(-36)),
      rows = new Map();
    try {
      const reply = await runNetwork({
        request,
        site,
        settings: forceLocal ? {} : settings,
        confirm: (info) => new Promise((resolve) => ask({ info, resolve })),
        summary,
        designs: () =>
          findDesigns(prefs, inventory)
            .filter((r) => r.fit)
            .map((r) => ({
              design: r.model.name,
              price: r.plan.price,
              parts: r.plan.placed,
            })),
        draft: (data) => propose({ ...p, ...data }),
        event,
        receive: (id, list) => rows.set(id, list),
      });
      setAgent({ reply });
      if (!peer && (forceLocal || rows.size)) {
        const list = Array.from(rows.values()).flat();
        selectedStock(null);
        update(list);
        sync([...rows.keys()]);
        optimize(p, list, true);
        const status =
          rows.size +
          " of 3 workshops synced · " +
          list.length +
          " available sheets";
        event(status);
        notify(status);
      }
    } catch (e) {
      event(e.message);
      setAgent({ reply: e.message });
      notify("Agent could not finish. Check agent activity.");
    }
  }
  function decide(ok) {
    consent.resolve(ok);
    ask(null);
  }
  function persist(list) {
    try {
      localStorage.setItem("kerfpact-plans", JSON.stringify(list));
      save(list);
      return true;
    } catch {
      notify("Browser storage unavailable.");
      return false;
    }
  }
  function savePlan(e) {
    e.preventDefault();
    if (!name.trim() || problem(p)) return;
    if (
      persist([
        {
          id: crypto.randomUUID(),
          name: name.trim(),
          p,
          date: new Date().toLocaleDateString("en-IN"),
        },
        ...saved,
      ])
    ) {
      close();
      notify("Plan saved on this device.");
    }
  }
  const titles = {
    settings: "Model settings",
    options: "Cut settings",
    agent: peer ? "Workshop assistant" : "Ask KerfPact",
    save: "Save plan",
    export: "Export plan",
    network: "Agent network",
    new: "New plan",
  };
  function usePlan(pick) {
    setP(pick);
    switchTab("Planner");
    close();
    optimize(pick, inventory, true);
  }
  const avail = plan.pages.length && !stale && !busy;
  const navigation = [
    ["Design studio", Box],
    ["3D Editor", Cuboid],
    ["Design lab", Sparkles],
    ["Planner", LayoutDashboard],
    ["Exchange", RefreshCw],
    ["Workshops", Store],
    ["Saved plans", Bookmark],
  ];
  return (
    <>
      <nav>
        <div className="shell navbar">
          <a className="brand" href={site.home + "/"}>
            <img src="./mark.svg" alt="" />
            KerfPact
          </a>
          {!peer ? (
            <div className="tabs">
              {navigation.map(([t, Icon]) => (
                <button
                  key={t}
                  aria-label={t}
                  className={tab === t ? "active" : ""}
                  aria-current={tab === t ? "page" : undefined}
                  onClick={() =>
                    t === "3D Editor" ? openEditor() : switchTab(t)
                  }
                >
                  <Icon />
                  <span className="tabFull">{t}</span>
                  <span className="tabCompact" aria-hidden="true">
                    {{
                      "Design studio": "Studio",
                      "Design lab": "Lab",
                      "3D Editor": "Editor",
                      "Saved plans": "Saved",
                      Workshops: "Shops",
                    }[t] || t}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <span className="subtitle">Workshop</span>
          )}
          <div className="grow" />
          <button
            className="network"
            onClick={() => show(peer ? "agent" : "network")}
          >
            {peer ? (
              <Sparkles />
            ) : (
              <i className={synced?.length === 0 ? "offline" : ""} />
            )}
            {peer ? "Ask agent" : "Agent network"}
            <ChevronDown />
          </button>
          <button
            className="icon settings"
            aria-label="Model settings"
            onClick={() => show("settings")}
          >
            <Settings />
          </button>
        </div>
      </nav>
      <main className={tab === "3D Editor" ? "shell edshell" : "shell"}>
        {!peer && (
          <Lab
            active={tab === "Design lab"}
            seed={labSeed}
            site={site}
            notify={notify}
            edit={(offer) => {
              selectedStock(offer.plan.pages.map((q) => q.sheet));
              customize(offer.spec);
            }}
          />
        )}
        {tab === "3D Editor" && workspace && (
          <Furniture
            {...{
              workspace,
              openLab,
              setWorkspace,
              inventory,
              network: () => show("network"),
              back: () => switchTab("Design studio"),
              openPlan: usePlan,
              saveDesign,
              notify,
              stockInfo: custom
                ? "Selected sheets"
                : synced === null
                  ? "Sample workshops"
                  : synced.length + " synced",
            }}
          />
        )}
        {tab === "Design studio" && (
          <Studio
            {...{
              prefs,
              openLab,
              setPrefs,
              customize: () => customize(startDesign(prefs)),
              resume: workspace ? openEditor : null,
              inventory,
              synced,
              network: () => show("network"),
              openPlan: usePlan,
              exchange,
              custom,
              reset: restore,
            }}
          />
        )}
        {!peer && (
          <div hidden={tab !== "Exchange"}>
            <Exchange
              {...{
                active: tab === "Exchange",
                hosted: site.hosted,
                section: exchangeTab,
                setSection: pickTab,
                enterStudio,
                notify,
              }}
            />
          </div>
        )}
        {tab === "Planner" && (
          <>
            <div className="lead">
              <div>
                <h1>Cut planner</h1>
                <p>
                  Plan your cuts and find matching offcuts from local workshops.
                </p>
              </div>
              <div className="actions">
                <button
                  className="outline"
                  disabled={!!problem(p)}
                  onClick={() => {
                    namePlan("");
                    show("save");
                  }}
                >
                  <Bookmark />
                  Save plan
                </button>
                <button
                  className="dark"
                  disabled={!avail}
                  onClick={() => show("export")}
                >
                  <Download />
                  Export plan
                  <ChevronDown />
                </button>
              </div>
            </div>
            <div className="workspace">
              <Controls
                p={p}
                change={change}
                go={() => optimize()}
                modal={show}
                busy={busy}
              />
              <div className="visual">
                <Board
                  {...{
                    plan,
                    p: result.p,
                    index,
                    setIndex,
                    stale,
                    expanded,
                    setExpanded: expand,
                    busy,
                  }}
                  openSource={(s) => {
                    expand(false);
                    if (s.shop === "exchange" || s.shop === "private")
                      return exchange(
                        s.shop === "private" ? "Add stock" : "Community",
                      );
                    switchTab("Workshops");
                    shop(s.shop);
                  }}
                />
                <div className={"card metrics " + (stale ? "stale" : "")}>
                  {[
                    [
                      ChartPie,
                      "Utilization",
                      plan.utilization.toFixed(1) + "%",
                    ],
                    [
                      Grid2x2,
                      "Parts placed",
                      plan.placed + " / " + (plan.placed + plan.missing.length),
                    ],
                    [Layers, "Sheets used", plan.pages.length],
                    [IndianRupee, "Total cost", format(plan.price)],
                  ].map(([Icon, label, v]) => (
                    <div key={label}>
                      <span>
                        <Icon />
                        {label}
                      </span>
                      <strong>{v}</strong>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            {!stale && !!plan.missing.length && (
              <div className="notice card">
                <TriangleAlert />
                <div>
                  <b>
                    {plan.missing.length} unplaced ·{" "}
                    {plan.missing
                      .slice(0, 12)
                      .map((m) => m.label)
                      .join(", ")}
                    {plan.missing.length > 12 ? "…" : ""}
                  </b>
                  <p>
                    {alt
                      ? alt.text +
                        " All parts fit at " +
                        format(alt.alt.price) +
                        "."
                      : "Try another material, a smaller size or a higher budget."}
                  </p>
                </div>
                {alt && (
                  <button className="outline" onClick={() => usePlan(alt.next)}>
                    Apply adjustment
                  </button>
                )}
              </div>
            )}
            <div className="under">
              <button className="plain" onClick={() => show("network")}>
                <Network />
                {custom
                  ? "Selected sheets"
                  : synced === null
                    ? "Sample inventory · 3 workshops"
                    : synced.length + " of 3 workshops synced"}
                <span>Manage</span>
              </button>
              {custom && (
                <button className="plain" onClick={restore}>
                  Restore workshop inventory
                </button>
              )}
              <button className="plain" onClick={() => show("new")}>
                <Plus />
                New plan
              </button>
            </div>
          </>
        )}
        {tab === "Workshops" && (
          <WorkshopList
            key={selected}
            {...{
              inventory: baseInventory,
              peer,
              site,
              synced,
              run,
              busy: agent.busy,
              update,
              notify,
              active: selected,
            }}
          />
        )}
        {tab === "Saved plans" && (
          <>
            <div className="lead">
              <div>
                <h1>Saved plans</h1>
                <p>
                  Cut lists stored in this browser. Opening a plan checks the
                  current inventory.
                </p>
              </div>
              <button className="primary" onClick={() => show("new")}>
                <Plus />
                New plan
              </button>
            </div>
            {!saved.length ? (
              <div className="card empty">
                <Bookmark />
                <h2>No saved plans yet</h2>
                <p>Save your first cut list in the planner.</p>
                <button
                  className="outline"
                  onClick={() => switchTab("Planner")}
                >
                  Open planner
                </button>
              </div>
            ) : (
              saved.map((a) => (
                <div key={a.id} className="card saved">
                  <i className={"wood swatch " + a.p.material.split(" ")[0]} />
                  <div>
                    <b>{a.name}</b>
                    <small>
                      {a.p.material} · {a.p.thickness} mm · {a.date}
                    </small>
                  </div>
                  <div className="grow" />
                  {a.spec && (
                    <button
                      className="primary"
                      onClick={() => customize(a.spec)}
                    >
                      Edit design
                    </button>
                  )}
                  <button className="outline" onClick={() => usePlan(a.p)}>
                    Open
                  </button>
                  <button
                    className="icon"
                    aria-label={"Delete " + a.name}
                    onClick={() => {
                      if (window.confirm("Delete " + a.name + "?"))
                        persist(saved.filter((b) => a !== b));
                    }}
                  >
                    <Trash2 />
                  </button>
                </div>
              ))
            )}
          </>
        )}
      </main>
      {modal && (
        <Dialog key={modal} title={titles[modal]} close={close}>
          {modal === "save" && (
            <form onSubmit={savePlan}>
              <label>
                Plan name
                <input
                  autoFocus
                  maxLength={80}
                  placeholder="e.g. Bookshelf"
                  value={name}
                  onChange={(e) => namePlan(e.target.value)}
                />
              </label>
              <p>
                Saved on this device. Stock and prices are checked again when
                opened.
              </p>
              <button className="primary" disabled={!name.trim()}>
                Save plan
              </button>
            </form>
          )}
          {modal === "new" && (
            <>
              <p>
                Replace this cut list? Save any changes you want to keep first.
              </p>
              <button
                className="primary"
                onClick={() => {
                  setP({ ...initial, parts: [{ w: "", h: "", q: 1 }] });
                  setResult({
                    p: initial,
                    inventory: null,
                    plan: {
                      pages: [],
                      missing: [],
                      placed: 0,
                      price: 0,
                      utilization: 0,
                    },
                  });
                  setIndex(0);
                  switchTab("Planner");
                  close();
                }}
              >
                Start blank
              </button>
              <button className="outline" onClick={() => usePlan(initial)}>
                Load example
              </button>
            </>
          )}
          {modal === "settings" && (
            <SettingsDialog
              hosted={site.hosted && !peer}
              settings={settings}
              save={(v) => {
                configure(v);
                close();
                notify("Settings saved for this tab.");
              }}
            />
          )}
          {modal === "options" && <Options {...{ p, change, close }} />}
          {modal === "network" && (
            <NetworkPanel
              {...{ site, settings, logs, run, synced, busy: agent.busy }}
            />
          )}
          {modal === "agent" && (
            <AgentPanel
              {...{
                agent,
                logs,
                settings,
                run,
                peer,
                proposal,
                setModal: show,
                apply: () => {
                  usePlan(proposal);
                  propose(null);
                },
              }}
            />
          )}
          {modal === "export" && (
            <ExportPanel
              {...{ plan, index }}
              doExport={async (kind) => {
                try {
                  output(kind, plan, p, index);
                  close();
                } catch (e) {
                  notify(e.message);
                }
              }}
            />
          )}
        </Dialog>
      )}
      {consent && (
        <Dialog
          title={"Contact " + consent.info.peerLabel + "?"}
          close={() => decide(false)}
        >
          <p>
            Load the workshop network and run it here using your current router.
            The workshop can read its own inventory. No provider key or private
            context is shared with it.
          </p>
          <b>{consent.info.peerOrigin}</b>
          <div className="response">{consent.info.requestText}</div>
          <div className="actions">
            <button className="outline" onClick={() => decide(false)}>
              Decline
            </button>
            <button className="primary" onClick={() => decide(true)}>
              Allow once
            </button>
          </div>
        </Dialog>
      )}
      {msg && (
        <div role="status" className="toast">
          {msg}
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
