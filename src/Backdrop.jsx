import React, { useEffect, useRef, useState } from "react";
import { Check, RotateCcw, X } from "lucide-react";
const themes = {
  Studio: "#f4f5f0",
  White: "#ffffff",
  Linen: "#efe2cd",
  Mist: "#d8e8f5",
  Sage: "#ceded1",
  Blush: "#f1d8d6",
  Slate: "#45556b",
  Midnight: "#1e252f",
};
const defaults = { theme: "Studio", custom: "#8b99bd", grid: true };
const storageKey = "kerfpact-3d-background";
function load() {
  try {
    const value = JSON.parse(
      localStorage.getItem(storageKey) ??
        localStorage.getItem("offcut-3d-background"),
    );
    if (
      value &&
      (Object.hasOwn(themes, value.theme) || value.theme === "Custom") &&
      /^#[0-9a-f]{6}$/i.test(value.custom) &&
      typeof value.grid === "boolean"
    )
      return value;
  } catch {}
  return defaults;
}
export function useBackdrop() {
  const [prefs, save] = useState(load);
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(prefs));
    } catch {}
  }, [prefs]);
  const colour = themes[prefs.theme] || prefs.custom;
  const [r, g, b] = colour
    .slice(1)
    .match(/../g)
    .map((c) => parseInt(c, 16));
  const dark = r * 0.213 + g * 0.715 + b * 0.072 < 145;
  return {
    prefs,
    save,
    colour,
    dark,
    style: { background: prefs.theme === "Studio" ? undefined : colour },
  };
}
export function applyGrid(grid, prefs, dark) {
  grid.visible = prefs.grid;
  grid.material.color.set(
    dark ? 0xffffff : prefs.theme === "Studio" ? 0xffffff : 0x797979,
  );
  grid.material.opacity = dark ? 0.18 : prefs.theme === "Studio" ? 0.27 : 0.16;
}
export function Background({ view, fallback }) {
  const { prefs, save, colour, dark } = view;
  const [open, setOpen] = useState(false),
    root = useRef(),
    trigger = useRef();
  const [hex, write] = useState(colour.toUpperCase());
  useEffect(() => write(colour.toUpperCase()), [colour]);
  useEffect(() => {
    if (!open) return;
    const outside = (e) => {
      if (!root.current.contains(e.target)) setOpen(false);
    };
    const escape = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
        trigger.current.focus();
      }
    };
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("keydown", escape, true);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("keydown", escape, true);
    };
  }, [open]);
  function custom(value) {
    save({ ...prefs, theme: "Custom", custom: value.toLowerCase() });
  }
  return (
    <div ref={root} className="backdropMenu">
      <button
        type="button"
        ref={trigger}
        className="backdropButton"
        aria-label="Background"
        title="Background"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <span style={{ background: colour }} />
        <b>Background</b>
      </button>
      {open && (
        <section
          className="backdropPanel"
          role="group"
          aria-label="Background settings"
        >
          <div className="backdropRow">
            <strong>Background</strong>
            <button title="Close background" onClick={() => setOpen(false)}>
              <X />
            </button>
          </div>
          <div className="backdropChips">
            {Object.entries(themes).map(([name, c]) => (
              <button
                key={name}
                title={name}
                aria-label={name + " background"}
                aria-pressed={prefs.theme === name}
                onClick={() => {
                  save({ ...prefs, theme: name });
                  if (root.current.closest(".modelview").clientWidth <= 530)
                    setOpen(false);
                }}
              >
                <span
                  style={{ background: c, color: dark ? "white" : "#25352e" }}
                >
                  {prefs.theme === name && <Check />}
                </span>
                {name}
              </button>
            ))}
          </div>
          <div className="backdropCustom">
            <label title="Custom background">
              <input
                type="color"
                aria-label="Custom background"
                value={colour}
                onInput={(e) => custom(e.target.value)}
              />
            </label>
            <input
              aria-label="Background hex"
              type="text"
              spellCheck={false}
              value={hex}
              onChange={(e) => {
                const v = e.target.value.trim().toUpperCase();
                write(v);
                if (/^#?[0-9A-F]{6}$/.test(v)) custom("#" + v.replace("#", ""));
              }}
              onFocus={(e) => e.target.select()}
              onBlur={() => write(colour.toUpperCase())}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.target.blur();
              }}
            />
          </div>
          <div className="backdropRow">
            {!fallback && (
              <button
                role="switch"
                aria-label="Show grid"
                aria-checked={prefs.grid}
                onClick={() => save({ ...prefs, grid: !prefs.grid })}
              >
                <span />
                Grid
              </button>
            )}
            <button title="Reset background" onClick={() => save(defaults)}>
              <RotateCcw />
              Reset
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
