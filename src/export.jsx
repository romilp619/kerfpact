import React from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
function renderToStaticMarkup(element) {
  const container = document.createElement("div");
  const root = createRoot(container);
  flushSync(() => root.render(element));
  const svg = new XMLSerializer().serializeToString(container.firstChild);
  root.unmount();
  return svg;
}
import { Drawing } from "./Board";
import { shops } from "./data";
export function download(name, content, type = "text/plain") {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
export function output(kind, plan, p, index) {
  const { pages, missing, price } = plan;
  const status = missing.length
    ? "PARTIAL — missing " + missing.map((x) => x.label).join(", ")
    : "Complete";
  const svg = (i) =>
    renderToStaticMarkup(<Drawing page={pages[i]} identity={"export" + i} />);
  if (kind === "svg")
    return download(
      "KerfPact-" + pages[index].sheet.id + ".svg",
      svg(index),
      "image/svg+xml",
    );
  if (kind === "csv")
    return download(
      "KerfPact-cuts.csv",
      [
        "Sheet,Workshop,Material,Thickness mm,Part,X mm,Y mm,Width mm,Height mm,Rotated,Kerf mm,Margin mm",
        ...pages.flatMap(({ sheet: s, cuts }) =>
          cuts.map((c) =>
            [
              s.id,
              s.shop,
              p.material,
              p.thickness,
              c.label,
              c.x,
              c.y,
              c.w,
              c.h,
              c.turn,
              p.kerf,
              p.margin,
            ].join(","),
          ),
        ),
        ...missing.map(
          (c) => "UNPLACED,,,," + c.label + ",,," + c.w + "," + c.h,
        ),
      ].join("\r\n"),
      "text/csv",
    );
  if (kind === "pickup")
    return download(
      "KerfPact-pickup.txt",
      "PICKUP REQUESTS · UNSENT\n" +
        status +
        "\n\n" +
        pages
          .map(
            ({ sheet: s }) =>
              "Hello " +
              (s.name ||
                shops.find((x) => x.id === s.shop)?.name ||
                "workshop") +
              ", could you confirm availability of " +
              s.id +
              " (" +
              s.w +
              " × " +
              s.h +
              " mm of " +
              p.thickness +
              " mm " +
              p.material +
              ") at ₹" +
              s.price +
              " for pickup?",
          )
          .join("\n\n"),
    );
  const tab = window.open("", "_blank");
  if (!tab) throw Error("Allow the print window to open, then try again.");
  tab.document.write(
    "<!doctype html><title>KerfPact plan</title><style>body{font:16px Arial;margin:26px}article{break-after:page}article:last-child{break-after:auto}svg{width:100%;max-height:54vh}p{line-height:1.6}</style>" +
      pages
        .map(
          ({ sheet: s, cuts }, i) =>
            "<article><h1>KerfPact / Sheet " +
            (i + 1) +
            " of " +
            pages.length +
            "</h1><p>" +
            p.material +
            " · " +
            p.thickness +
            " mm · " +
            s.id +
            " · " +
            s.shop +
            " · ₹" +
            s.price +
            "<br>Kerf " +
            p.kerf +
            " mm · Margin " +
            p.margin +
            " mm · Plan total ₹" +
            price +
            " · " +
            status +
            "</p>" +
            svg(i) +
            "<p>" +
            cuts
              .map(
                (c) =>
                  c.label +
                  " · " +
                  c.w +
                  " × " +
                  c.h +
                  " mm at (" +
                  c.x +
                  ", " +
                  c.y +
                  ")",
              )
              .join(" &nbsp; / &nbsp; ") +
            "</p><small>Coordinates from top left. Demo stock. Confirm material before cutting.</small></article>",
        )
        .join(""),
  );
  tab.document.close();
  tab.onload = () => tab.print();
}
