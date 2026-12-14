import React, { useRef, useEffect, useState } from "react";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { finishColor } from "./furniture.js";
import { Background, useBackdrop, applyGrid } from "./Backdrop";
import { veneerCanvas } from "./grain.js";
import {
  Box,
  Layers3,
  Maximize,
  Minimize,
  Minus,
  Plus,
  RotateCcw,
  Move3d,
} from "lucide-react";

// Neutral diffuse lighting. A front or top face in direct light receives
// pi units of irradiance, so Lambert shading reproduces its sRGB swatch.
export function studioLights(scene) {
  const ambient = 1.9,
    direction = new T.Vector3(-0.72, 1, 1);
  const key = new T.DirectionalLight(
    0xffffff,
    (Math.PI - ambient) * direction.length(),
  );
  key.position.copy(direction);
  const fill = new T.DirectionalLight(0xffffff, 0.64);
  fill.position.set(1, 0, -1);
  scene.add(new T.AmbientLight(0xffffff, ambient), key, fill);
  return key;
}
export function panelMaterial(panel, face, material, others, exploded) {
  const natural = !panel.finish || panel.finish === "Natural";
  const grain = natural && material !== "Acrylic";
  return new T.MeshLambertMaterial({
    color: grain ? 0xffffff : finishColor(panel.finish, material),
    map: texture(panel, face, grain, material, others, exploded),
  });
}
// Only unfinished wood shows veneer and exposed plies. Paint receives neutral contact shadows.
function texture(panel, face, grain, material, others, exploded) {
  const normal = Math.floor(face / 2),
    side = face % 2 ? -1 : 1;
  const [a, b] = [
    [2, 1],
    [0, 2],
    [0, 1],
  ][normal];
  const width = panel.dim[a],
    height = panel.dim[b];
  const isEdge = normal !== panel.axis;
  if (!grain && (isEdge || exploded)) return null;
  const c = document.createElement("canvas");
  c.width = Math.max(24, Math.min(850, Math.round(width * 1.65)));
  c.height = Math.max(24, Math.min(850, Math.round(height * 1.65)));
  const g = c.getContext("2d");
  g.scale(c.width / width, c.height / height);
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, width, height);
  if (grain) {
    g.save();
    if (height > width) {
      g.translate(width, 0);
      g.rotate(Math.PI / 2);
    }
    g.drawImage(
      veneerCanvas(material),
      0,
      (panel.i * 113) % 220,
      1300,
      615,
      0,
      0,
      Math.max(width, height),
      Math.min(width, height),
    );
    if (isEdge && material !== "MDF") {
      const thickness = panel.dim[panel.axis];
      for (let k = 0; k < thickness; k += 2.3) {
        g.fillStyle = "rgba(94,47,15,.46)";
        g.fillRect(0, k, Math.max(width, height), 0.7);
        g.fillStyle = "rgba(252,212,141,.48)";
        g.fillRect(0, k + 0.7, Math.max(width, height), 1);
      }
    }
    g.restore();
  }
  if (!exploded && !isEdge) {
    const plane = panel.pos[normal] + (side * panel.dim[normal]) / 2;
    let hasJoint = false;
    for (const q of others) {
      if (
        q === panel ||
        Math.abs(q.pos[normal] - (side * q.dim[normal]) / 2 - plane) > 1
      )
        continue;
      const cx =
        width / 2 +
        (q.pos[a] - panel.pos[a]) *
          (normal === 0 ? -side : normal === 2 ? side : 1);
      const cy =
        height / 2 + (q.pos[b] - panel.pos[b]) * (normal === 1 ? side : -1);
      g.save();
      hasJoint = true;
      g.shadowColor = "rgba(0,0,0,.56)";
      g.shadowBlur = 24;
      g.fillStyle = "rgba(0,0,0,.46)";
      g.fillRect(cx - q.dim[a] / 2, cy - q.dim[b] / 2, q.dim[a], q.dim[b]);
      g.restore();
    }
    if (!hasJoint && !grain) return null;
  }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
export function softShadow() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d");
  g.filter = "blur(16px)";
  g.fillStyle = "#413128";
  g.fillRect(43, 43, 170, 170);
  return new T.CanvasTexture(c);
}
function display(el, model, material, explode, highlight) {
  const renderer = new T.WebGLRenderer({
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 6000),
    [w, h, d] = model.size;
  const max = Math.max(w, h, d);
  const canvas = renderer.domElement;
  el.appendChild(canvas);
  canvas.setAttribute("aria-label", "Interactive 3D " + model.name);
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.minZoom = 0.55;
  controls.maxZoom = 2.8;
  controls.minPolarAngle = 0.12;
  controls.maxPolarAngle = Math.PI * 0.65;
  const draw = () => renderer.render(scene, camera);
  function reset() {
    camera.position
      .set(0.72, 0.51, 1.35)
      .normalize()
      .multiplyScalar(max * 3);
    camera.zoom = 1;
    camera.updateProjectionMatrix();
    controls.target.set(0, 0, 0);
    controls.update();
    draw();
  }
  const groundY = -h / 2 - (explode ? max * 0.18 : 0);
  const key = studioLights(scene);
  key.position.multiplyScalar(max);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, {
    left: -max * 1.5,
    right: max * 1.5,
    top: max * 1.5,
    bottom: -max * 1.5,
    near: 1,
    far: max * 6,
  });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = 0.6;
  key.shadow.bias = -0.00015;
  key.shadow.radius = 4;

  const plane = new T.Mesh(
    new T.PlaneGeometry(max * 10, max * 10),
    new T.ShadowMaterial({ opacity: 0.115, color: 0x594736 }),
  );
  plane.rotation.x = -Math.PI / 2;
  plane.position.y = groundY - 1;
  plane.receiveShadow = true;
  scene.add(plane);
  const shadow = new T.Mesh(
    new T.PlaneGeometry(w * 1.56, d * 1.7),
    new T.MeshBasicMaterial({
      map: softShadow(),
      transparent: true,
      opacity: explode ? 0.1 : 0.26,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = groundY - 0.5;
  scene.add(shadow);
  const grid = new T.GridHelper(max * 14, 100, 0xbbbab1, 0xb3b8b1);
  grid.position.y = groundY - 2;
  grid.material.opacity = 0.21;
  grid.material.transparent = true;
  grid.material.depthWrite = false;
  scene.add(grid);

  for (const panel of model.panels) {
    const geometry = new RoundedBoxGeometry(...panel.dim, 2, 0.95);
    const mats = Array.from({ length: 6 }, (_, face) => {
      const mat = panelMaterial(panel, face, material, model.panels, explode);
      if (highlight === panel.i) mat.color.set(0xff9b50);
      return mat;
    });
    const mesh = new T.Mesh(geometry, mats);
    mesh.position.set(
      ...panel.pos.map((v, i) =>
        explode
          ? v + Math.sign(v) * (i === panel.axis ? max * 0.16 : max * 0.055)
          : v,
      ),
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
  }

  const resize = () => {
    const width = el.clientWidth,
      height = el.clientHeight;
    if (!width || !height) return;
    const aspect = width / height;
    const span =
      Math.max(
        ((w * 0.94 + d * 0.48) * 1.3) / aspect,
        (h * 0.97 + w * 0.18 + d * 0.31) * 1.25,
        max * 0.7,
      ) * (explode ? 1.34 : 1);
    camera.left = (-span * aspect) / 2;
    camera.right = -camera.left;
    camera.top = span / 2;
    camera.bottom = -span / 2;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
    draw();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(el);
  reset();
  resize();
  controls.addEventListener("change", draw);
  return {
    reset,
    background(prefs, dark) {
      applyGrid(grid, prefs, dark);
      draw();
    },
    zoom(f) {
      camera.zoom = T.MathUtils.clamp(camera.zoom * f, 0.55, 2.8);
      camera.updateProjectionMatrix();
      draw();
    },
    dispose() {
      ro.disconnect();
      controls.dispose();
      scene.traverse((o) => {
        o.geometry?.dispose();
        if (o.material)
          for (const m of [o.material].flat()) {
            m.map?.dispose();
            m.dispose();
          }
      });
      key.shadow.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
// Orthographic CPU fallback for browsers without WebGL2.
export function Projection({
  model,
  explode = false,
  angle = 0.51,
  livePaint,
  paintKey,
  material,
  highlight,
}) {
  const [w, h, d] = model.size,
    unit = Math.max(w, h, d),
    s = Math.sin(angle),
    c = Math.cos(angle);
  const faces = [];
  for (const panel of model.panels) {
    const ps = panel.pos.map(
      (v, i) =>
        v +
        (explode ? Math.sign(v) * unit * (panel.axis === i ? 0.16 : 0.05) : 0),
    );
    const orient = [s, 0.4, c];
    for (let i = 0; i < 3; i++) {
      const a = (i + 1) % 3,
        b = (i + 2) % 3;
      const points = [
        [1, 1],
        [1, -1],
        [-1, -1],
        [-1, 1],
      ].map(([u, v]) => {
        let xyz = [...ps];
        xyz[i] += (Math.sign(orient[i]) * panel.dim[i]) / 2;
        xyz[a] += (u * panel.dim[a]) / 2;
        xyz[b] += (v * panel.dim[b]) / 2;
        const [x, y, z] = xyz;
        return [x * c - z * s, (x * s + z * c) * 0.35 - y * 0.94];
      });
      faces.push({
        depth: ps[0] * s + ps[2] * c + ps[1] * 0.4,
        points,
        color:
          panel.i === highlight
            ? "#ff8a40"
            : new T.Color(
                livePaint && (!paintKey || paintKey === panel.key)
                  ? livePaint
                  : finishColor(panel.finish, material),
              )
                .multiplyScalar([0.75, 1, 1][i])
                .getStyle(),
      });
    }
  }
  const f = explode ? 1.9 : 1.45;
  return (
    <svg
      aria-label={model.name}
      viewBox={[(-unit * f) / 2, (-unit * f) / 2, unit * f, unit * f].join(" ")}
    >
      {faces
        .sort((a, b) => a.depth - b.depth)
        .map((p, i) => (
          <polygon
            key={i}
            points={p.points.map((x) => x.join(",")).join(" ")}
            stroke="rgba(25,25,25,.35)"
            strokeWidth={unit * 0.003}
            fill={p.color}
          />
        ))}
    </svg>
  );
}
export function Model({ model, material, highlight }) {
  const backdrop = useBackdrop();
  const host = useRef(),
    api = useRef(),
    [explode, set] = useState(false),
    [full, expand] = useState(false),
    [fallback, soft] = useState(false),
    [angle, rotate] = useState(0.51),
    [zoom, z] = useState(1);
  useEffect(() => {
    if (fallback) return;
    try {
      api.current = display(host.current, model, material, explode, highlight);
      return () => api.current.dispose();
    } catch {
      soft(true);
    }
  }, [model, material, explode, highlight, fallback]);
  useEffect(() => {
    if (!fallback) api.current?.background(backdrop.prefs, backdrop.dark);
  }, [backdrop.prefs, model, material, explode, highlight, fallback]);
  useEffect(() => {
    const key = (e) => {
      if (e.key === "Escape") expand(false);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const magnify = (f) =>
    fallback ? z((v) => T.MathUtils.clamp(v * f, 0.5, 3)) : api.current.zoom(f);
  return (
    <div
      className={"modelview " + (full ? "bigmodel" : "")}
      style={backdrop.style}
      data-dark={backdrop.dark}
    >
      <div className="render" ref={host}>
        {fallback && (
          <div
            className="fallback"
            style={{ transform: "scale(" + zoom + ")" }}
            onPointerDown={(e) =>
              e.currentTarget.setPointerCapture(e.pointerId)
            }
            onPointerMove={(e) => {
              if (e.buttons) rotate((a) => a + e.movementX * 0.01);
            }}
          >
            <Projection {...{ model, material, explode, angle, highlight }} />
          </div>
        )}
      </div>
      <div className="modeltop">
        <div className="viewpill">
          <Box />
          3D view
        </div>
        <div className="modelActions">
          <Background view={backdrop} fallback={fallback} />
          <button
            className={"outline explode " + (explode ? "on" : "")}
            aria-pressed={explode}
            onClick={() => set(!explode)}
          >
            <Layers3 />
            {explode ? "Assemble" : "Explode"}
          </button>
        </div>
      </div>
      <div className="modelbottom">
        <span>
          <Move3d /> Drag to rotate
        </span>
        <div className="zoom">
          <button
            className="icon"
            aria-label="Zoom out model"
            onClick={() => magnify(0.8)}
          >
            <Minus />
          </button>
          <button
            className="icon"
            aria-label="Zoom in model"
            onClick={() => magnify(1.25)}
          >
            <Plus />
          </button>
          <button
            className="icon"
            aria-label="Reset camera"
            onClick={() => {
              api.current?.reset();
              rotate(0.51);
              z(1);
            }}
          >
            <RotateCcw />
          </button>
          <button
            className="icon"
            aria-label="Toggle full screen"
            onClick={() => expand(!full)}
          >
            {full ? <Minimize /> : <Maximize />}
          </button>
        </div>
      </div>
    </div>
  );
}
