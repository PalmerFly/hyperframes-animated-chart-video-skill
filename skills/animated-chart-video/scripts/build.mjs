#!/usr/bin/env node
// Builds an animated chart video (bar, line or bar chart race) from a CSV.
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { axisTop, parseCsv, series } from "./data.mjs";
import { brandOf, cli, esc, finish, inlineJson, r, sizeOf, writeProject } from "./project.mjs";

const { args, flags } = cli("Usage: node build.mjs <chart.json> [--check] [--render]");
const file = resolve(args[0]);
const dir = dirname(file);
const spec = JSON.parse(readFileSync(file, "utf8"));
if (!["bar", "line", "race"].includes(spec.type)) throw new Error('type must be "bar", "line" or "race"');
if (!spec.title) throw new Error("Missing title");
if (!spec.source) throw new Error("Missing source: say where the data comes from, it goes on screen");
const data = series(spec, parseCsv(readFileSync(resolve(dir, spec.data), "utf8")));

const brand = brandOf(spec.brand);
const format = spec.format ?? "16:9";
const [W, H] = sizeOf(format);
const tall = H > W;
const side = Math.round(W * (tall ? 0.13 : 0.08));
const decimals = spec.decimals ?? 0;
const draw = spec.seconds ?? (spec.type === "race" ? Math.max(6, data.labels.length * 1.1) : 2.4);
const start = 1.1;
const duration = start + draw + (spec.hold ?? 3);
const plot = { x: side, y: Math.round(H * (tall ? 0.28 : 0.27)), w: W - side * 2, h: Math.round(H * (tall ? 0.4 : 0.58)) };

const highlight = spec.highlight ?? (spec.type === "bar" ? data.labels[0] : null);
const known = spec.type === "bar" ? data.labels : data.lines.map((l) => l.name);
if (highlight && !known.includes(highlight)) throw new Error(`highlight "${highlight}" is not in the data (${known.join(", ")})`);
const top = spec.type === "race" ? Math.min(spec.top ?? 8, known.length) : known.length;
if (spec.type === "bar" && known.length > 12) throw new Error("More than 12 bars can't be read in a video: group or filter the data");
if (spec.type === "line" && known.length > 6) throw new Error("More than 6 lines can't be read in a video: choose them with \"series\"");

let inner = "";
const rowH = plot.h / top;
const font = Math.min(tall ? 40 : 34, rowH * 0.42);
const labelW = spec.type === "line" ? 0 : Math.round(plot.w * (tall ? 0.31 : 0.2));
const valueW = Math.round(plot.w * (tall ? 0.19 : 0.15));
const right = Math.round(plot.w * (tall ? 0.27 : 0.17));
const axis = tall ? 100 : 110;
const plotW = plot.w - right - axis;

if (spec.type !== "line") {
  inner = known
    .map((name, i) => `<div class="row" id="row-${i}"><span class="name" data-layout-allow-overlap>${esc(name)}</span><b class="bar${name === highlight ? " on" : ""}" id="bar-${i}"></b><span class="num" id="num-${i}" data-layout-allow-overlap></span></div>`)
    .join("\n");
} else {
  const all = data.lines.flatMap((l) => l.values);
  if (Math.min(...all) < 0) throw new Error("Line charts here start at zero, so they can't show negative values");
  const max = axisTop(Math.max(...all));
  data.max = max;
  const ticks = [0, 1, 2, 3, 4].map((k) => ({ y: plot.h - (plot.h * k) / 4, v: (max * k) / 4 }));
  const every = Math.ceil(data.labels.length / (tall ? 5 : 8));
  const axisDecimals = [0, 1, 2, 3].find((n) => Number((max / 4).toFixed(n)) === max / 4) ?? 3;
  inner = `<svg id="plot" width="${plot.w}" height="${plot.h + 60}" viewBox="0 0 ${plot.w} ${plot.h + 60}" overflow="visible">
${ticks.map((k) => `<line x1="${axis}" x2="${axis + plotW}" y1="${r(k.y)}" y2="${r(k.y)}" class="grid"/><text x="${axis - 18}" y="${r(k.y + 10)}" class="tick" text-anchor="end">${esc(spec.prefix ?? "")}${k.v.toLocaleString("en-US", { minimumFractionDigits: axisDecimals, maximumFractionDigits: axisDecimals })}${esc(spec.suffix ?? "")}</text>`).join("\n")}
${data.labels.map((l, i) => (i % every ? "" : `<text x="${r(axis + (plotW * i) / (data.labels.length - 1))}" y="${plot.h + 46}" class="tick" text-anchor="middle">${esc(l)}</text>`)).join("")}
${data.lines.map((l, i) => `<polyline id="line-${i}" class="line${!highlight || l.name === highlight ? " on" : ""}"/><circle id="dot-${i}" r="10" class="dot${!highlight || l.name === highlight ? " on" : ""}"/>`).join("\n")}
</svg>
${data.lines.map((l, i) => `<div class="end${!highlight || l.name === highlight ? " on" : ""}" id="end-${i}"><span>${esc(l.name)}</span> <b id="num-${i}"></b></div>`).join("\n")}`;
}

const css = `
#head { position: absolute; left: ${side}px; right: ${side}px; top: ${Math.round(H * (tall ? 0.145 : 0.08))}px; }
#head h1 { font-size: ${tall ? 62 : 66}px; line-height: 1.1; letter-spacing: -0.03em; font-weight: 700; text-wrap: balance; }
#head p { margin-top: 16px; font-size: ${tall ? 36 : 32}px; color: ${brand.muted}; }
#chart { position: absolute; left: ${plot.x}px; top: ${plot.y}px; width: ${plot.w}px; height: ${plot.h}px; }
#source { position: absolute; left: ${side}px; bottom: ${Math.round(H * (tall ? 0.22 : 0.045))}px; font-size: 28px; color: ${brand.muted}; }
#period { position: absolute; right: ${side}px; bottom: ${Math.round(H * (tall ? 0.26 : 0.1))}px; font-size: ${tall ? 130 : 120}px; line-height: 1; font-weight: 900; color: ${brand.ink}; font-variant-numeric: tabular-nums; }
.row { position: absolute; left: 0; top: 0; width: 100%; height: ${r(rowH)}px; font-size: ${r(font)}px; }
.row > * { position: absolute; top: 50%; }
.name { left: 0; width: ${labelW - 18}px; transform: translateY(-50%); line-height: 1.1; text-align: right; text-wrap: balance; }
.bar { left: ${labelW}px; width: ${plot.w - labelW - valueW}px; height: ${r(rowH * 0.62)}px; margin-top: ${r(rowH * -0.31)}px; background: ${brand.muted}; opacity: .45; transform-origin: 0 50%; }
.bar.on { background: ${brand.accent}; opacity: 1; }
.num { left: ${labelW + 14}px; margin-top: -0.6em; line-height: 1.2; font-weight: 700; font-variant-numeric: tabular-nums; white-space: nowrap; }
.grid { stroke: ${brand.muted}; stroke-opacity: .25; stroke-width: 2; }
.tick { font-size: 28px; fill: ${brand.muted}; }
.line { fill: none; stroke: ${brand.muted}; stroke-opacity: .5; stroke-width: 6; stroke-linejoin: round; stroke-linecap: round; }
.line.on { stroke: ${brand.accent}; stroke-opacity: 1; stroke-width: 8; }
.dot { fill: ${brand.muted}; } .dot.on { fill: ${brand.accent}; }
.end { position: absolute; left: 0; top: 0; font-size: ${tall ? 30 : 28}px; line-height: 1.15; color: ${brand.muted}; white-space: nowrap; font-variant-numeric: tabular-nums; }
.end.on { color: ${brand.ink}; }`;

// The page draws every frame from the timeline's progress, so a frame always shows the same numbers.
const runtime = `
const D = ${inlineJson({ type: spec.type, ...data, top, rowH, barW: plot.w - labelW - valueW, x0: axis, w: plotW, h: plot.h, decimals, prefix: spec.prefix ?? "", suffix: spec.suffix ?? "" })};
const $ = (id) => document.getElementById(id);
const fmt = (v) => D.prefix + v.toLocaleString("en-US", { minimumFractionDigits: D.decimals, maximumFractionDigits: D.decimals }) + D.suffix;
const ease = (p) => 1 - Math.pow(1 - p, 3);
function bar(i, value, max, y) {
  const share = max > 0 ? value / max : 0;
  gsap.set($("row-" + i), { y: y * D.rowH });
  gsap.set($("bar-" + i), { scaleX: share });
  gsap.set($("num-" + i), { x: share * D.barW });
  $("num-" + i).textContent = fmt(value);
}
function drawBars(p) {
  const max = Math.max(...D.values), n = D.values.length;
  D.values.forEach((v, i) => {
    const own = ease(Math.min(1, Math.max(0, (p * (1 + 0.08 * (n - 1)) - 0.08 * i))));
    bar(i, v * own, max, i);
  });
}
function drawRace(p) {
  const pos = p * (D.labels.length - 1), k = Math.min(D.labels.length - 2, Math.floor(pos)), f = pos - k;
  const at = (j, share) => D.lines.map((l) => l.values[j] + (l.values[j + 1] - l.values[j]) * share);
  const rankAt = (values) => { const o = values.map((_, i) => i).sort((a, b) => values[b] - values[a] || a - b); const out = []; o.forEach((i, n) => (out[i] = n)); return out; };
  const now = at(k, f), max = Math.max(...now);
  // Average the rank over a short window, so bars slide past each other instead of jumping.
  const ranks = D.lines.map(() => 0), steps = 9;
  for (let s = 0; s < steps; s++) {
    const q = Math.min(D.labels.length - 1, Math.max(0, pos + (s / (steps - 1) - 0.5) * 0.25)), kk = Math.min(D.labels.length - 2, Math.floor(q));
    rankAt(at(kk, q - kk)).forEach((n, i) => (ranks[i] += n / steps));
  }
  const last = rankAt(now);
  now.forEach((v, i) => {
    const y = p >= 1 ? last[i] : ranks[i];
    bar(i, v, max, Math.min(y, D.top));
    $("row-" + i).style.opacity = Math.min(1, Math.max(0, D.top - y));
  });
  $("period").textContent = D.labels[Math.min(D.labels.length - 1, Math.floor(pos + 1e-6))];
}
function drawLines(p) {
  const pos = p * (D.labels.length - 1), k = Math.min(D.labels.length - 2, Math.floor(pos)), f = pos - k;
  const X = (i) => D.x0 + (D.w * i) / (D.labels.length - 1), Y = (v) => D.h - (D.h * v) / D.max;
  const ends = D.lines.map((l, i) => {
    const v = l.values[k] + (l.values[k + 1] - l.values[k]) * f;
    const pts = l.values.slice(0, k + 1).map((q, j) => X(j) + "," + Y(q));
    pts.push(X(pos) + "," + Y(v));
    $("line-" + i).setAttribute("points", pts.join(" "));
    $("dot-" + i).setAttribute("cx", X(pos)); $("dot-" + i).setAttribute("cy", Y(v));
    $("num-" + i).textContent = fmt(v);
    return { i, y: Y(v) };
  }).sort((a, b) => a.y - b.y);
  // Labels at the line ends never sit on top of each other.
  ends.forEach((e, n) => { if (n) e.y = Math.max(e.y, ends[n - 1].y + 44); });
  for (let n = ends.length - 1, low = D.h; n >= 0; n--, low -= 44) ends[n].y = Math.min(ends[n].y, low);
  ends.forEach((e) => gsap.set($("end-" + e.i), { x: X(pos) + 24, y: e.y - 17 }));
}
const draw = { bar: drawBars, race: drawRace, line: drawLines }[D.type];
const clock = { p: 0 };
draw(0);
tl.fromTo("#head > *", { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.5, stagger: 0.12, ease: "power3.out" }, 0.1);
tl.fromTo(clock, { p: 0 }, { p: 1, duration: ${r(draw)}, ease: "none", onUpdate: () => draw(clock.p) }, ${r(start)});
tl.to({}, { duration: ${r(duration - start - draw)} }, ${r(start + draw)});`;

const out = join(dir, "video");
writeProject(out, {
  title: spec.title,
  width: W,
  height: H,
  duration,
  brand,
  css,
  body: `<header id="head"><h1>${esc(spec.title)}</h1>${spec.subtitle ? `<p>${esc(spec.subtitle)}</p>` : ""}</header>
<div id="chart" data-layout-allow-overflow>${inner}</div>
${spec.type === "race" ? '<div id="period"></div>' : ""}
<p id="source">Source: ${esc(spec.source)}</p>`,
  script: runtime,
});

console.log(`${spec.type}, ${r(duration)} s, ${format}. Final values on screen:`);
const show = (v) => `${spec.prefix ?? ""}${v.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}${spec.suffix ?? ""}`;
if (spec.type === "bar") data.labels.forEach((l, i) => console.log(`  ${l}: ${show(data.values[i])}`));
else data.lines.forEach((l) => console.log(`  ${l.name}: ${show(l.values.at(-1))} (${data.labels.at(-1)})`));
finish(out, flags, "chart");
