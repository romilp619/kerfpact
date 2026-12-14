import React, { useState } from "react";
import { Recycle, ExternalLink, Check, History } from "lucide-react";
import { shops, validInventory } from "./data";
import { verifyProposal } from "./verify";
import { Drawing } from "./Board";
export function passportUrl(site, offer, index) {
  const { plan, p } = offer;
  // Only send cut geometry and stock identifiers in the fragment. No belongings or credentials.
  const payload = {
    p,
    plan: {
      ...plan,
      pages: plan.pages.map(({ sheet, ...other }) => {
        const { shop, id, w, h, material, thickness, price, available } = sheet;
        return {
          ...other,
          sheet: { shop, id, w, h, material, thickness, price, available },
        };
      }),
    },
    index,
  };
  return (
    site.urls[plan.pages[index].sheet.shop] +
    "/#return=" +
    encodeURIComponent(JSON.stringify(payload))
  );
}
function readTransfer(peer, inventory) {
  try {
    const { p, plan, index } = JSON.parse(
      decodeURIComponent(location.hash.slice(8)),
    );
    const page = plan.pages[index],
      original = inventory.find(
        (s) => s.id === page.sheet.id && s.shop === peer.id,
      );
    if (!original || !original.available || page.sheet.shop !== peer.id)
      throw Error();
    const now = Date.now();
    const report = verifyProposal(
      p,
      plan,
      plan.pages.map((q, i) => (i === index ? original : q.sheet)),
      [],
      [],
      now,
      now,
    );
    if (!report.ok) throw Error();
    return { page, original, parts: page.cuts.length };
  } catch {
    return null;
  }
}
export function ReturnStock({ peer, inventory, update, notify }) {
  const transfer = readTransfer(peer, inventory);
  const [pieces, change] = useState(
    () =>
      transfer?.page.free
        .filter((f) => Math.min(f.w, f.h) >= 20)
        .map((f) => ({
          ...f,
          maxW: f.w,
          maxH: f.h,
          include: true,
          price: 0,
        })) || [],
  );
  const [confirm, agree] = useState(false),
    [message, tell] = useState("");
  const quit = () => {
    history.replaceState(null, "", location.pathname);
    update([...inventory]);
  };
  if (!transfer)
    return (
      <div className="card pactBox">
        <h2>Sheet unavailable or dimensions changed</h2>
        <p>Refresh offers in Design lab before continuing.</p>
        <button className="outline" onClick={quit}>
          Back to inventory
        </button>
      </div>
    );
  const { original, page, parts } = transfer;
  const selected = pieces.filter((r) => r.include);
  function record() {
    try {
      const key = "kerfpact-stock-" + peer.id;
      const live = JSON.parse(localStorage.getItem(key) || "null") || inventory;
      if (!readTransfer(peer, live))
        throw Error("Stock changed. Refresh the source plan.");
      if (
        !confirm ||
        !selected.length ||
        selected.some(
          (r) =>
            !Number.isInteger(r.w) ||
            r.w < 20 ||
            r.w > r.maxW ||
            !Number.isInteger(r.h) ||
            r.h < 20 ||
            r.h > r.maxH ||
            !Number.isInteger(r.price) ||
            r.price < 0 ||
            r.price > 1e6,
        )
      )
        throw Error(
          "Keep pieces of at least 20 × 20 mm within the shown limits. Check prices and confirm cutting.",
        );
      const created = Date.now();
      const children = selected.map((r) => ({
        id:
          peer.id[0].toUpperCase() +
          "-" +
          crypto.randomUUID().slice(0, 8).toUpperCase(),
        shop: peer.id,
        w: r.w,
        h: r.h,
        material: original.material,
        thickness: original.thickness,
        price: r.price,
        available: true,
        lineage: [
          ...(original.lineage || []),
          {
            id: original.id,
            shop: peer.id,
            w: original.w,
            h: original.h,
            parts,
            created,
          },
        ],
      }));
      const rows = [
        ...live.map((r) =>
          r.id === original.id
            ? { ...r, available: false, consumed: created }
            : r,
        ),
        ...children,
      ];
      if (!validInventory(rows, peer.id))
        throw Error("Workshop inventory limit reached. Select fewer remnants.");
      localStorage.setItem(key, JSON.stringify(rows));
      history.replaceState(null, "", location.pathname);
      update(rows);
      notify(children.length + " pieces returned to local demo stock.");
    } catch (e) {
      tell(e.message);
    }
  }
  return (
    <section className="pact card pactBox">
      <div className="pactTitle">
        <h2>
          <Recycle />
          Return usable pieces · {peer.name} {original.id}
        </h2>
        <button className="outline" onClick={quit}>
          Cancel
        </button>
      </div>
      <p>
        Local demo · Retire this sheet after cutting {parts} parts. Confirm the
        actual dimensions of each usable remnant. Pieces under 20 mm on either
        axis are excluded. The workshop agent will offer these pieces on the
        next stock check.
      </p>
      <div className="returnGrid">
        <Drawing page={page} />
        <div>
          <small>Keep · Width × height (mm, min 20) · Price (₹)</small>
          {pieces.map((piece, i) => (
            <div className="remnantRow" key={i}>
              <input
                type="checkbox"
                aria-label={"Keep piece " + (i + 1)}
                checked={piece.include}
                onChange={(e) =>
                  change(
                    pieces.map((x) =>
                      piece === x ? { ...x, include: e.target.checked } : x,
                    ),
                  )
                }
              />
              {["w", "h", "price"].map((f, k) => (
                <input
                  type="number"
                  key={f}
                  aria-label={
                    ["Remnant width ", "Remnant height ", "Remnant price "][k] +
                    (i + 1)
                  }
                  min={k === 2 ? 0 : 20}
                  max={[piece.maxW, piece.maxH, 1000000][k]}
                  value={piece[f]}
                  onChange={(e) =>
                    change(
                      pieces.map((x) =>
                        piece === x
                          ? {
                              ...x,
                              [f]: e.target.value === "" ? "" : +e.target.value,
                            }
                          : x,
                      ),
                    )
                  }
                />
              ))}
            </div>
          ))}
          <label className="pactTick">
            <input
              type="checkbox"
              checked={confirm}
              onChange={(e) => agree(e.target.checked)}
            />
            I confirm the cut is complete and these dimensions are correct for
            this local demo.
          </label>
          {message && <p role="alert">{message}</p>}
          <button
            className="primary"
            disabled={!confirm || !selected.length}
            onClick={record}
          >
            Return {selected.length} to stock
          </button>
        </div>
      </div>
    </section>
  );
}
export function Lineage({ sheet }) {
  if (!sheet.lineage?.length) return null;
  return (
    <details className="pactHistory">
      <summary>
        Reused material · {sheet.lineage.length} previous builds
      </summary>
      {sheet.lineage.map((r) => (
        <small key={r.id}>
          {shops.find((s) => s.id === r.shop)?.name} {r.id} · {r.w} × {r.h} mm →{" "}
          {r.parts} parts · {new Date(r.created).toLocaleDateString()}
        </small>
      ))}
    </details>
  );
}
