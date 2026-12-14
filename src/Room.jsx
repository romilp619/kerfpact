import React, { useEffect, useRef, useState } from "react";
import * as T from "three";
import { layoutDecor } from "./decor";
import { objectMesh } from "./Props";
import { finishColor } from "./furniture";
import { veneerCanvas } from "./grain";
import { studioLights } from "./Model";
import { download } from "./export";
import { Scan, Download } from "lucide-react";
async function physical(model, spec) {
  const group = new T.Group();
  let veneer;
  for (const panel of model.panels) {
    const grain = panel.finish === "Natural" && spec.material !== "Acrylic";
    if (grain && !veneer) {
      veneer = new T.CanvasTexture(veneerCanvas(spec.material));
      veneer.colorSpace = T.SRGBColorSpace;
    }
    const part = new T.Mesh(
      new T.BoxGeometry(...panel.dim.map((n) => n * 0.001)),
      new T.MeshStandardMaterial({
        map: grain ? veneer : null,
        color: grain ? 0xffffff : finishColor(panel.finish, spec.material),
        roughness: 0.7,
      }),
    );
    part.name = panel.label + " " + panel.name;
    part.position.set(
      ...panel.pos.map((v, k) => (v + (k === 1 ? spec.h / 2 : 0)) / 1000),
    );
    group.add(part);
  }
  for (const item of layoutDecor(spec, model).filter((q) => !q.issue)) {
    const obj = objectMesh(item);
    obj.position.y += spec.h / 2;
    obj.position.multiplyScalar(0.001);
    obj.scale.multiplyScalar(0.001);
    group.add(obj);
  }
  group.updateMatrixWorld(true);
  return group;
}
export function Room({ model, spec }) {
  const [available, support] = useState(false),
    [msg, report] = useState(""),
    [busy, working] = useState(false),
    [url, link] = useState("");
  const session = useRef();
  const ios = document.createElement("a").relList.supports?.("ar");
  useEffect(() => {
    navigator.xr
      ?.isSessionSupported("immersive-ar")
      .then(support)
      .catch(() => {});
    return () => {
      session.current?.end();
    };
  }, []);
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  async function save(apple) {
    working(true);
    report("");
    try {
      const scene = new T.Scene();
      scene.add(await physical(model, spec));
      scene.updateMatrixWorld(true);
      if (apple) {
        const { USDZExporter } =
          await import("three/addons/exporters/USDZExporter.js");
        const data = await new USDZExporter().parseAsync(scene, {
          quickLookCompatible: true,
          maxTextureSize: 512,
        });
        if (ios)
          link(
            URL.createObjectURL(
              new Blob([data], { type: "model/vnd.usdz+zip" }),
            ),
          );
        else download("KerfPact.usdz", data, "model/vnd.usdz+zip");
      } else {
        const { GLTFExporter } =
          await import("three/addons/exporters/GLTFExporter.js");
        download(
          "KerfPact.glb",
          await new GLTFExporter().parseAsync(scene, {
            binary: true,
            maxTextureSize: 512,
          }),
          "model/gltf-binary",
        );
      }
    } catch {
      report("Export failed on this browser. Try the other format.");
    } finally {
      working(false);
    }
  }
  async function enter() {
    working(true);
    report("");
    try {
      const ar = await navigator.xr.requestSession("immersive-ar", {
        requiredFeatures: ["hit-test"],
      });
      session.current = ar;
      const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
      const scene = new T.Scene(),
        camera = new T.PerspectiveCamera();
      ar.addEventListener(
        "end",
        () => {
          renderer.setAnimationLoop(null);
          renderer.dispose();
          session.current = null;
          working(false);
        },
        { once: true },
      );
      renderer.xr.enabled = true;
      renderer.xr.setReferenceSpaceType("local");
      await renderer.xr.setSession(ar);
      const viewer = await ar.requestReferenceSpace("viewer");
      const source = await ar.requestHitTestSource({ space: viewer });
      const object = await physical(model, spec);
      const ring = new T.Mesh(
        new T.RingGeometry(0.055, 0.064, 40).rotateX(-Math.PI / 2),
        new T.MeshBasicMaterial({ color: 0xff6928, side: T.DoubleSide }),
      );
      ring.visible = object.visible = false;
      studioLights(scene);
      scene.add(object, ring);
      ar.addEventListener("select", () => {
        if (ring.visible) {
          object.position.copy(ring.position);
          object.rotation.y = Math.atan2(
            camera.position.x - ring.position.x,
            camera.position.z - ring.position.z,
          );
          object.visible = true;
        }
      });
      renderer.setAnimationLoop((_, frame) => {
        if (!frame) return;
        const pose = frame
          .getHitTestResults(source)[0]
          ?.getPose(renderer.xr.getReferenceSpace());
        ring.visible = !!pose;
        if (pose) ring.position.copy(pose.transform.position);
        renderer.render(scene, camera);
      });
    } catch {
      session.current?.end().catch(() => {});
      working(false);
      report(
        "AR needs camera access and surface detection. Download a model to use a compatible viewer.",
      );
    }
  }
  return (
    <>
      <p>
        {model.name} · {model.size.join(" × ")} mm
      </p>
      {available ? (
        <>
          <p>
            Aim at a floor or table. Tap the orange ring to place the model at
            actual size. Tap again to move it.
          </p>
          <button className="primary" onClick={enter} disabled={busy}>
            <Scan />
            Start AR
          </button>
        </>
      ) : (
        <p>
          {ios
            ? "Prepare the model, then open it in Quick Look."
            : "This browser has no immersive AR session. Open on a compatible phone or transfer the model to an AR viewer."}
        </p>
      )}
      <button className="outline" onClick={() => save(false)} disabled={busy}>
        <Download />
        Download GLB
      </button>
      <button className="outline" onClick={() => save(true)} disabled={busy}>
        <Download />
        {ios ? "Prepare Quick Look" : "Download USDZ"}
      </button>
      {url && (
        <a className="primary" rel="ar" href={url}>
          <img src="./mark.svg" width="22" alt="" />
          Open in AR
        </a>
      )}
      {msg && <p role="alert">{msg}</p>}
      <small>
        Both formats use metres. Verify physical clearances before cutting.
      </small>
    </>
  );
}
