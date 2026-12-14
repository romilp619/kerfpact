import React, { useEffect, useRef, useState } from "react";
import { ChevronDown, Check } from "lucide-react";

// Keep the hue independent of RGB so dragging through grey or black is reversible.
function fromHex(hex, lastHue = 0) {
  const [r, g, b] = hex
    .slice(1)
    .match(/../g)
    .map((c) => parseInt(c, 16) / 255);
  const v = Math.max(r, g, b),
    d = v - Math.min(r, g, b);
  const h = !d
    ? lastHue
    : 60 *
      ((6 +
        (v === r ? (g - b) / d : v === g ? (b - r) / d + 2 : (r - g) / d + 4)) %
        6);
  return { h, s: v ? d / v : 0, v };
}
function toHex({ h, s, v }) {
  return (
    "#" +
    [5, 3, 1]
      .map((n) => {
        const k = (n + h / 60) % 6;
        const value = v * (1 - s * Math.max(0, Math.min(k, 4 - k, 1)));
        return Math.round(255 * value)
          .toString(16)
          .padStart(2, "0");
      })
      .join("")
      .toUpperCase()
  );
}
const clamp = (n) => Math.min(1, Math.max(0, n));

export default function ColourPicker({
  colour,
  custom,
  target,
  onPreview,
  onCommit,
}) {
  const [open, expand] = useState(false);
  const [hsv, setHsv] = useState(() => fromHex(colour));
  const [text, write] = useState(colour.toUpperCase());
  const active = useRef(null),
    box = useRef(),
    trigger = useRef();
  const hex = toHex(hsv);
  useEffect(() => {
    setHsv((prev) =>
      toHex(prev) === colour.toUpperCase() ? prev : fromHex(colour, prev.h),
    );
    write(colour.toUpperCase());
  }, [colour, target]);
  useEffect(() => {
    if (open && !matchMedia("(max-width: 1000px)").matches)
      box.current.scrollIntoView({ block: "nearest" });
  }, [open]);
  function close() {
    if (active.current !== null) {
      active.current = null;
      onPreview(null);
      setHsv(fromHex(colour, hsv.h));
    }
    expand(false);
    write(colour.toUpperCase());
    trigger.current.focus({ preventScroll: true });
  }
  function show(next, commit) {
    const code = toHex(next);
    setHsv(next);
    write(code);
    if (commit) onCommit(code);
    else onPreview(code);
  }
  function readPoint(e, hue) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = clamp((e.clientX - rect.left) / rect.width);
    return hue
      ? { ...hsv, h: x * 360 }
      : { ...hsv, s: x, v: 1 - clamp((e.clientY - rect.top) / rect.height) };
  }
  function controls(hue) {
    return {
      onPointerDown(e) {
        if (e.button !== 0 || active.current != null) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        active.current = e.pointerId;
        show(readPoint(e, hue), false);
      },
      onPointerMove(e) {
        if (active.current === e.pointerId) show(readPoint(e, hue), false);
      },
      onPointerUp(e) {
        if (active.current !== e.pointerId) return;
        active.current = null;
        show(readPoint(e, hue), true);
      },
      onLostPointerCapture(e) {
        if (active.current !== e.pointerId) return;
        active.current = null;
        setHsv(fromHex(colour));
        write(colour.toUpperCase());
        onPreview(null);
      },
      onKeyDown(e) {
        if (
          !["ArrowUp", "ArrowDown", "ArrowRight", "ArrowLeft"].includes(e.key)
        )
          return;
        e.preventDefault();
        const step =
          (e.shiftKey ? 10 : 1) *
          (["ArrowLeft", "ArrowDown"].includes(e.key) ? -1 : 1);
        const part = hue
          ? "h"
          : ["ArrowLeft", "ArrowRight"].includes(e.key)
            ? "s"
            : "v";
        const value = hue
          ? Math.max(0, Math.min(360, hsv.h + step))
          : clamp(hsv[part] + step / 100);
        show({ ...hsv, [part]: value }, true);
      },
    };
  }
  const valid = /^#?[0-9a-f]{6}$/i.test(text);
  return (
    <div
      className="customPaint"
      ref={box}
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          e.stopPropagation();
          close();
        }
      }}
    >
      <button
        ref={trigger}
        type="button"
        className="paintToggle"
        aria-label="Custom colour"
        aria-expanded={open}
        onClick={() => (open ? close() : expand(true))}
      >
        <span
          className="paintWheel"
          style={custom || open ? { background: hex } : undefined}
        />
        Custom colour
        <ChevronDown />
      </button>
      {open && (
        <div className="paintTools" role="group" aria-label="Colour picker">
          <div className="paintHeading">
            <span>{target}</span>
            <button type="button" onClick={close}>
              <Check />
              Done
            </button>
          </div>
          <div
            className="paintField"
            style={{ backgroundColor: "hsl(" + hsv.h + " 100% 50%)" }}
            tabIndex={0}
            role="slider"
            aria-label="Saturation and brightness"
            aria-valuenow={Math.round(hsv.s * 100)}
            aria-valuetext={
              Math.round(hsv.s * 100) +
              "% saturation, " +
              Math.round(hsv.v * 100) +
              "% brightness"
            }
            title="Left and right adjust saturation. Up and down adjust brightness."
            {...controls(false)}
          >
            <i
              style={{
                left: hsv.s * 100 + "%",
                top: (1 - hsv.v) * 100 + "%",
                background: hex,
              }}
            />
          </div>
          <div
            className="paintHue"
            tabIndex={0}
            role="slider"
            aria-label="Hue"
            aria-valuemax="360"
            aria-valuenow={Math.round(hsv.h)}
            {...controls(true)}
          >
            <i
              style={{
                left: hsv.h / 3.6 + "%",
                background: "hsl(" + hsv.h + " 100% 50%)",
              }}
            />
          </div>
          <label className="paintHex">
            <span style={{ background: hex }} />
            Hex
            <input
              aria-label="Hex colour"
              type="text"
              spellCheck={false}
              autoComplete="off"
              placeholder="#RRGGBB"
              aria-invalid={!valid}
              value={text}
              onChange={(e) => {
                const raw = e.target.value.trim().toUpperCase();
                write(raw);
                if (/^#?[0-9A-F]{6}$/.test(raw))
                  show(fromHex("#" + raw.replace("#", ""), hsv.h), true);
              }}
              onFocus={(e) => e.target.select()}
              onKeyDown={(e) => {
                if (e.key === "Enter" && valid) e.currentTarget.blur();
              }}
              onBlur={() => write(hex)}
            />
          </label>
          {!valid && (
            <small role="status">
              Enter six hex digits, for example #2767DA.
            </small>
          )}
        </div>
      )}
    </div>
  );
}
