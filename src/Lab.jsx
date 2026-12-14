import React, { useEffect, useRef, useState, useMemo } from "react";
import {
  Boxes,
  Check,
  RefreshCw,
  Trash2,
  Sparkles,
  ArrowRight,
  ArrowUpRight,
  ShieldCheck,
  Plus,
  Recycle,
  Network,
  Download,
  PackageOpen,
  ChevronDown,
  SlidersHorizontal,
  Camera,
  ExternalLink,
  Scan,
  Store,
  Layers3,
  CheckCircle2,
  TriangleAlert,
} from "lucide-react";
import { item, initialBrief, designsFor, ranked, checked } from "./pact.js";
import { catalog } from "./decor.js";
import { shops, format, materials } from "./data.js";
import { api } from "./client.js";
import { runNetwork } from "./network.js";
import { verifyProposal } from "./verify.js";
import { Drawing } from "./Board";
import { Projection } from "./Model";
import Viewport from "./Viewport";
import { Dialog } from "./Dialogs";
import { download } from "./export";
import { jpeg } from "./Exchange";
import { passportUrl, Lineage } from "./Circulation";
import "./lab.css";
const noop = () => {};
const dims = (d) => d.model.size.join(" × ") + " mm";
const numeric = (e) => (e.target.value === "" ? "" : +e.target.value);
const sortNames = [
  "Lowest cost",
  "Least waste",
  "Closest size",
  "Fewest pickups",
];
function SourceDialog({ close, append, count }) {
  const [mode, choose] = useState("Describe"),
    [text, write] = useState(""),
    [busy, wait] = useState(false),
    [error, tell] = useState(""),
    [results, found] = useState([]),
    [proposals, propose] = useState([]),
    [image, photo] = useState("");
  const needsReview = proposals.some((q) =>
    q.dims.some((n) => !Number.isInteger(n) || n < 1 || n > 1800),
  );
  async function run(url) {
    wait(true);
    tell("");
    propose([]);
    try {
      if (mode === "Search" && !url) {
        const { hits } = await api("product-search", { location: text });
        found(hits);
        if (!hits.length) tell("No matches. Try a specific product model.");
        return;
      }
      const data = await api(
        "belongings",
        url
          ? { url }
          : mode === "Photo"
            ? { image }
            : mode === "Link"
              ? { url: text }
              : { brief: text },
      );
      propose(
        data.items.map((o) => {
          const values = o.dims.map((v, i) => v ?? catalog[o.kind][i + 1]);
          if (["phone", "tablet"].includes(o.kind) && o.dims.every(Boolean)) {
            const [h, w, d] = [...values].sort((a, b) => a - b);
            values.splice(0, 3, w, h, d);
          }
          return {
            ...item(o.kind, values, o.drawer, o.name),
            estimated: o.dims.some((v) => v == null),
          };
        }),
      );
    } catch (e) {
      tell(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <Dialog title="Add with AI" close={close}>
      <div className="pactImport">
        <div className="segments">
          {["Describe", "Photo", "Search", "Link"].map((m) => (
            <button
              disabled={busy}
              className={mode === m ? "active" : ""}
              key={m}
              onClick={() => {
                choose(m);
                tell("");
                found([]);
                propose([]);
                write("");
                photo("");
              }}
            >
              {m}
            </button>
          ))}
        </div>
        <p>
          {
            {
              Describe:
                "Mistral reads this description and suggests editable items.",
              Photo:
                "Mistral identifies items from your photo. Check each measurement.",
              Search:
                "Tavily finds public product pages. Importing a result uses Firecrawl and Mistral.",
              Link: "Firecrawl reads the public product page and Mistral extracts its dimensions.",
            }[mode]
          }
        </p>
        {mode === "Photo" ? (
          <input
            aria-label="Belongings photo"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={async (e) => {
              photo("");
              propose([]);
              try {
                if (e.target.files[0]) photo(await jpeg(e.target.files[0]));
              } catch (e) {
                tell(e.message);
              }
            }}
          />
        ) : (
          <textarea
            aria-label="Item description"
            value={text}
            maxLength={mode === "Search" ? 64 : 450}
            onChange={(e) => {
              write(e.target.value);
              found([]);
              propose([]);
            }}
            placeholder={
              mode === "Search"
                ? "Product name or model"
                : mode === "Link"
                  ? "https://…"
                  : "A phone in a drawer, two cameras and a stack of books"
            }
          />
        )}
        <button
          className="dark"
          disabled={busy || !(mode === "Photo" ? image : text.trim())}
          onClick={() => run()}
        >
          <Sparkles />
          {busy
            ? "Checking…"
            : mode === "Search"
              ? "Find products"
              : "Identify items"}
        </button>
        {error && <p role="alert">{error}</p>}
        {!proposals.length &&
          results.map((r) => (
            <div className="pactTitle" key={r.url}>
              <a target="_blank" rel="noreferrer" href={r.url}>
                {r.title} ↗
              </a>
              <button
                className="outline"
                disabled={busy}
                onClick={() => run(r.url)}
              >
                Import
              </button>
            </div>
          ))}
        {!!proposals.length && (
          <>
            <p>
              Review width, height and depth in mm. Some values may be
              estimates. Measure your belongings before building.
            </p>
            {proposals.map((o, i) => (
              <div key={o.id}>
                <b>
                  {o.name}
                  {o.estimated ? " · sample sizes" : ""}
                </b>
                <div className="labInputs">
                  {o.dims.map((n, k) => (
                    <input
                      key={k}
                      type="number"
                      aria-label={
                        o.name + " " + ["width", "height", "depth"][k]
                      }
                      value={n}
                      onChange={(e) =>
                        propose(
                          proposals.map((q, j) =>
                            i === j
                              ? {
                                  ...q,
                                  dims: q.dims.map((v, a) =>
                                    a === k ? numeric(e) : v,
                                  ),
                                }
                              : q,
                          ),
                        )
                      }
                    />
                  ))}
                </div>
              </div>
            ))}
            <button
              className="primary"
              disabled={needsReview || proposals.length + count > 8}
              onClick={() => append(proposals)}
            >
              Use reviewed items
            </button>
            {count > 0 && (
              <button
                className="outline"
                disabled={needsReview}
                onClick={() => append(proposals, true)}
              >
                Replace {count} current {count === 1 ? "item" : "items"}
              </button>
            )}
            {proposals.length + count > 8 && (
              <small>
                Up to 8 items fit in one brief. Replace the current list to
                continue.
              </small>
            )}
          </>
        )}
      </div>
    </Dialog>
  );
}
function Preview({ design }) {
  const [open, toggle] = useState(null);
  const drawers = design.model.cells.filter((c) => c.drawer);
  return (
    <div className="labModel">
      <div className="pactTitle">
        <b>{design.name}</b>
        <span>{dims(design)}</span>
      </div>
      <Viewport
        model={design.model}
        material={design.spec.material}
        decor={design.objects}
        opened={open}
        pick={(key) => {
          const p = design.model.panels.find((q) => q.key === key);
          if (drawers.some((d) => d.path === p?.group))
            toggle(open === p.group ? null : p.group);
        }}
        inspectProp={noop}
        moveProp={noop}
        hover={noop}
        locked
        hint="Drag to orbit"
      />
      <div className="pactTitle">
        <span className="labGood">
          <CheckCircle2 />
          {design.objects.length}{" "}
          {design.objects.length === 1 ? "item fits" : "items fit"} at full size
        </span>
        {drawers.map((d, i) => (
          <button
            className="outline"
            key={d.path}
            onClick={() => toggle(open === d.path ? null : d.path)}
          >
            <PackageOpen />
            {open === d.path ? "Close" : "Open"} drawer
            {drawers.length > 1 ? " " + (i + 1) : ""}
          </button>
        ))}
      </div>
    </div>
  );
}
function SelectedDesign({ offer }) {
  const [desktop, show] = useState(
    () => matchMedia("(min-width: 971px)").matches,
  );
  useEffect(() => {
    const wide = matchMedia("(min-width: 971px)");
    const onChange = () => show(wide.matches);
    wide.addEventListener("change", onChange);
    return () => wide.removeEventListener("change", onChange);
  }, []);
  if (!desktop) return null;
  return (
    <section className="card labSelected">
      <div className="pactTitle">
        <h2>
          <Layers3 />
          Selected offer
        </h2>
        <b>{format(offer.plan.price)}</b>
      </div>
      <Preview key={offer.name} design={offer} />
      <div className="pactBox">
        <b>{offer.title}</b>
        {offer.objects.map((o) => (
          <div className="pactTitle" key={o.id}>
            <span>{o.name}</span>
            <small>
              {o.area.name} · {o.dims.join(" × ")} mm
            </small>
          </div>
        ))}
      </div>
    </section>
  );
}
function Receipt({ offer, brief, site, approved, stale }) {
  const { p, plan, objects, stock, at } = offer;
  const receipt = verifyProposal(
    p,
    plan,
    stock,
    objects,
    brief.items,
    Date.now(),
    at,
  );
  const valid = receipt.ok && !stale;
  return (
    <div className="card pactBox">
      <div className="pactTitle">
        <h2>
          <ShieldCheck />
          KerfPact Verify
        </h2>
        <span className={valid ? "labGood" : "labWarn"}>
          {valid ? "Checks passed" : "Recheck required"}
        </span>
      </div>
      <div className="checkGrid">
        {receipt.tests.map((t) => (
          <div key={t.name}>
            {t.pass ? <Check /> : <TriangleAlert />}
            <div>
              {t.name}
              <small>{t.detail}</small>
            </div>
          </div>
        ))}
      </div>
      <div className="labLinks">
        <button
          className="outline"
          onClick={() =>
            download(
              "KerfPact-proof.json",
              JSON.stringify(
                {
                  version: 1,
                  brief,
                  inputs: p,
                  plan,
                  stock,
                  checkedAt: at,
                  receipt,
                  items: objects,
                  design: offer.spec,
                  approved: approved && valid,
                },
                null,
                2,
              ),
              "application/json",
            )
          }
        >
          <Download />
          Export checks
        </button>
        <a href="./src/verify.js" download="kerfpact-verify.js">
          Verifier module <Download />
        </a>
      </div>
      <p>
        Checks the digital layout against a local stock snapshot. Inspect
        material condition, hardware and structural support separately.
      </p>
      {plan.pages.map((page, i) => {
        const usable = page.free.filter((q) => Math.min(q.w, q.h) >= 20);
        return (
          <div key={page.sheet.id} className="labSheet">
            <div className="pactTitle">
              <b>
                {page.sheet.id} · {page.sheet.w} × {page.sheet.h} mm
              </b>
              <span>
                {page.cuts.length} cuts · {format(page.sheet.price)}
              </span>
            </div>
            <Lineage sheet={page.sheet} />
            <Drawing page={page} identity={"lab" + i} />
            <h3>
              <Recycle />
              Next use
            </h3>
            {usable.length ? (
              <>
                <p>
                  {usable.map((r) => r.w + " × " + r.h).join(" · ")} mm
                  remaining after kerf. Check actual sizes after cutting.
                </p>
                {approved && valid ? (
                  <a
                    className="outline"
                    target="_blank"
                    rel="noreferrer"
                    href={passportUrl(site, offer, i)}
                  >
                    Return pieces to workshop <ArrowUpRight />
                  </a>
                ) : (
                  <small>
                    Approve a current offer to return measured pieces.
                  </small>
                )}
              </>
            ) : (
              <p>No remaining rectangles of at least 20 × 20 mm.</p>
            )}
          </div>
        );
      })}
    </div>
  );
}
function Review({ offer, reference, earlier }) {
  return (
    <section className="labReview">
      <h3>
        {earlier ? "Previous offer" : "Preferred design"} vs. selected offer
      </h3>
      <div className="labPair">
        {[reference, offer].map((o, i) => (
          <div key={i}>
            <Projection model={o.model} material={o.spec.material} />
            <b>{o.title || o.name}</b>
            <small>{dims(o)}</small>
            <small>
              {o.plan
                ? format(o.plan.price) +
                  " · " +
                  o.plan.utilization.toFixed(1) +
                  "% used"
                : o.objects.length + " belongings"}
            </small>
          </div>
        ))}
      </div>
      {earlier && (
        <div className="labDelta">
          <b>
            {offer.plan.price === reference.plan.price
              ? "Same cost"
              : format(Math.abs(offer.plan.price - reference.plan.price)) +
                (offer.plan.price > reference.plan.price ? " more" : " less")}
          </b>
          <span>
            {offer.model.size
              .map((v, i) => {
                const diff = v - reference.model.size[i];
                return diff === 0
                  ? ""
                  : (diff > 0 ? "+" : "−") +
                      Math.abs(diff) +
                      " mm " +
                      ["width", "height", "depth"][i];
              })
              .filter(Boolean)
              .join(" · ") || "Same dimensions"}
          </span>
          <span>All {offer.objects.length} belongings still fit</span>
        </div>
      )}
    </section>
  );
}
export default function Lab({ active, seed, site, edit, notify }) {
  const [brief, setBrief] = useState(initialBrief),
    [kind, pick] = useState("phone"),
    [source, show] = useState(false),
    [ids, allow] = useState(shops.map((s) => s.id)),
    [desired, prefer] = useState(0),
    [sort, order] = useState(sortNames[0]),
    [batch, store] = useState(null),
    [focus, select] = useState(null),
    [approved, accept] = useState(null),
    [prior, remember] = useState(null),
    [busy, working] = useState(false),
    [watch, monitor] = useState(false),
    [msg, tell] = useState(""),
    [clock, tick] = useState(Date.now()),
    [expanded, expand] = useState(false);
  const seq = useRef(0),
    lock = useRef(false);
  function reset() {
    seq.current++;
    store(null);
    select(null);
    accept(null);
    remember(null);
    prefer(0);
    monitor(false);
    tell("");
    expand(false);
  }
  function change(patch) {
    reset();
    setBrief((b) => ({ ...b, ...patch }));
  }
  useEffect(() => {
    if (!seed) return;
    const { spec } = seed;
    const items = spec.decor.slice(0, 8).map((o) =>
      item(
        o.kind,
        (o.dims || catalog[o.kind].slice(1)).map((n) =>
          Math.round((n * o.scale) / 100),
        ),
        o.path.startsWith("drawer:"),
        o.name,
      ),
    );
    reset();
    setBrief({
      ...initialBrief(),
      material: spec.material,
      thickness: spec.thickness,
      budget: spec.budget === "" ? 800 : spec.budget,
      kerf: spec.kerf,
      items,
    });
    if (spec.decor.length > 8)
      tell(
        "Imported the first eight items. Start a separate unit for the others.",
      );
  }, [seed]);
  const generated = useMemo(() => {
    try {
      return { designs: designsFor(brief) };
    } catch (e) {
      return { designs: [], error: e.message };
    }
  }, [brief]);
  const designs = generated.designs,
    ideal = designs[desired] || designs[0];
  const list =
    batch && ideal ? ranked(batch.offers, sort, ideal.model.size) : [];
  const offer = list.find((q) => q.key === focus) || list[0];
  const design = offer || ideal;
  const stale = !!offer && clock - offer.at > 120000;
  const confirmed =
    !!offer && approved?.signature === offer.signature && !stale;
  const visible = expanded
    ? list
    : list.filter(
        (q, i) =>
          list.findIndex((r) => r.title === q.title) === i || q === offer,
      );
  async function refresh(approve = false) {
    if (!ideal || !ids.length || lock.current) return;
    const run = ++seq.current;
    lock.current = true;
    working(true);
    tell("");
    const peers = [],
      events = [];
    try {
      await runNetwork({
        request: "Request workshop quotes",
        site,
        settings: {},
        bidding: { ids, plans: designs.map((d) => d.p) },
        confirm: (info) =>
          ids.some((id) => new URL(site.urls[id]).host === info.peerOrigin),
        event: (e) => events.push(e),
        receive: (shop, rows, quotes) => {
          if (ids.includes(shop) && !peers.some((r) => r.shop === shop))
            peers.push({ shop, rows, quotes, at: Date.now() });
        },
      });
      if (run !== seq.current) return;
      const report = checked(brief, designs, peers);
      store({ ...report, peers, events });
      tick(Date.now());
      const matching = report.offers.find(
        (o) => o.signature === offer?.signature,
      );
      if (offer && !matching) {
        remember(offer);
        select(null);
        accept(null);
        tell(
          "Stock or price changed. The previous offer is unavailable. Review the new options before approval.",
        );
      } else if (approve && matching) {
        accept(matching);
        select(matching.key);
        remember(null);
        tell(
          "Offer approved for this design. No stock was reserved or purchased.",
        );
      }
      if (!peers.length)
        tell("No workshop replied. Check local services and retry.");
    } catch (e) {
      if (run === seq.current) {
        store(null);
        accept(null);
        if (offer) remember(offer);
        tell("Could not verify stock. " + e.message);
      }
    } finally {
      working(false);
      lock.current = false;
    }
  }
  useEffect(() => {
    if (!active) return;
    const time = setInterval(() => tick(Date.now()), 3000);
    const check = () => {
      if (watch && !document.hidden) refresh();
    };
    const timer = setInterval(check, 20000);
    window.addEventListener("focus", check);
    return () => {
      clearInterval(time);
      clearInterval(timer);
      window.removeEventListener("focus", check);
    };
  }, [active, watch, brief, ids, offer, approved]);
  useEffect(() => {
    if (!active) monitor(false);
  }, [active]);
  if (!active) return null;
  const alter = (id, patch) =>
    change({
      items: brief.items.map((o) => (o.id === id ? { ...o, ...patch } : o)),
    });
  function add(items, replace = false) {
    if (replace) {
      change({ items });
      show(false);
      return;
    }
    if (brief.items.length + items.length > 8) {
      notify("Make space for these items first. Maximum 8 per unit.");
      return;
    }
    change({ items: [...brief.items, ...items] });
    show(false);
  }
  return (
    <div className="pact">
      <header className="lead">
        <div>
          <h1>Design lab</h1>
          <p>
            Start with what you own. Find a design that fits the available
            sheets.
          </p>
        </div>
        <div className="actions">
          <button
            className="outline"
            onClick={() => {
              reset();
              setBrief(initialBrief());
            }}
          >
            <RefreshCw />
            Load example
          </button>
          <button className="dark" onClick={() => show(true)}>
            <Sparkles />
            Add with AI
          </button>
        </div>
      </header>
      <div className="labGrid">
        <div className="labStack">
          <section className="card pactBox">
            <div className="pactTitle">
              <h2>
                <Boxes />
                My belongings
              </h2>
              <span className="labTag">{brief.items.length} / 8</span>
            </div>
            <small>
              Width × height × depth in mm. Edit the sample sizes to match your
              items.
            </small>
            {brief.items.map((o) => (
              <div key={o.id} className="labItem">
                <div className="pactTitle">
                  <input
                    className="itemName"
                    aria-label={"Item name " + o.name}
                    value={o.name}
                    maxLength={42}
                    onChange={(e) => alter(o.id, { name: e.target.value })}
                  />
                  <select
                    aria-label={o.name + " placement"}
                    value={o.drawer ? "Drawer" : "Shelf"}
                    onChange={(e) =>
                      alter(o.id, { drawer: e.target.value === "Drawer" })
                    }
                  >
                    <option>Shelf</option>
                    <option>Drawer</option>
                  </select>
                  <button
                    className="icon"
                    aria-label={"Remove " + o.name}
                    onClick={() =>
                      change({ items: brief.items.filter((q) => q !== o) })
                    }
                  >
                    <Trash2 />
                  </button>
                </div>
                <div className="labInputs">
                  {o.dims.map((n, i) => (
                    <input
                      key={i}
                      type="number"
                      min={1}
                      max={1800}
                      aria-label={
                        o.name + " " + ["width", "height", "depth"][i]
                      }
                      value={n}
                      onChange={(e) =>
                        alter(o.id, {
                          dims: o.dims.map((v, k) =>
                            i === k ? numeric(e) : v,
                          ),
                        })
                      }
                    />
                  ))}
                </div>
              </div>
            ))}
            <div className="pactTitle">
              <select
                aria-label="New item"
                value={kind}
                onChange={(e) => pick(e.target.value)}
              >
                {Object.entries(catalog).map(([id, [name]]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
              <button
                className="outline"
                disabled={brief.items.length >= 8}
                onClick={() => add([item(kind)])}
              >
                <Plus />
                Add item
              </button>
            </div>
          </section>
          <section className="card pactBox">
            <h2>
              <SlidersHorizontal />
              Design limits
            </h2>
            <div className="labFields">
              <label>
                Material
                <select
                  value={brief.material}
                  onChange={(e) => change({ material: e.target.value })}
                >
                  {materials.map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
              <label>
                Thickness
                <select
                  value={brief.thickness}
                  onChange={(e) => change({ thickness: +e.target.value })}
                >
                  {[6, 9, 12, 18].map((v) => (
                    <option value={v} key={v}>
                      {v} mm
                    </option>
                  ))}
                </select>
              </label>
              {["budget", "limit", "kerf"].map((key, i) => (
                <label key={key}>
                  {["Budget (₹)", "Max width (mm)", "Kerf (mm)"][i]}
                  <input
                    type="number"
                    min={0}
                    value={brief[key]}
                    onChange={(e) => change({ [key]: numeric(e) })}
                  />
                </label>
              ))}
            </div>
          </section>
          {offer && <SelectedDesign offer={offer} />}
        </div>
        <div className="labStack">
          {design ? (
            <section className="card">
              <Preview key={design.name} design={design} />
              <div className="labOptions">
                {designs.map((d, i) => (
                  <button
                    key={i}
                    aria-pressed={i === desired}
                    onClick={() => {
                      prefer(i);
                      if (batch) {
                        order("Closest size");
                        select(null);
                      }
                    }}
                  >
                    <Projection model={d.model} material={brief.material} />
                    <b>{d.name}</b>
                    <small>{d.spec.w} mm wide</small>
                  </button>
                ))}
              </div>
            </section>
          ) : (
            <div className="card pactBox labWarn" role="alert">
              {generated.error}
            </div>
          )}
          <section className="card pactBox">
            <div className="pactTitle">
              <h2>
                <Network />
                Workshop agents
              </h2>
              <span className="labTag">
                {site.hosted ? "Demo workshops" : "Local demo"}
              </span>
            </div>
            <p>
              Request prices and cut layouts from the selected sites. Only panel
              sizes, sheet settings and budget are shared. Your item list stays
              here.
            </p>
            <div className="labPeers">
              {shops.map((s) => (
                <div key={s.id}>
                  <label className="pactTick">
                    <input
                      type="checkbox"
                      checked={ids.includes(s.id)}
                      onChange={(e) => {
                        reset();
                        allow(
                          e.target.checked
                            ? [...ids, s.id]
                            : ids.filter((id) => id !== s.id),
                        );
                      }}
                    />
                    {s.name}
                  </label>
                  <a
                    href={site.urls[s.id] + "/"}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {batch && ids.includes(s.id)
                      ? batch.peers.some((p) => p.shop === s.id)
                        ? batch.peers.find((p) => p.shop === s.id).quotes
                            .length + " offers"
                        : "No reply"
                      : "View stock"}
                    <ExternalLink />
                  </a>
                </div>
              ))}
            </div>
            <div className="pactTitle">
              <label className="pactTick">
                <input
                  type="checkbox"
                  checked={watch}
                  disabled={!batch}
                  onChange={(e) => monitor(e.target.checked)}
                />
                Watch stock every 20s
              </label>
              <button
                className="primary"
                onClick={() => refresh()}
                disabled={busy || !ideal || !ids.length}
              >
                {batch ? <RefreshCw /> : <ArrowRight />}
                {busy
                  ? "Checking…"
                  : batch
                    ? "Refresh offers"
                    : "Request offers"}
              </button>
            </div>
            {msg && (
              <div className="labNotice" role="status">
                {msg}
              </div>
            )}
            {batch && (
              <details>
                <summary>
                  Agent activity · {batch.peers.length} of {ids.length} replied
                </summary>
                {batch.events.map((e, i) => (
                  <small key={i}>{e}</small>
                ))}
                {batch.rejected.map((r, i) => (
                  <p className="labWarn" key={i}>
                    {r.shop} rejected ·{" "}
                    {r.receipt.tests
                      .filter((t) => !t.pass)
                      .map((t) => t.name)
                      .join(", ")}
                  </p>
                ))}
              </details>
            )}
          </section>
          {batch && (
            <section className="card pactBox" id="offers">
              <div className="pactTitle">
                <h2>
                  <Store />
                  Offers
                </h2>
                <select
                  aria-label="Rank offers"
                  value={sort}
                  onChange={(e) => {
                    order(e.target.value);
                    select(null);
                  }}
                >
                  {sortNames.map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </div>
              {!list.length ? (
                <p>
                  No verified plan fits the current inventory and budget. Try
                  another material, a higher budget or fewer items.
                </p>
              ) : (
                <>
                  {visible.map((o) => (
                    <button
                      key={o.key}
                      className="offerRow"
                      aria-pressed={offer === o}
                      onClick={() => select(o.key)}
                    >
                      <span>
                        <b>{o.title}</b>
                        <small>
                          {o.name} · {dims(o)}
                        </small>
                      </span>
                      <span>
                        <b>{format(o.plan.price)}</b>
                        <small>
                          {o.plan.utilization.toFixed(1)}% used ·{" "}
                          {o.shops.length} pickup{" "}
                          {o.shops.length === 1 ? "site" : "sites"}
                        </small>
                      </span>
                    </button>
                  ))}
                  <button className="labMore" onClick={() => expand(!expanded)}>
                    {expanded
                      ? "Best per workshop"
                      : "Show all " + list.length + " offers"}
                    <ChevronDown />
                  </button>
                  <Review
                    offer={offer}
                    reference={prior || ideal}
                    earlier={!!prior}
                  />
                  <div className="pactTitle">
                    <small>
                      {stale
                        ? "Offer expired"
                        : "Checked " +
                          new Date(offer.at).toLocaleTimeString()}{" "}
                      · {offer.plan.pages.map((q) => q.sheet.id).join(", ")}
                    </small>
                    {confirmed ? (
                      <button className="primary" onClick={() => edit(offer)}>
                        Open in 3D Editor <ArrowRight />
                      </button>
                    ) : (
                      <button
                        className="dark"
                        disabled={busy}
                        onClick={() => refresh(true)}
                      >
                        <ShieldCheck />
                        Recheck & approve
                      </button>
                    )}
                  </div>
                </>
              )}
            </section>
          )}
          {offer && (
            <Receipt {...{ offer, brief, site, approved: confirmed, stale }} />
          )}
        </div>
      </div>
      {source && (
        <SourceDialog
          count={brief.items.length}
          close={() => show(false)}
          append={add}
        />
      )}
    </div>
  );
}
