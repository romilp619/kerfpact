import React, { useState } from "react";
export default function Calibrate({ image, reference, apply }) {
  const [points, mark] = useState([]),
    [dims, d] = useState([1, 1]);
  const dist = (a, b) =>
    Math.hypot(points[a][0] - points[b][0], points[a][1] - points[b][1]);
  const [w, h] = dims;
  const ratio = points.length >= 2 ? reference / dist(0, 1) : 0;
  const guess =
    points.length === 5 && Number.isFinite(ratio) && ratio > 0
      ? { w: Math.round(dist(2, 3) * ratio), h: Math.round(dist(3, 4) * ratio) }
      : null;
  function handle(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    const point = [
      (w * (e.clientX - rect.x)) / rect.width,
      (h * (e.clientY - rect.y)) / rect.height,
    ];
    if (
      points.length &&
      Math.hypot(point[0] - points.at(-1)[0], point[1] - points.at(-1)[1]) < 3
    )
      return;
    mark([...points, point]);
  }
  return (
    <details className="measure">
      <summary>Measure on photo · on device</summary>
      <p>
        For a straight overhead photo with a reference on the same surface.
        Select the reference ends, then three consecutive corners of one sheet.
      </p>
      <b>
        {
          [
            "1 · First end of reference",
            "2 · Other end of reference",
            "3 · First sheet corner",
            "4 · Next corner along width",
            "5 · Next corner along height",
            "Review the measurements",
          ][points.length]
        }
      </b>
      <div
        className="photoGuide"
        onClick={(e) => {
          if (points.length < 5) handle(e);
        }}
      >
        <img
          src={image}
          onLoad={(e) =>
            d([e.currentTarget.naturalWidth, e.currentTarget.naturalHeight])
          }
          alt="Select scale and sheet corners"
          draggable="false"
        />
        <svg viewBox={"0 0 " + w + " " + h}>
          {[points.slice(0, 2), points.slice(2)].map((ps, i) => (
            <polyline
              key={i}
              points={ps.map((a) => a.join(",")).join(" ")}
              fill="none"
              stroke={i ? "#ff6526" : "#187a58"}
              strokeWidth={w / 160}
            />
          ))}
          {points.map(([x, y], i) => (
            <circle
              key={i}
              cx={x}
              cy={y}
              r={w / 95}
              fill={i < 2 ? "#187a58" : "#ff6526"}
              stroke="white"
              strokeWidth={w / 300}
            />
          ))}
        </svg>
      </div>
      <div className="line">
        <button
          className="outline"
          disabled={!points.length}
          onClick={() => mark(points.slice(0, -1))}
        >
          Undo
        </button>
        <button className="outline" onClick={() => mark([])}>
          Reset
        </button>
        {guess && (
          <button className="primary" onClick={() => apply(guess)}>
            Use {guess.w} × {guess.h} mm
          </button>
        )}
      </div>
    </details>
  );
}
