import React, { useRef, useEffect, useState, useMemo } from "react";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { Projection, panelMaterial, studioLights, softShadow } from "./Model";
import { Background, useBackdrop, applyGrid } from "./Backdrop";
import { objectMesh } from "./Props";

import {
  Layers3,
  Minus,
  Plus,
  Ruler,
  RotateCcw,
  Scan,
  Expand,
  Shrink,
  Trash2,
} from "lucide-react";
function dispose(o) {
  o.traverse((n) => {
    n.geometry?.dispose();
    if (n.material)
      for (const mat of [n.material].flat()) {
        mat.map?.dispose();
        mat.dispose();
      }
  });
}
function sceneAt(el, ref, guides) {
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-1, 1, 1, -1, 1, 30000);
  const renderer = new T.WebGLRenderer({
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const canvas = renderer.domElement;
  el.append(canvas);
  canvas.setAttribute(
    "aria-label",
    "Editable furniture. Drag a shelf or divider to move it.",
  );
  const orbit = new OrbitControls(cam, canvas);
  orbit.enablePan = false;
  orbit.minZoom = 0.5;
  orbit.maxZoom = 4;
  orbit.maxPolarAngle = Math.PI * 0.68;
  const sun = studioLights(scene);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.normalBias = 0.65;
  sun.shadow.bias = -0.00015;

  const grid = new T.GridHelper(10000, 200, 0xa0a297, 0xc1c5b9);
  grid.material.transparent = true;
  grid.material.opacity = 0.27;
  const floor = new T.Mesh(
    new T.PlaneGeometry(18000, 18000),
    new T.ShadowMaterial({ opacity: 0.12, color: 0x594736 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  const shadow = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({
      map: softShadow(),
      transparent: true,
      depthWrite: false,
      opacity: 0.24,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  const glow = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({
      color: 0xfa6c20,
      transparent: true,
      opacity: 0.21,
      side: T.DoubleSide,
      depthTest: false,
      depthWrite: false,
    }),
  );
  glow.visible = false;
  glow.renderOrder = 4;
  scene.add(glow);
  const group = new T.Group(),
    propsGroup = new T.Group();
  scene.add(propsGroup);
  let offset = 0,
    objectDrag = null;
  scene.add(
    group,

    grid,
    floor,
    shadow,
  );
  const ray = new T.Raycaster();
  // A separate outline leaves every selected face at its actual finish.
  const outline = new T.LineSegments(
    new T.EdgesGeometry(new T.BoxGeometry(1, 1, 1)),
    new T.LineBasicMaterial({ color: 0xec662a }),
  );
  outline.visible = false;
  scene.add(outline);
  let dead = false,
    drag = null,
    pressed = null,
    mode = "3D",
    last = null,
    target = null;
  function project(x, y, z) {
    const p = new T.Vector3(x, y, z).project(cam);
    return [
      ((p.x + 1) * el.clientWidth) / 2,
      ((1 - p.y) * el.clientHeight) / 2,
    ];
  }
  let slideFrame = 0,
    drawerKey = null,
    extension = 0;
  function slideTo(drawer) {
    cancelAnimationFrame(slideFrame);
    if (drawer && drawerKey !== drawer.group) {
      drawerKey = drawer.group;
      extension = 0;
    }
    const start = performance.now(),
      from = extension,
      to = drawer?.travel || 0;
    const instant = matchMedia("(prefers-reduced-motion: reduce)").matches;
    function frame(now) {
      const t = instant ? 1 : T.MathUtils.clamp((now - start) / 320, 0, 1);
      extension = from + (to - from) * t * t * (3 - 2 * t);
      if (t < 1) slideFrame = requestAnimationFrame(frame);
      else if (!drawer) drawerKey = null;
      render();
    }
    frame(start);
  }
  function shift(groupId) {
    return groupId && groupId === drawerKey ? extension : 0;
  }
  function activeDrawer() {
    const { explode, model, opened } = ref.current;
    return !explode && model.cells.find((c) => c.path === opened)?.drawer;
  }
  function render() {
    if (dead) return;
    if (!ref.current.explode) {
      for (const o of group.children) {
        const p = o.userData.panel;
        if (p?.name.startsWith("Drawer"))
          o.position.z = p.pos[2] + shift(p.group);
      }
      for (const o of propsGroup.children) {
        const item = o.userData.placement;
        if (item?.area?.group && objectDrag?.root !== o)
          o.position.z = item.z + shift(item.area.group);
      }
    }
    const selectedMesh = group.children.find(
      (o) => o.userData.panel?.key === ref.current.selected,
    );
    outline.visible = !!selectedMesh;
    if (selectedMesh) {
      outline.position.copy(selectedMesh.position);
      outline.quaternion.copy(selectedMesh.quaternion);
      outline.scale.set(
        ...selectedMesh.userData.panel.dim.map((n) => n + 0.35),
      );
    }
    renderer.render(scene, cam);
    const { model, measure, explode, selected } = ref.current;
    if (!measure || explode || (drawerKey && mode === "Drawer")) {
      guides([]);
      return;
    }
    const part = model.panels.find(
      (p) => p.key === selected && ref.current.opened !== p.group,
    );
    const [x, y, z] = part?.pos || [0, 0, 0],
      [W, H, D] = part?.dim || model.size;
    const m = Math.max(...model.size) * 0.055;
    const X = x - W / 2,
      Y = y - H / 2,
      Z = z + D / 2;
    const lines = [
      [[X, Y - m, Z], [X + W, Y - m, Z], W],
      [[X - m, Y, Z], [X - m, Y + H, Z], H],
      [[X + W + m, Y, Z], [X + W + m, Y, Z - D], D],
    ];
    guides(
      lines
        .map(([a, b, n], i) => ({ a: project(...a), b: project(...b), n, i }))
        .filter((l) => Math.hypot(l.a[0] - l.b[0], l.a[1] - l.b[1]) > 32),
    );
  }
  function resize() {
    const { model, explode } = ref.current,
      [w, h, d] = model.size,
      max = Math.max(w, h, d);
    const W = el.clientWidth,
      H = el.clientHeight;
    if (!W || !H) return;
    const extra = explode
      ? 0
      : Math.max(
          0,
          ...ref.current.decor
            .filter((q) => !q.issue)
            .map((q) => q.y + q.h - h / 2),
        );
    cam.position.y += extra / 2 - offset;
    offset = extra / 2;
    const travel = activeDrawer()?.travel || 0;
    cam.position.z += travel / 2 - orbit.target.z;
    orbit.target.z = travel / 2;
    orbit.target.y = offset;
    orbit.update();
    const aspect = W / H,
      span =
        Math.max(
          ((w * 0.93 + (d + travel) * 0.5) * 1.37) / aspect,
          travel
            ? ((d + travel) * 0.92 + (h + extra) * 0.52 + w * 0.22) * 1.22
            : 0,
          ((h + extra) * 0.96 + w * 0.18 + d * 0.33) * 1.44,
          max * 0.8,
        ) * (explode ? 1.35 : 1);
    cam.top = span / 2;
    cam.bottom = -span / 2;
    cam.left = (-span * aspect) / 2;
    cam.right = -cam.left;
    cam.updateProjectionMatrix();
    renderer.setSize(W, H);
    const ground = -h / 2 - (explode ? max * 0.2 : 0);
    grid.position.y = ground - 2;
    floor.position.y = ground - 1;
    shadow.position.y = ground - 0.5;
    shadow.scale.set(w * 1.55, d * 1.65, 1);
    sun.position.setLength(2 * max);
    Object.assign(sun.shadow.camera, {
      left: -max * 1.5,
      right: max * 1.5,
      top: max * 1.5,
      bottom: -max * 1.5,
      near: 1,
      far: max * 6,
    });
    sun.shadow.camera.updateProjectionMatrix();
    render();
  }
  function update() {
    if (dead) return;
    const { model, material, explode, selected, backdrop } = ref.current;
    applyGrid(grid, backdrop.prefs, backdrop.dark);
    if (last?.decor !== ref.current.decor || last?.explode !== explode) {
      dispose(propsGroup);
      propsGroup.clear();
      if (!explode)
        for (const item of ref.current.decor.filter((q) => !q.issue)) {
          const obj = objectMesh(item);
          obj.userData.placement = item;
          propsGroup.add(obj);
        }
    }
    const opening = model.cells.find(
      (c) =>
        c.axis == null &&
        !c.content &&
        c.path === (ref.current.hovered || selected),
    );
    glow.visible = !!opening && !explode;
    if (opening) {
      const { x, y, W, Y, depth } = opening,
        box = ["desk", "box"].includes(model.id);
      glow.position.set(
        x + W / 2,
        box ? model.size[1] / 2 : y + Y / 2,
        box ? 0 : model.size[2] / 2,
      );
      glow.scale.set(W, box ? depth : Y, 1);
      glow.rotation.x = box ? -Math.PI / 2 : 0;
    }
    const changed =
      last?.model !== model ||
      last?.material !== material ||
      last?.explode !== explode;
    if (changed && !drag) {
      dispose(group);
      group.clear();
      for (const p of model.panels) {
        const mats = Array.from({ length: 6 }, (_, i) =>
          panelMaterial(p, i, material, model.panels, explode),
        );
        const mesh = new T.Mesh(new RoundedBoxGeometry(...p.dim, 2, 0.8), mats);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.userData.size = p.dim;
        group.add(mesh);
        if (
          p.name === "Doors" ||
          (p.name === "Drawer ends" && p.key === p.group)
        ) {
          const knob = new T.Mesh(
            new T.CylinderGeometry(5, 4, 9, 24),
            new T.MeshStandardMaterial({
              color: 0x514434,
              metalness: 0.4,
              roughness: 0.45,
            }),
          );
          knob.rotation.x = Math.PI / 2;
          knob.position.set(
            p.name === "Doors" ? p.dim[0] / 2 - 14 : 0,
            0,
            p.dim[2] / 2 + 4,
          );
          mesh.add(knob);
        }
      }
    }
    const max = Math.max(...model.size);
    for (const [i, mesh] of group.children.entries()) {
      const p = model.panels[i];
      if (!p) continue;
      mesh.userData.panel = p;
      const { livePaint, paintKey } = ref.current;
      if (livePaint && (!paintKey || paintKey === p.key)) {
        for (const mat of mesh.material) mat.color.set(livePaint);
      }
      mesh.position.set(
        ...p.pos.map(
          (v, k) =>
            v +
            (explode ? Math.sign(v) * (k === p.axis ? 0.17 : 0.06) * max : 0),
        ),
      );
      mesh.rotation.y = 0;
      if (ref.current.opened === p.group && !explode) {
        if (p.name === "Doors") {
          const a = 1.36,
            r = p.dim[0] / 2;
          mesh.rotation.y = -a;
          mesh.position.x += r * (Math.cos(a) - 1);
          mesh.position.z += r * Math.sin(a);
        }
      }
      mesh.scale.set(...p.dim.map((n, k) => n / mesh.userData.size[k]));
    }
    const drawer = activeDrawer();
    const switched =
      last?.opened !== ref.current.opened || last?.explode !== explode;
    if (
      (switched && (drawer || drawerKey)) ||
      (changed && drawer && drawer.travel !== extension)
    )
      slideTo(drawer);
    if (switched && drawer) view("Drawer");
    else if (switched && mode === "Drawer") view("3D");
    last = ref.current;
    if ((changed || switched) && !drag) resize();
    else render();
  }
  function view(v) {
    mode = v;
    cam.position
      .set(
        ...(v === "Front"
          ? [0, 0, 1]
          : v === "Top"
            ? [0, 1, 0.0001]
            : v === "Drawer"
              ? [0.25, 2.5, 1]
              : [0.68, 0.47, 1.4]),
      )
      .normalize()
      .multiplyScalar(9000);
    cam.position.y += offset;
    cam.position.z += orbit.target.z;
    cam.zoom = 1;
    cam.updateProjectionMatrix();
    orbit.update();
    render();
  }
  function point(e) {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2(
        ((e.clientX - r.left) * 2) / r.width - 1,
        1 - ((e.clientY - r.top) * 2) / r.height,
      ),
      cam,
    );
  }
  function hit(e) {
    point(e);
    return ray.intersectObjects(group.children, false)[0]?.object.userData
      .panel;
  }
  function atFront(e) {
    point(e);
    const { model } = ref.current;
    const box = ["desk", "box"].includes(model.id);
    const plane = new T.Plane(
      box ? new T.Vector3(0, 1, 0) : new T.Vector3(0, 0, 1),
      -model.size[box ? 1 : 2] / 2,
    );
    return ray.ray.intersectPlane(plane, new T.Vector3());
  }
  function zone(e) {
    const p = atFront(e);
    if (!p) return;
    const { model } = ref.current,
      box = ["desk", "box"].includes(model.id);
    return model.cells.find(
      (c) =>
        c.axis == null &&
        p.x >= c.x &&
        p.x <= c.x + c.W &&
        (box ? Math.abs(p.z) <= c.depth / 2 : p.y >= c.y && p.y <= c.y + c.Y),
    );
  }
  function down(e) {
    if (e.button !== 0 || drag || objectDrag) return;
    point(e);
    const prop = ray.intersectObjects(propsGroup.children, true)[0],
      board = ray.intersectObjects(group.children, false)[0];
    if (prop && (!board || prop.distance < board.distance)) {
      const item = ref.current.decor.find(
        (q) => q.id === prop.object.userData.decorId,
      );
      if (!item) return;
      const plane = new T.Plane(new T.Vector3(0, 1, 0), -prop.point.y);
      objectDrag = {
        item,
        plane,
        root: propsGroup.children.find((o) => o.getObjectById(prop.object.id)),
        start: prop.point,
        id: e.pointerId,
        u: item.u,
        v: item.v,
      };
      e.stopImmediatePropagation();
      orbit.enabled = false;
      canvas.setPointerCapture(e.pointerId);
      return;
    }
    const p = hit(e),
      props = ref.current;
    pressed = { x: e.clientX, y: e.clientY, p };
    const cell = props.model.cells.find(
      (c) => c.path === p?.group && c.axis != null,
    );
    if (!cell || props.explode || props.locked) return;
    const start = atFront(e);
    if (!start) return;
    e.stopImmediatePropagation();
    orbit.enabled = false;
    canvas.setPointerCapture(e.pointerId);
    drag = { cell, start, id: e.pointerId };
  }
  function move(e) {
    if (objectDrag) {
      const { plane, root, start, item } = objectDrag;
      point(e);
      const pos = ray.ray.intersectPlane(plane, new T.Vector3());
      if (!pos) return;
      const norm = (v, span) =>
        span ? Math.round(T.MathUtils.clamp((v * 200) / span, -100, 100)) : 0;
      const { area, w, d } = item;
      objectDrag.u = norm(item.x - area.x + pos.x - start.x, area.W - w);
      objectDrag.v = norm(item.z - area.z + pos.z - start.z, area.D - d);
      root.position.x = area.x + (objectDrag.u * (area.W - w)) / 200;
      root.position.z =
        area.z + shift(area.group) + (objectDrag.v * (area.D - d)) / 200;
      render();
      return;
    }
    if (!drag) {
      if (!e.buttons) {
        const p = hit(e),
          c = ref.current.model.cells.find((c) => c.path === p?.group);
        canvas.style.cursor =
          c?.axis != null && !ref.current.explode
            ? c.axis
              ? "ns-resize"
              : "ew-resize"
            : p
              ? "pointer"
              : "grab";
      }
      return;
    }
    if (e.pointerId !== drag.id) return;
    const cursor = atFront(e);
    if (!cursor) return;
    const { cell, start } = drag,
      axis = cell.axis ? "y" : "x";
    if (Math.hypot(pressed.x - e.clientX, pressed.y - e.clientY) > 3) {
      drag.moved = true;
      ref.current.move(
        cell.path,
        Math.round(cell.offset + cursor[axis] - start[axis]),
      );
    }
  }
  function up(e) {
    if (objectDrag) {
      const { root, item, u, v, id } = objectDrag;
      objectDrag = null;
      orbit.enabled = true;
      if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
      root.position.set(item.x, item.y, item.z);
      render();
      if (e.type !== "pointercancel") {
        ref.current.inspectProp(item.id);
        if (item.u !== u || item.v !== v) ref.current.moveProp(item.id, u, v);
      }
      return;
    }
    if (!pressed) return;
    if (drag && e.pointerId !== drag.id) return;
    if (drag) {
      const active = drag;
      drag = null;
      orbit.enabled = true;
      if (canvas.hasPointerCapture(e.pointerId))
        canvas.releasePointerCapture(e.pointerId);
      if (active.moved) {
        ref.current.finishMove(e.type === "pointercancel");
        last = null;
        update();
      } else ref.current.pick(pressed.p.key);
    } else if (
      e.type === "pointerup" &&
      Math.hypot(e.clientX - pressed.x, e.clientY - pressed.y) < 5
    ) {
      ref.current.pick(pressed.p?.key || zone(e)?.path || null);
    }
    pressed = null;
  }
  function over(e) {
    if (!ref.current.locked) {
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
      const c = zone(e);
      if (c?.path !== target) {
        target = c?.path;
        ref.current.hover(target);
      }
    }
  }
  function drop(e) {
    e.preventDefault();
    const c = zone(e);
    target = null;
    ref.current.hover(null);
    const action = e.dataTransfer.getData("text/plain");
    if (!c && !["legs", "back"].includes(action)) {
      ref.current.miss();
      return;
    }
    const pt = atFront(e);
    const offset =
      c && pt
        ? Math.round(
            (action === "divider" ? pt.x - c.x : pt.y - c.y) -
              ref.current.thickness / 2,
          )
        : null;
    ref.current.add(action, c?.path, offset);
  }
  for (const [n, fn] of Object.entries({
    pointerdown: down,
    pointermove: move,
    pointerup: up,
    pointercancel: up,
    dragover: over,
    drop,
    dragleave: () => {
      target = null;
      ref.current.hover(null);
    },
  }))
    canvas.addEventListener(n, fn, true);
  view("3D");
  resize();
  orbit.addEventListener("change", render);
  const observer = new ResizeObserver(resize);
  observer.observe(el);

  return {
    view,
    update,
    zoom(f) {
      cam.zoom = T.MathUtils.clamp(cam.zoom * f, 0.5, 4);
      cam.updateProjectionMatrix();
      render();
    },
    destroy() {
      dead = true;
      cancelAnimationFrame(slideFrame);
      observer.disconnect();
      orbit.dispose();
      dispose(scene);
      sun.shadow.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
export default function Viewport(props) {
  const host = useRef(),
    engine = useRef(),
    ref = useRef();
  const [lines, guides] = useState([]),
    [measure, toggle] = useState(true),
    [explode, split] = useState(false),
    [full, expand] = useState(false),
    [fallback, soft] = useState(false),
    [angle, turn] = useState(0.51),
    [scale, zoom] = useState(1);
  // Replace grain with paint once at the start of a gesture. Reuse the
  // geometry and materials for each colour sampled until pointer release.
  const painting = !!props.livePaint;
  const model = useMemo(() => {
    if (!painting) return props.model;
    return {
      ...props.model,
      panels: props.model.panels.map((p) =>
        !props.paintKey || props.paintKey === p.key
          ? { ...p, finish: "Pure White" }
          : p,
      ),
    };
  }, [props.model, painting, props.paintKey]);
  const backdrop = useBackdrop();
  ref.current = { ...props, model, measure, explode, backdrop };
  useEffect(() => {
    try {
      engine.current = sceneAt(host.current, ref, guides);
    } catch (e) {
      console.warn(e);
      soft(true);
    }
    const escape = (e) => {
      if (e.key === "Escape") expand(false);
    };
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("keydown", escape);
      engine.current?.destroy();
    };
  }, []);
  useEffect(() => {
    engine.current?.update();
  }, [
    model,
    props.livePaint,
    backdrop.prefs,
    props.decor,
    props.selected,
    props.material,
    measure,
    explode,
    props.hovered,
    props.opened,
  ]);
  const magnify = (f) =>
    fallback
      ? zoom(Math.min(3, Math.max(0.6, scale * f)))
      : engine.current.zoom(f);
  return (
    <div
      className={"modelview workview " + (full ? "viewportFull" : "")}
      style={backdrop.style}
      data-dark={backdrop.dark}
    >
      <div className="render" ref={host}>
        {fallback && (
          <div
            className="fallback"
            style={{ transform: "scale(" + scale + ")" }}
            onPointerMove={(e) => {
              if (e.buttons) turn(angle + e.movementX * 0.01);
            }}
          >
            <Projection
              model={model}
              livePaint={props.livePaint}
              paintKey={props.paintKey}
              angle={angle}
              material={props.material}
              explode={explode}
            />
          </div>
        )}
      </div>
      <svg className="rulings" aria-hidden="true">
        {lines.map(({ a: [x, y], b: [u, v], n, i }) => (
          <g key={i}>
            <path d={"M" + x + "," + y + " L" + u + "," + v} />
            <circle cx={x} cy={y} r="2.5" />
            <circle cx={u} cy={v} r="2.5" />
            <g transform={"translate(" + (x + u) / 2 + " " + (y + v) / 2 + ")"}>
              <rect x="-32" y="-11" width="64" height="22" rx="6" />
              <text textAnchor="middle" y="4">
                {n} mm
              </text>
            </g>
          </g>
        ))}
      </svg>
      <div className="modeltop">
        <div className="zoom">
          {(fallback ? ["3D"] : ["3D", "Front", "Top"]).map((v) => (
            <button
              key={v}
              onClick={() => {
                turn(0.51);
                zoom(1);
                engine.current?.view(v);
              }}
            >
              {v}
            </button>
          ))}
        </div>
        <div className="modelActions">
          <Background view={backdrop} fallback={fallback} />
          <div className="zoom">
            {!fallback && (
              <button
                className="icon"
                title="Show measurements"
                aria-pressed={measure}
                onClick={() => toggle(!measure)}
              >
                <Ruler />
              </button>
            )}
            <button onClick={() => split(!explode)} aria-pressed={explode}>
              <Layers3 />
              {explode ? "Assemble" : "Explode"}
            </button>
          </div>
        </div>
      </div>
      <div className="modelbottom">
        {props.deleteLabel && !(explode && props.propSelected) ? (
          <button
            type="button"
            className="deleteSelection"
            disabled={props.locked}
            onClick={props.deleteSelection}
          >
            <Trash2 aria-hidden="true" />
            Delete {props.deleteLabel}
          </button>
        ) : (
          <span>
            {fallback
              ? "Simplified view · Use panel controls"
              : explode
                ? "Exploded view"
                : props.hint ||
                  "Drag a partition to move · Drag empty space to orbit"}
          </span>
        )}
        <div className="zoom">
          <button
            className="icon"
            aria-label="Zoom out"
            onClick={() => magnify(0.8)}
          >
            <Minus />
          </button>
          <button
            className="icon"
            aria-label="Zoom in"
            onClick={() => magnify(1.25)}
          >
            <Plus />
          </button>
          <button
            className="icon"
            title="Reset view"
            onClick={() => {
              turn(0.51);
              zoom(1);
              engine.current?.view("3D");
            }}
          >
            <RotateCcw />
          </button>
          <button
            className="icon"
            aria-label="Full screen editor"
            onClick={() => expand(!full)}
          >
            {full ? <Shrink /> : <Expand />}
          </button>
        </div>
      </div>
    </div>
  );
}
