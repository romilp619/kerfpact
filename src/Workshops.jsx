import { Lineage, ReturnStock } from "./Circulation";
import React, { useState, useEffect } from "react";
import {
  MapPin,
  Clock,
  ExternalLink,
  RefreshCw,
  Plus,
  Store,
  Check,
  ChevronDown,
} from "lucide-react";
import { shops, materials, format, samples, validInventory } from "./data";
import { Field, MaterialFields } from "./Controls";
import { Dialog } from "./Dialogs";
export function WorkshopList({
  inventory,
  site,
  peer,
  synced,
  run,
  busy,
  update,
  notify,
  active,
}) {
  const [selected, choose] = useState(active || peer?.id || shops[0].id);
  const [material, filter] = useState("All materials");
  const [adding, add] = useState(null);
  useEffect(() => {
    if (!peer) return;
    function refresh(e) {
      if (e.key === "kerfpact-stock-" + peer.id && e.newValue) {
        const rows = JSON.parse(e.newValue);
        if (validInventory(rows, peer.id)) update(rows);
      }
    }
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, [peer, update]);
  if (peer && location.hash.startsWith("#return="))
    return <ReturnStock {...{ peer, inventory, update, notify }} />;
  const shop = shops.find((s) => s.id === selected);
  const rows = inventory.filter(
    (r) =>
      r.shop === selected &&
      (material === "All materials" || r.material === material),
  );
  const edit = (data) => {
    if (!validInventory(data, selected))
      return notify(
        "Check the dimensions and price. A workshop can hold up to 50 sheets.",
      );
    localStorage.setItem("kerfpact-stock-" + selected, JSON.stringify(data));
    update(data);
    add(null);
    notify("Demo inventory updated in this browser.");
  };
  return (
    <>
      <div className="lead">
        <div>
          <h1>{peer ? shop.name : "Workshops"}</h1>
          <p>
            {peer
              ? "Manage demo sheets stored in this browser."
              : "Compare offcuts across three demo workshops in Bengaluru."}
          </p>
        </div>
        {peer ? (
          <button
            className="primary"
            onClick={() =>
              add({
                shop: selected,
                id:
                  selected[0].toUpperCase() +
                  String(inventory.length + 1).padStart(2, "0"),
                material: materials[0],
                thickness: 12,
                price: 150,
                w: 600,
                h: 400,
                available: true,
              })
            }
          >
            <Plus />
            Add sheet
          </button>
        ) : (
          <button
            className="primary"
            disabled={busy}
            onClick={() => run("Sync stock", true)}
          >
            <RefreshCw />
            {busy ? "Checking…" : "Sync workshops"}
          </button>
        )}
      </div>
      {!peer && (
        <div className="shoplist">
          {shops.map((s) => (
            <button
              className={"card shop " + (selected === s.id ? "chosen" : "")}
              key={s.id}
              onClick={() => choose(s.id)}
            >
              <Store />
              <b>{s.name}</b>
              <small>
                {s.area} ·{" "}
                {synced === null
                  ? "Sample"
                  : synced.includes(s.id)
                    ? "Synced"
                    : "Unavailable"}
              </small>
            </button>
          ))}
        </div>
      )}
      <section className="card catalog">
        <header className="cardhead">
          <h2>{shop.name}</h2>
          <div className="grow" />
          {!peer && (
            <a
              href={site.urls[selected] + "/"}
              target="_blank"
              rel="noreferrer"
            >
              Workshop site <ExternalLink />
            </a>
          )}
        </header>
        <div className="shopinfo">
          <MapPin />
          {shop.area} <Clock />
          {shop.time}
          <div className="grow" />
          <div className="choice">
            <select
              aria-label="Filter material"
              value={material}
              onChange={(e) => filter(e.target.value)}
            >
              {["All materials", ...materials].map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
            <ChevronDown />
          </div>
        </div>
        {rows.map((r) => (
          <div className="stockrow" key={r.id}>
            <i className={"wood swatch " + r.material.split(" ")[0]} />
            <div>
              <b>
                {r.material} · {r.thickness} mm
              </b>
              <small>
                {r.id} · {r.w} × {r.h} mm
              </small>
              <Lineage sheet={r} />
            </div>
            <div className="grow" />
            <b>{format(r.price)}</b>
            {r.consumed && <small>Cut complete</small>}
            {peer && !r.consumed && (
              <button
                className="outline"
                onClick={() =>
                  edit(
                    inventory.map((x) =>
                      r.id === x.id ? { ...x, available: !r.available } : x,
                    ),
                  )
                }
              >
                {r.available ? "Mark unavailable" : "Restore sheet"}
              </button>
            )}
          </div>
        ))}
        {!rows.length && <p className="empty">No matching sheets received.</p>}
      </section>
      {peer && (
        <div className="endlinks">
          <button
            className="outline"
            onClick={() => {
              if (
                window.confirm("Replace local changes with sample inventory?")
              )
                edit(samples(selected));
            }}
          >
            Reset inventory
          </button>
          <a target="_blank" href="./agent-manifest.json">
            Agent manifest
          </a>
          <a target="_blank" href={"./" + selected + "_stock.network.json"}>
            Network JSON
          </a>
        </div>
      )}
      {adding && (
        <Dialog title="Add sheet" close={() => add(null)}>
          <MaterialFields p={adding} change={(v) => add({ ...adding, ...v })} />
          <div className="double">
            {["w", "h"].map((k, i) => (
              <label key={k}>
                {i ? "Height" : "Width"}
                <Field
                  label={k}
                  value={adding[k]}
                  set={(n) => add({ ...adding, [k]: n })}
                  unit="mm"
                />
              </label>
            ))}
          </div>
          <button
            className="primary"
            disabled={!validInventory([...inventory, adding], selected)}
            onClick={() => edit([...inventory, adding])}
          >
            Save sheet
          </button>
        </Dialog>
      )}
    </>
  );
}
