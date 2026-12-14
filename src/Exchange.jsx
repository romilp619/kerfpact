import React, { useEffect, useState, useRef } from "react";
import {
  Search,
  Store,
  ExternalLink,
  Plus,
  RefreshCw,
  Check,
  Camera,
  FileUp,
  Globe,
  Box,
  MapPin,
  ClipboardCheck,
  Clock3,
  ShieldCheck,
  Sparkles,
  Download,
  Trash2,
  ChartPie,
  Leaf,
  BookOpen,
  Layers3,
  PackageCheck,
  ArrowUpRight,
} from "lucide-react";
import Calibrate from "./Calibrate";
import { api, publicRows } from "./client";
import { materials, format } from "./data";
import { benchmark, matches } from "./designs";
import { Drawing } from "./Board";
import { Field, Choice } from "./Controls";
import { Dialog } from "./Dialogs";
import { agentKit } from "./kit";
import { download } from "./export";
const blank = { material: "", thickness: "", price: "", w: "", h: "" };
function valid(r) {
  return (
    materials.includes(r.material) &&
    [6, 9, 12, 18].includes(r.thickness) &&
    [r.w, r.h].every((v) => Number.isInteger(v) && v > 0 && v <= 10000) &&
    Number.isInteger(r.price) &&
    r.price >= 0 &&
    r.price <= 1000000
  );
}
export async function jpeg(file) {
  if (
    !file ||
    file.size > 12000000 ||
    !/^image\/(png|jpeg|webp)$/.test(file.type)
  )
    throw Error("Choose a JPEG, PNG or WebP below 12 MB.");
  const photo = await createImageBitmap(file),
    s = Math.min(1, 1200 / Math.max(photo.width, photo.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(photo.width * s);
  canvas.height = Math.round(photo.height * s);
  canvas.getContext("2d").drawImage(photo, 0, 0, canvas.width, canvas.height);
  photo.close();
  return canvas.toDataURL("image/jpeg", 0.84);
}
function Editor({ row, change }) {
  return (
    <div className="editor">
      <div className="double">
        <label>
          Material
          <Choice
            label="Sheet material"
            value={row.material}
            values={["", ...materials]}
            set={(material) => change({ material })}
          />
        </label>
        <label>
          Thickness (mm)
          <Choice
            label="Sheet thickness"
            value={row.thickness}
            values={["", 6, 9, 12, 18]}
            set={(v) => change({ thickness: +v || "" })}
          />
        </label>
      </div>
      <div className="triple">
        {["w", "h", "price"].map((f, i) => (
          <label key={f}>
            {["Width (mm)", "Height (mm)", "Price (₹)"][i]}
            <Field
              label={"Sheet " + f}
              value={row[f]}
              set={(v) => change({ [f]: v })}
              max={i === 2 ? 1e6 : 10000}
            />
          </label>
        ))}
      </div>
    </div>
  );
}
export default function Exchange({
  active,
  hosted,
  section,
  setSection,
  enterStudio,
  notify,
}) {
  const [data, setData] = useState({ sheets: [], impact: {} }),
    [busy, wait] = useState(""),
    [error, fail] = useState(""),
    [city, locate] = useState("Bengaluru"),
    [hits, found] = useState(null),
    [url, setUrl] = useState(""),
    [mode, method] = useState("Manual"),
    [image, preview] = useState(""),
    [reference, ref] = useState(100),
    [rows, edit] = useState([blank]),
    [idx, index] = useState(0),
    [name, rename] = useState(""),
    [pickup, place] = useState(""),
    [confirmed, confirm] = useState(false),
    [action, ask] = useState(null),
    [code, codeSet] = useState(""),
    [baseline, cost] = useState(""),
    [project, title] = useState(""),
    [chosen, select] = useState([]),
    [privateRows, addPrivate] = useState([]),
    [clock, tick] = useState(Date.now()),
    [loaded, setLoaded] = useState(false);
  const seq = useRef(0);
  async function refresh() {
    const n = ++seq.current;
    try {
      const state = await api("list");
      if (n === seq.current) {
        setData(state);
        setLoaded(true);
        tick(Date.now());
      }
    } catch (e) {
      fail(e.message);
    }
  }
  useEffect(() => {
    if (!active) return;
    fail("");
    refresh();
    const id = setInterval(() => {
      tick(Date.now());
      if (!document.hidden) refresh();
    }, 30000);
    return () => clearInterval(id);
  }, [active]);
  async function perform(task, fn) {
    if (busy) return;
    wait(task);
    fail("");
    try {
      await fn();
    } catch (e) {
      fail(e.message);
    } finally {
      wait("");
      await refresh();
    }
  }
  const row = rows[idx],
    mine = data.sheets.filter((s) => s.mine && !s.collected),
    live = data.sheets.filter(
      (s) => !s.collected && (!s.untilTime || s.untilTime > clock),
    ),
    usable = publicRows(live),
    selected = usable.filter((r) => chosen.includes(r.id));
  const change = (v) => {
    edit(rows.map((r, i) => (i === idx ? { ...r, ...v } : r)));
    confirm(false);
  };
  const switchView = (t) => {
    fail("");
    setSection(t);
  };
  const chooseMode = (m) => {
    method(m);
    fail("");
    edit([blank]);
    index(0);
    confirm(false);
  };
  const importFrom = (u) => {
    switchView("Add stock");
    chooseMode("Website");
    setUrl(u);
  };
  function extract() {
    perform("Extracting", async () => {
      const res = await api(
        mode === "Photo" ? "photo" : "import",
        mode === "Photo" ? { image, reference } : { url },
      );
      if (!res.rows.length)
        throw Error(
          mode === "Photo"
            ? "No sheet detected. Open Measure on photo below to set the scale and mark three corners."
            : "No usable sheet detected. Enter the dimensions manually or try another source.",
        );
      edit(
        mode === "Photo" && res.rows.length === 1 && rows.length === 1
          ? [
              {
                ...res.rows[0],
                ...Object.fromEntries(
                  Object.entries(row).filter(
                    ([key, v]) => v !== "" && key !== "note",
                  ),
                ),
              },
            ]
          : res.rows,
      );
      index(0);
      confirm(false);
      if (res.name && !name) rename(res.name);
    });
  }
  function start(kind, item) {
    codeSet("");
    title("");
    cost("");
    fail("");
    ask({ kind, item });
  }
  function transact() {
    const { kind, item } = action;
    perform(kind, async () => {
      await api(
        kind,
        kind === "publish"
          ? { ...item, confirm: true }
          : kind === "collect"
            ? { id: item.id, code }
            : kind === "finish"
              ? { id: item.id, project, baseline }
              : { id: item.id },
      );
      ask(null);
      if (kind === "publish") {
        confirm(false);
        edit(rows.length === 1 ? [blank] : rows.filter((_, i) => i !== idx));
        index(0);
        switchView("Community");
      }
      if (kind === "finish") switchView("Impact");
      notify(
        {
          publish: "Sheet published",
          reserve: "Pickup hold created",
          release: "Hold cancelled",
          collect: "Handoff recorded",
          remove: "Listing removed",
          finish: "Build recorded",
        }[kind],
      );
    });
  }
  const kit = (s, n) =>
    perform("Building kit", () => agentKit(s, n || "My workshop"));
  const pilot = matches(
    {
      type: "desk",
      scale: 1,
      material: "Birch plywood",
      thickness: 12,
      budget: "",
    },
    [benchmark],
  );
  const counts = data.usage;
  const titles = {
    publish: "Publish this sheet?",
    reserve: "Reserve for 30 minutes?",
    release: "Release this sheet?",
    collect: "Confirm collection",
    remove: "Remove this listing?",
    finish: "Record your build",
  };
  const labels = {
    publish: "Publish sheet",
    reserve: "Reserve sheet",
    release: "Release hold",
    collect: "Confirm collection",
    remove: "Remove listing",
    finish: "Save build",
  };
  const ready = valid(row) && confirmed;
  const localStock = () => ({
    w: row.w,
    h: row.h,
    price: row.price,
    thickness: row.thickness,
    material: row.material,
    id: "L" + (privateRows.length + 1),
    name: name.trim() || "My stock",
    shop: "private",
    available: true,
  });
  return (
    <>
      <div className="lead">
        <div>
          <h1>Material exchange</h1>
          <p>
            {hosted
              ? "Public demo · Use sample pickup details. Exchange listings and holds reset when the server restarts."
              : "Discover suppliers, list your own offcuts and arrange local pickup."}
          </p>
        </div>
        <div className="actions">
          <button
            className="outline"
            disabled={!!busy}
            onClick={() => perform("Refresh", refresh)}
          >
            <RefreshCw />
            Refresh
          </button>
          <button className="primary" onClick={() => switchView("Add stock")}>
            <Plus />
            Add stock
          </button>
        </div>
      </div>
      <div className="sectiontabs">
        {[
          ["Community", Layers3],
          ["Find suppliers", Search],
          ["Add stock", Store],
          ["Impact", ChartPie],
        ].map(([t, Icon]) => (
          <button
            key={t}
            className={section === t ? "selected" : ""}
            onClick={() => switchView(t)}
          >
            <Icon />
            {t}
          </button>
        ))}
      </div>
      {error && !action && (
        <p className="callout error" role="alert">
          {error}
        </p>
      )}
      {section === "Community" && (
        <div className="exchangeGrid">
          <section className="card">
            <header className="cardhead">
              <h2>
                <Store />
                Community listings
              </h2>
              <span className="count">{live.length} sheets</span>
              <div className="grow" />
              {!!selected.length && (
                <button className="dark" onClick={() => enterStudio(selected)}>
                  Design with {selected.length}
                </button>
              )}
            </header>
            {!live.length && (
              <div className="empty">
                <Box />
                <h2>
                  {loaded ? "No shared offcuts yet" : "Checking listings…"}
                </h2>
                <p>
                  Only owner-posted sheets appear here. Explore the sample
                  workshops in the Workshops tab.
                </p>
                <button
                  className="outline"
                  onClick={() => switchView("Add stock")}
                >
                  List your first sheet
                </button>
              </div>
            )}
            {live.map((s) => (
              <div className="listing" key={s.id}>
                <div className="line">
                  <i className={"swatch wood " + s.material.split(" ")[0]} />
                  <div>
                    <b>
                      {s.material} · {s.thickness} mm
                    </b>
                    <small>
                      {s.w} × {s.h} mm · {s.id}
                    </small>
                  </div>
                  <div className="grow" />
                  <b>{format(s.price)}</b>
                </div>
                <p>
                  <b>{s.name}</b> · {s.pickup}
                </p>
                {s.untilTime && (
                  <p className="callout">
                    Held until{" "}
                    {new Date(s.untilTime).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                    {s.code && (
                      <>
                        {" "}
                        · Pickup code <b>{s.code}</b>
                      </>
                    )}
                  </p>
                )}
                <div className="line">
                  {(!s.untilTime || s.reservedByMe) && (
                    <label className="tick">
                      <input
                        type="checkbox"
                        checked={chosen.includes(s.id)}
                        onChange={(e) =>
                          select(
                            e.target.checked
                              ? [...chosen, s.id]
                              : chosen.filter((i) => i !== s.id),
                          )
                        }
                      />
                      Use in design
                    </label>
                  )}
                  <div className="grow" />
                  {s.mine ? (
                    <>
                      <span className="count">Your stock</span>
                      <button
                        className="outline"
                        onClick={() =>
                          start(s.untilTime ? "collect" : "remove", s)
                        }
                      >
                        {s.untilTime ? "Enter pickup code" : "Remove"}
                      </button>
                    </>
                  ) : (
                    <button
                      className="outline"
                      onClick={() =>
                        start(s.reservedByMe ? "release" : "reserve", s)
                      }
                    >
                      {s.reservedByMe ? "Cancel hold" : "Reserve"}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </section>
          <aside className="stack">
            <section className="card pad">
              <h2>
                <ClipboardCheck />
                Pickup workflow
              </h2>
              <ol>
                <li>Reserve a sheet for 30 minutes. No payment is taken.</li>
                <li>
                  Show your code at the public pickup point. The owner enters it
                  at handoff.
                </li>
                <li>Record the finished project under Impact.</li>
              </ol>
              <small>
                Keep this browser profile. A device cookie identifies your
                listings and holds. No account recovery is available.
              </small>
            </section>
            <section className="card pad">
              <h2>
                <NetworkIcon />
                Workshop agent
              </h2>
              <p>
                Download a portable snapshot of your available sheets. Publish
                it on your site for other agents to discover.
              </p>
              <button
                className="outline"
                disabled={!!busy || !mine.some((s) => !s.untilTime)}
                onClick={() =>
                  kit(
                    mine.filter((s) => !s.untilTime),
                    mine[0].name,
                  )
                }
              >
                <Download />
                Download agent kit
              </button>
            </section>
          </aside>
        </div>
      )}
      {section === "Find suppliers" && (
        <div className="exchangeGrid">
          <section className="card pad">
            <h2>
              <Search />
              Search by city or area
            </h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                perform("Searching", async () => {
                  found(null);
                  found((await api("search", { location: city })).hits);
                });
              }}
            >
              <div className="line">
                <input
                  aria-label="City or area"
                  required
                  maxLength={64}
                  value={city}
                  onChange={(e) => locate(e.target.value)}
                />
                <button disabled={!!busy} className="dark">
                  <Search />
                  {busy === "Searching" ? "Searching…" : "Search"}
                </button>
              </div>
            </form>
            <small>
              Tavily receives this location and a material search. Results are
              unverified leads, with no stock or partnership implied.
            </small>
            {hits?.length === 0 && <p>No results. Try a nearby city.</p>}
            {hits?.map((r, i) => (
              <article className="leadresult" key={i}>
                <a href={r.url} rel="noreferrer" target="_blank">
                  {r.title}
                  <ExternalLink />
                </a>
                <small>{new URL(r.url).hostname}</small>
                <p>{r.info}</p>
                <button className="outline" onClick={() => importFrom(r.url)}>
                  Review catalog
                </button>
              </article>
            ))}
          </section>
          <aside className="card pad">
            <h2>
              <BookOpen />
              Public listing study
            </h2>
            <p>
              Use a published birch offcut from Puretree Timber to test the fit
              of a desk organizer. This is a dimension check only.
            </p>
            <button className="outline" onClick={() => switchView("Impact")}>
              See the case study
            </button>
          </aside>
        </div>
      )}
      {section === "Add stock" && (
        <div className="exchangeGrid">
          <section className="card pad">
            <h2>
              <Store />
              Add workshop material
            </h2>
            <div className="segments">
              {["Manual", "Website", "Photo"].map((m) => (
                <button
                  key={m}
                  disabled={!!busy}
                  className={mode === m ? "active" : ""}
                  onClick={() => chooseMode(m)}
                >
                  {m === "Photo" ? (
                    <Camera />
                  ) : m === "Website" ? (
                    <Globe />
                  ) : (
                    <Plus />
                  )}
                  {m}
                </button>
              ))}
            </div>
            {mode === "Website" && (
              <>
                <label>
                  Public product or workshop URL
                  <input
                    type="url"
                    value={url}
                    placeholder="https://…"
                    onChange={(e) => setUrl(e.target.value)}
                  />
                </label>
                <small>
                  Firecrawl reads this public page without its query string.
                  Mistral receives the extracted catalog text. Enter the INR
                  price yourself.
                </small>
                <button
                  className="dark"
                  disabled={!!busy || !url.trim()}
                  onClick={extract}
                >
                  <Sparkles />
                  {busy === "Extracting"
                    ? "Reading catalog…"
                    : "Import catalog"}
                </button>
              </>
            )}
            {mode === "Photo" && (
              <>
                <label className="upload">
                  {image ? <img alt="Local preview" src={image} /> : <Camera />}
                  Choose a photo
                  <input
                    type="file"
                    disabled={!!busy}
                    accept="image/jpeg,image/png,image/webp"
                    onChange={async (e) => {
                      if (!e.target.files[0]) return;
                      try {
                        preview(await jpeg(e.target.files[0]));
                        edit([blank]);
                        index(0);
                        fail("");
                        confirm(false);
                      } catch (err) {
                        fail(err.message);
                      }
                    }}
                  />
                </label>
                <label>
                  Known length of visible reference
                  <Field
                    label="Reference length"
                    unit="mm"
                    value={reference}
                    set={ref}
                  />
                </label>
                <small>
                  Photograph one sheet flat beside a ruler or a known-length
                  reference. Analyze sends the resized image and length to
                  Mistral. KerfPact does not store the photo. Measure the actual
                  sheet before using it.
                </small>
                {image && (
                  <Calibrate
                    key={image}
                    image={image}
                    reference={reference}
                    apply={(v) => {
                      change({
                        ...v,
                        note: "Estimated from your five points. Verify physically.",
                      });
                      fail("");
                      notify("Measurements added to the review form.");
                    }}
                  />
                )}
                <button
                  className="dark"
                  disabled={!!busy || !image || !reference}
                  onClick={extract}
                >
                  <Sparkles />
                  {busy === "Extracting" ? "Analyzing…" : "Analyze photo"}
                </button>
              </>
            )}
            <div className="line">
              <h2>Review sheet</h2>
              <div className="grow" />
              {rows.length > 1 && (
                <div className="choice">
                  <select
                    aria-label="Extracted sheet"
                    value={idx}
                    onChange={(e) => {
                      index(+e.target.value);
                      confirm(false);
                    }}
                  >
                    {rows.map((r, i) => (
                      <option value={i} key={i}>
                        {i + 1} · {r.w || "?"} × {r.h || "?"}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
            {row.note && <p className="callout">Review · {row.note}</p>}
            <Editor {...{ row, change }} />
            <label className="tick">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => confirm(e.target.checked)}
              />
              I checked the material, measurements and price.
            </label>
            <div className="line wrap">
              <button
                className="outline"
                disabled={!ready}
                onClick={() => enterStudio([{ ...localStock() }])}
              >
                <Box />
                Preview projects
              </button>
              <button
                className="outline"
                disabled={!ready || privateRows.length >= 30}
                onClick={() => {
                  addPrivate([...privateRows, localStock()]);
                  edit(
                    rows.length === 1
                      ? [blank]
                      : rows.filter((_, i) => i !== idx),
                  );
                  index(0);
                  confirm(false);
                  notify("Added to your private kit.");
                }}
              >
                Add to private kit
              </button>
            </div>
          </section>
          <aside className="stack">
            <section className="card pad">
              <h2>
                <Store />
                Publish to the exchange
              </h2>
              <p>
                Only list material you own or manage. Your workshop name, sheet
                and pickup point will be public.
              </p>
              <label>
                Workshop name
                <input
                  placeholder="Workshop name"
                  maxLength={55}
                  value={name}
                  onChange={(e) => rename(e.target.value)}
                />
              </label>
              <label>
                Public pickup point and hours
                <input
                  maxLength={90}
                  placeholder="Campus lab desk, 10 am – 4 pm"
                  value={pickup}
                  onChange={(e) => place(e.target.value)}
                />
              </label>
              <button
                className="primary"
                disabled={!ready || !name.trim() || !pickup.trim() || !!busy}
                onClick={() =>
                  start("publish", { ...row, name, pickup, note: undefined })
                }
              >
                Review publication
              </button>
            </section>
            <section className="card pad">
              <h2>
                <NetworkIcon />
                Private agent kit
              </h2>
              <p>
                Bundle checked sheets into an agentic site with a read-only
                inventory bridge. Drafts last until reload.
              </p>
              {privateRows.map((r, i) => (
                <div key={i} className="line">
                  <small>
                    {r.material} · {r.w} × {r.h} mm
                  </small>
                  <div className="grow" />
                  <button
                    className="icon"
                    aria-label={"Remove draft " + (i + 1)}
                    onClick={() =>
                      addPrivate(privateRows.filter((_, j) => i !== j))
                    }
                  >
                    <Trash2 />
                  </button>
                </div>
              ))}
              <button
                className="outline"
                disabled={!!busy || !privateRows.length}
                onClick={() => kit(privateRows, name)}
              >
                <Download />
                Download site · {privateRows.length}{" "}
                {privateRows.length === 1 ? "sheet" : "sheets"}
              </button>
              {!!privateRows.length && (
                <button
                  className="outline"
                  onClick={() =>
                    enterStudio(
                      privateRows.map((r, i) => ({ ...r, id: "L" + (i + 1) })),
                    )
                  }
                >
                  Design with these sheets
                </button>
              )}
            </section>
          </aside>
        </div>
      )}
      {section === "Impact" && (
        <>
          <section className="card metrics impact">
            {[
              ["Confirmed pickups", data.impact.count],
              [
                "Sheet area collected",
                loaded ? (data.impact.area / 1e6).toFixed(3) + " m²" : null,
              ],
              ["Reported builds", data.impact.builds],
            ].map(([k, v]) => (
              <div key={k}>
                <span>{k}</span>
                <strong>{v ?? "—"}</strong>
              </div>
            ))}
          </section>
          <div className="exchangeGrid">
            <section className="card pad pilot">
              <h2>
                <BookOpen />
                From listing to cut plan
              </h2>
              <p>
                Puretree Timber listed birch plywood offcut #18348 at 454 × 415
                × 12 mm for £21.06 including VAT. Checked December 13, 2026.
                Availability may change.
              </p>
              <Drawing page={pilot.plan.pages[0]} identity="benchmark" />
              <p>
                All {pilot.plan.placed} parts of the standard desk organizer fit
                with a 3 mm kerf, using {pilot.plan.utilization.toFixed(1)}% of
                the sheet. This calculation is separate from pickup totals.
              </p>
              <div className="line wrap">
                <a href={benchmark.url} target="_blank" rel="noreferrer">
                  Source listing <ExternalLink />
                </a>
                <button
                  className="outline"
                  onClick={() => importFrom(benchmark.url)}
                >
                  Review source catalog
                </button>
              </div>
            </section>
            <aside className="card pad">
              <h2>
                <Leaf />
                My pilot records
              </h2>
              <p>
                Only a confirmed code exchange counts as a pickup. Finished
                builds and replacement prices are participant reports.
              </p>
              {!data.sheets.some((s) => s.collected) && (
                <small>Your confirmed collections will appear here.</small>
              )}
              {data.sheets
                .filter((s) => s.collected)
                .map((s) => (
                  <article className="leadresult" key={s.id}>
                    <b>
                      {s.id} · {s.name}
                    </b>
                    <p>
                      {s.w} × {s.h} mm · {format(s.price)}
                    </p>
                    {s.finished ? (
                      <p>
                        {s.project} · {format(s.baseline)} replacement quote ·{" "}
                        {format(s.baseline - s.price)} difference
                      </p>
                    ) : s.reservedByMe ? (
                      <button
                        className="outline"
                        onClick={() => start("finish", s)}
                      >
                        Record build
                      </button>
                    ) : (
                      <small>Collection confirmed</small>
                    )}
                  </article>
                ))}
              <button
                className="outline"
                disabled={!data.sheets.some((s) => s.collected)}
                onClick={() =>
                  download(
                    "kerfpact-impact.json",
                    JSON.stringify(
                      data.sheets.filter((s) => s.collected),
                      null,
                      2,
                    ),
                    "application/json",
                  )
                }
              >
                <Download />
                Export records
              </button>
            </aside>
          </div>
        </>
      )}
      {counts && (
        <small className="quota">
          Shared daily usage · Search {counts.searches}/10 · Import{" "}
          {counts.imports}/5 · AI {counts.ai}/10 · Resets at midnight UTC
        </small>
      )}
      {action && (
        <Dialog
          title={titles[action.kind]}
          close={() => {
            ask(null);
            fail("");
          }}
        >
          <b>
            {action.item.name} · {action.item.material}
          </b>
          <p>
            {action.item.w} × {action.item.h} × {action.item.thickness} mm ·{" "}
            {format(action.item.price)}
            <br />
            {action.item.pickup}
          </p>
          {action.kind === "publish" && (
            <p>
              By publishing I confirm I control this sheet and authorize public
              listing and pickup holds. Keep this browser profile to manage it.
            </p>
          )}
          {action.kind === "reserve" && (
            <p>
              This removes the sheet from public availability for 30 minutes.
              Show the owner your pickup code only when you collect it. No
              payment is processed.
            </p>
          )}
          {action.kind === "collect" && (
            <label>
              Buyer’s pickup code
              <input
                value={code}
                maxLength={10}
                onChange={(e) => codeSet(e.target.value)}
              />
              Confirm only after handoff.
            </label>
          )}
          {action.kind === "finish" && (
            <>
              <label>
                What did you make?
                <input
                  value={project}
                  maxLength={80}
                  onChange={(e) => title(e.target.value)}
                />
              </label>
              <label>
                Comparable replacement quote (₹)
                <Field value={baseline} set={cost} label="Replacement quote" />
              </label>
              <small>
                Enter an actual quote. This record is shared with the sheet
                owner.
              </small>
            </>
          )}
          {error && <p className="error">{error}</p>}
          <button
            className="primary"
            disabled={
              !!busy ||
              (action.kind === "collect" && code.length !== 10) ||
              (action.kind === "finish" && (!project.trim() || baseline === ""))
            }
            onClick={transact}
          >
            {labels[action.kind]}
          </button>
        </Dialog>
      )}
    </>
  );
}
function NetworkIcon() {
  return <PackageCheck />;
}
