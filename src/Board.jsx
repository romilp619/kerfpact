import React, { useState, useRef, useEffect } from "react";
import {
  Minus,
  Plus,
  Scan,
  Maximize,
  Minimize,
  ChevronLeft,
  ChevronRight,
  Layers,
  Store,
  Check,
  TriangleAlert,
  Scaling,
} from "lucide-react";
import { veneer } from "./grain";
import { shops, format } from "./data";
export function Drawing({ page, focus, select, identity = "current" }) {
  const { sheet: s, cuts } = page;
  const scale = Math.min(680 / s.w, 376 / s.h);
  const w = s.w * scale,
    h = s.h * scale;
  const m = s.material;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      aria-label={s.id + " cutting diagram"}
      viewBox={[-60, -41, w + 99, h + 67].join(" ")}
      className="drawing"
      fontFamily="Inter Variable,Arial,sans-serif"
    >
      <defs>
        <pattern
          id={"unused" + identity}
          width="7"
          height="7"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(40)"
        >
          <rect width="7" height="7" fill="#eeeae3" />
          <path d="M0 0V7" stroke="#b9b2a7" strokeWidth="1.25" />
        </pattern>
        <clipPath id={"parts" + identity}>
          {cuts.map((c) => (
            <rect
              key={c.label}
              x={c.x * scale}
              y={c.y * scale}
              width={c.w * scale}
              height={c.h * scale}
            />
          ))}
        </clipPath>
      </defs>
      <g stroke="#777973" strokeWidth="0.9">
        <path
          d={`M0 -12v-15 M0 -19H${w} M${w} -12v-15 M-12 0h-15 M-19 0V${h} M-12 ${h}h-15`}
        />
      </g>
      {[
        { x: w / 2, y: -19, value: s.w, r: 0 },
        { x: -19, y: h / 2, value: s.h, r: -90 },
      ].map((d) => (
        <g key={d.r} transform={`translate(${d.x},${d.y}) rotate(${d.r})`}>
          <rect x="-46" y="-10" width="92" height="20" fill="#fafaf8" />
          <text
            y="4.6"
            fontSize="16"
            fontWeight="550"
            textAnchor="middle"
            fill="#555750"
          >
            {d.value} mm
          </text>
        </g>
      ))}
      <rect
        width={w}
        height={h}
        fill={"url(#unused" + identity + ")"}
        stroke="#777269"
        strokeWidth="1.2"
      />
      <g clipPath={"url(#parts" + identity + ")"}>
        <image
          href={veneer()}
          width={w}
          height={h}
          preserveAspectRatio="none"
        />
        {m !== "Birch plywood" && (
          <rect
            width={w}
            height={h}
            fill={
              m === "MDF" ? "#be946a" : m === "Acrylic" ? "#b2d8e4" : "#743513"
            }
            opacity={m === "MDF" ? 0.89 : m === "Acrylic" ? 0.94 : 0.42}
          />
        )}
      </g>
      {cuts.map((c, index) => {
        const W = c.w * scale,
          H = c.h * scale,
          active = focus?.label === c.label;
        const font = Math.min(1, W / 94, H / 46);
        return (
          <g
            key={c.label}
            transform={`translate(${c.x * scale},${c.y * scale})`}
            style={{ cursor: "pointer" }}
            onClick={() => select?.(active ? null : c)}
            role="button"
            tabIndex="0"
            aria-label={c.label + " " + c.w + " by " + c.h}
            onKeyDown={(e) => e.key === "Enter" && select?.(active ? null : c)}
          >
            <title>
              {c.label} · {c.w} × {c.h} mm · x {c.x}, y {c.y} mm
              {c.turn ? " · rotated" : ""}
            </title>
            <rect
              width={W}
              height={H}
              fill={active ? "#ff742d" : index % 3 === 0 ? "#fff" : "#ac5e18"}
              fillOpacity={active ? 0.35 : index % 3 === 0 ? 0.09 : 0.025}
              stroke={active ? "#dc4c10" : "#795539"}
              strokeWidth={active ? 2.5 : 1.25}
            />
            {font > 0.24 && (
              <g
                textAnchor="middle"
                fill="#372616"
                transform={`translate(${W / 2},${H / 2}) scale(${font})`}
                pointerEvents="none"
              >
                <text fontSize="21" fontWeight="700" y="-2">
                  {c.label}
                </text>
                <text fontSize="16" fontWeight="500" y="20">
                  {c.w} × {c.h}
                </text>
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}
export default function Board({
  plan,
  p,
  stale,
  index,
  setIndex,
  openSource,
  expanded,
  setExpanded,
  busy,
}) {
  const page = plan.pages[index] || plan.pages[0],
    s = page?.sheet;
  const [zoom, z] = useState(1),
    [focus, select] = useState(null),
    [offset, pan] = useState([0, 0]);
  const drag = useRef(null);
  const reset = () => {
    z(1);
    pan([0, 0]);
    select(null);
  };
  useEffect(reset, [page, expanded]);
  useEffect(() => {
    const close = (e) => {
      if (e.key === "Escape") setExpanded(false);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);
  const failed = !!plan.missing.length;
  return (
    <section className={"card board " + (expanded ? "expanded" : "")}>
      <header className="cardhead">
        <h2>
          <Scan />
          Cutting layout
        </h2>
        <span className={"badge " + (failed || stale ? "warning" : "")}>
          {failed ? <TriangleAlert /> : !stale && <Check />}
          {busy
            ? "Optimizing…"
            : stale
              ? "Out of date"
              : failed
                ? "Partial fit"
                : "Optimized"}
        </span>
        <div className="grow" />
        {s && (
          <div className="stepper">
            <button
              className="icon"
              aria-label="Previous sheet"
              disabled={!index}
              onClick={() => setIndex(index - 1)}
            >
              <ChevronLeft />
            </button>
            Sheet {index + 1} of {plan.pages.length}
            <button
              className="icon"
              aria-label="Next sheet"
              disabled={index + 1 >= plan.pages.length}
              onClick={() => setIndex(index + 1)}
            >
              <ChevronRight />
            </button>
          </div>
        )}
        <button
          className="icon expand"
          aria-label={expanded ? "Close full screen" : "Full screen"}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? <Minimize /> : <Maximize />}
        </button>
      </header>
      {page ? (
        <>
          <div className="canvas">
            <div
              className="viewport"
              style={{ cursor: zoom > 1 ? "grab" : "auto" }}
              onPointerDown={(e) => {
                if (zoom > 1) {
                  drag.current = [e.clientX - offset[0], e.clientY - offset[1]];
                  e.currentTarget.setPointerCapture(e.pointerId);
                }
              }}
              onPointerMove={(e) => {
                if (drag.current)
                  pan([
                    e.clientX - drag.current[0],
                    e.clientY - drag.current[1],
                  ]);
              }}
              onPointerUp={() => (drag.current = null)}
              onPointerCancel={() => (drag.current = null)}
            >
              <div
                className="transform"
                style={{
                  transform:
                    "translate(" +
                    offset[0] +
                    "px," +
                    offset[1] +
                    "px) scale(" +
                    zoom +
                    ")",
                }}
              >
                <Drawing page={page} focus={focus} select={select} />
              </div>
            </div>
            <div className="canvasbar">
              {focus ? (
                <button className="selection" onClick={() => select(null)}>
                  {focus.label} · X {focus.x} · Y {focus.y} mm{" "}
                  {focus.turn ? "· 90°" : ""} ×
                </button>
              ) : (
                <div className="legend">
                  <i className="grain" />
                  Part
                  <i className="hatch" />
                  Unused
                </div>
              )}
              <div className="zoom">
                <button
                  className="icon"
                  aria-label="Zoom out"
                  disabled={zoom <= 0.5}
                  onClick={() => {
                    z(zoom - 0.25);
                    if (zoom <= 1.25) pan([0, 0]);
                  }}
                >
                  <Minus />
                </button>
                <button onClick={reset} title="Reset view">
                  {Math.round(zoom * 100)}%
                </button>
                <button
                  className="icon"
                  aria-label="Zoom in"
                  disabled={zoom >= 3}
                  onClick={() => z(zoom + 0.25)}
                >
                  <Plus />
                </button>
                <button
                  className="icon"
                  aria-label="Fit to view"
                  onClick={reset}
                >
                  <Scaling />
                </button>
              </div>
            </div>
          </div>
          <div className="source">
            <div className={"wood swatch " + s.material.split(" ")[0]} />
            <div>
              <b>
                {s.material} · {p.thickness} mm
              </b>
              <small>
                {s.w} × {s.h} mm <span>·</span> {s.id}
              </small>
            </div>
            <div className="grow" />
            <button className="plain supplier" onClick={() => openSource(s)}>
              <Store />
              {s.name || shops.find((x) => x.id === s.shop)?.name}{" "}
              <ChevronRight />
            </button>
          </div>
        </>
      ) : (
        <div className="empty canvas">
          <Layers />
          <h2>No matching sheet</h2>
          <p>Check your dimensions, budget or material availability.</p>
        </div>
      )}
    </section>
  );
}
