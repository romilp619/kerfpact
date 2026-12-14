import React, { useEffect, useState, useRef } from "react";
import {
  X,
  Check,
  Settings2,
  Send,
  RefreshCw,
  ExternalLink,
  Download,
  FileText,
  Printer,
  Image,
  ShoppingBag,
  Network,
  CodeXml,
} from "lucide-react";
import { shops, format, letter } from "./data";
import { Field } from "./Controls";
import { toolKeys } from "./client";
export function Dialog({ title, close, children }) {
  const ref = useRef();
  useEffect(() => {
    const d = ref.current;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      aria-label={title}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="dialoginner">
        <header className="cardhead">
          <h2>{title}</h2>
          <div className="grow" />
          <button className="icon" aria-label="Close" onClick={close}>
            <X />
          </button>
        </header>
        <div className="dialogbody">{children}</div>
      </div>
    </dialog>
  );
}
export function Options({ p, change, close }) {
  const [margin, setM] = useState(p.margin),
    [budget, setB] = useState(p.budget);
  return (
    <>
      <label>
        Edge margin
        <Field label="Edge margin" value={margin} set={setM} unit="mm" />
      </label>
      <p>Leave this much clearance on every side of the sheet.</p>
      <label>
        Material budget
        <Field
          label="Material budget"
          value={budget}
          set={setB}
          unit="₹"
          placeholder="No limit"
          max={1000000}
        />
      </label>
      <button
        className="primary"
        onClick={() => {
          change({ margin, budget });
          close();
        }}
      >
        Apply settings
      </button>
    </>
  );
}
export function Settings({ settings, save, hosted }) {
  const [keys, updateKeys] = useState(() => ({ ...toolKeys }));
  function apply(v) {
    if (hosted) Object.assign(toolKeys, keys);
    save(v);
  }
  const [mode, setMode] = useState(settings.byokKey ? "external" : "local");
  const [url, setUrl] = useState(
    settings.routerOverride || "https://api.mistral.ai/v1",
  );
  const [model, setModel] = useState(
    settings.modelOverride || "mistral-small-latest",
  );
  const [key, setKey] = useState(settings.byokKey || "");
  const [error, setError] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (mode === "external") {
          try {
            const u = new URL(url);
            if (
              u.protocol !== "https:" ||
              u.search ||
              u.hash ||
              u.username ||
              u.password ||
              !model.trim() ||
              !key.trim()
            )
              throw Error();
            apply({
              routerOverride: url.trim().replace(/\/$/, ""),
              modelOverride: model.trim(),
              byokKey: key.trim(),
            });
          } catch {
            setError("Enter a valid HTTPS base URL, model and key.");
          }
        } else apply({});
      }}
    >
      <div className="segments">
        {["local", "external"].map((m, i) => (
          <button
            type="button"
            key={m}
            className={mode === m ? "active" : ""}
            onClick={() => setMode(m)}
          >
            {i ? "Mistral / custom" : "Local"}
          </button>
        ))}
      </div>
      {mode === "local" ? (
        <p>
          The local planner uses rules to read dimensions and call workshop
          agents. It works without a key. Saving local mode forgets the chat
          router and its key.
        </p>
      ) : (
        <>
          <label>
            OpenAI-compatible router
            <input
              type="url"
              required
              value={url}
              onChange={(e) => {
                setKey("");
                setUrl(e.target.value);
              }}
            />
          </label>
          <label>
            Model
            <input
              required
              value={model}
              onChange={(e) => setModel(e.target.value)}
            />
          </label>
          <label>
            API key
            <input
              type="password"
              required
              autoComplete="off"
              value={key}
              onChange={(e) => setKey(e.target.value)}
            />
          </label>
          <p>
            Ask AI sends your request and any requested plan or workshop data
            directly to this router. Usage may incur charges. Your key stays in
            tab memory and goes only to this URL. The provider must allow
            browser requests.
          </p>
        </>
      )}
      {error && <p className="error">{error}</p>}
      {hosted && (
        <details>
          <summary>Optional tools · personal API keys</summary>
          <p>
            Keys stay in this tab until reload. When you use an optional tool,
            KerfPact sends only the necessary keys through its server to the
            named providers. They are not saved on the server. Provider charges
            may apply.
          </p>
          {Object.keys(keys).map((name) => (
            <label key={name}>
              {name} ·{" "}
              {name === "Mistral"
                ? "design and photo assistance"
                : name === "Tavily"
                  ? "search"
                  : "page import"}
              <input
                type="password"
                autoComplete="off"
                maxLength={512}
                value={keys[name]}
                onChange={(e) =>
                  updateKeys({ ...keys, [name]: e.target.value.trim() })
                }
              />
            </label>
          ))}
          <button
            type="button"
            className="outline"
            onClick={() =>
              updateKeys({ Mistral: "", Tavily: "", Firecrawl: "" })
            }
          >
            Clear tool keys
          </button>
        </details>
      )}
      <button className="primary">Save settings</button>
    </form>
  );
}
export function AgentPanel({
  settings,
  setModal,
  agent,
  run,
  proposal,
  apply,
  logs,
  peer,
}) {
  const [request, setRequest] = useState("");
  const ask = () => {
    if (request.trim()) {
      run(request);
      setRequest("");
    }
  };
  return (
    <>
      <button className="modelbtn" onClick={() => setModal("settings")}>
        <Settings2 />
        {settings.modelOverride || "Local · rule-based"}
        <div className="grow" />
        Model settings
      </button>
      <p>
        {peer
          ? "Ask this workshop for its available material."
          : "Describe the parts in millimetres, ask about the layout or check available stock."}
      </p>
      <div className="suggestions">
        {(peer
          ? ["List available stock"]
          : [
              "12 signs 100 × 150 mm, 6 mm birch, under ₹500",
              "Summarize my plan",
              "What can I build?",
              "Check all workshops",
            ]
        ).map((s) => (
          <button key={s} disabled={agent.busy} onClick={() => setRequest(s)}>
            {s}
          </button>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask();
        }}
      >
        <textarea
          placeholder="Enter your request…"
          aria-label="Request"
          value={request}
          rows="3"
          onChange={(e) => setRequest(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              if (!agent.busy) ask();
            }
          }}
        />
        <button className="primary" disabled={!request.trim() || agent.busy}>
          <Send />
          {agent.busy ? "Running…" : "Send request"}
        </button>
      </form>
      {agent.reply && (
        <div className="response" aria-live="polite">
          {agent.reply}
        </div>
      )}
      {proposal && (
        <div className="proposal">
          <b>Proposed cut list</b>
          <p>
            {proposal.material} · {proposal.thickness} mm{" "}
            {proposal.budget !== "" &&
              " · " + format(proposal.budget) + " budget"}
          </p>
          {proposal.parts.map((r, i) => (
            <div key={i}>
              {letter(i)} · {r.q} × ({r.w} × {r.h} mm)
            </div>
          ))}
          <button className="primary" onClick={apply}>
            Apply and optimize
          </button>
        </div>
      )}
      {!!logs.length && (
        <details>
          <summary>View agent activity</summary>
          {logs.map((l, i) => (
            <p key={i}>{l}</p>
          ))}
        </details>
      )}
    </>
  );
}
export function NetworkPanel({ site, logs, run, busy, settings, synced }) {
  return (
    <>
      <p>
        KerfPact runs published agent networks in this tab. Sync reads public
        demo inventory from each approved workshop. Unsynced shops are excluded
        after a sync.
      </p>
      {shops.map((s) => (
        <div key={s.id} className="networkrow">
          <Network />
          <div>
            <b>{s.name}</b>
            <small>
              {synced === null
                ? "Bundled sample"
                : synced.includes(s.id)
                  ? "Inventory received"
                  : "No inventory received"}
            </small>
          </div>
          <div className="grow" />
          <a
            href={site.urls[s.id] + "/"}
            target="_blank"
            rel="noreferrer"
            aria-label={"Visit " + s.name}
          >
            <ExternalLink />
          </a>
        </div>
      ))}
      <button
        className="primary"
        disabled={busy}
        onClick={() => run("Sync stock", true)}
      >
        <RefreshCw />
        {busy ? "Checking…" : "Sync workshops"}
      </button>
      <p>
        Sync uses the local inventory router. Assistant model ·{" "}
        {settings.modelOverride || "Local rules"}
      </p>
      {!!logs.length && (
        <div className="log">
          {logs.map((l, i) => (
            <p key={i}>{l}</p>
          ))}
        </div>
      )}
      <div className="links">
        <a href="./agent-manifest.json" target="_blank">
          Manifest
        </a>
        <a href="./kerfpact.network.json" target="_blank">
          Network JSON
        </a>
        <a href="./runtime/engine.js" target="_blank">
          Runtime
        </a>
        <a href="./kerfpact-source.zip" download>
          Source kit
        </a>
      </div>
      <details>
        <summary>Try the 1 mm adjustment</summary>
        <p>
          In Ask AI, select the 12 signs example, send it and apply the draft.
          Sync all three workshops for a ₹180 plan. Sync again and decline
          FormLab. Close this panel to review the 99 mm alternative and approve
          the change.
        </p>
      </details>
    </>
  );
}
export function ExportPanel({ plan, index, doExport }) {
  return (
    <>
      <p>
        {plan.pages.length} sheets · {plan.placed} parts · {format(plan.price)}
        {plan.missing.length ? " · Partial layout" : ""}
      </p>
      {[
        [
          Printer,
          "Print or save PDF",
          "All sheets and cut coordinates",
          "print",
        ],
        [Image, "Vector diagram", "Sheet " + (index + 1) + " · SVG", "svg"],
        [FileText, "Cut list", "All parts and positions · CSV", "csv"],
        [
          ShoppingBag,
          "Pickup requests",
          "Unsent drafts for demo workshops · TXT",
          "pickup",
        ],
      ].map(([Icon, name, desc, key]) => (
        <button key={key} className="exportitem" onClick={() => doExport(key)}>
          <Icon />
          <div>
            <b>{name}</b>
            <small>{desc}</small>
          </div>
          <div className="grow" />
          <Download />
        </button>
      ))}
    </>
  );
}
