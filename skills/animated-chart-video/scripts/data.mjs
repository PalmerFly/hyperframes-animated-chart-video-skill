// Reads the CSV and turns it into the series each chart draws. Nothing is guessed: a bad cell stops the build.
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  const s = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') (cell += '"'), i++;
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") row.push(cell), (cell = "");
    else if (c === "\n") row.push(cell), rows.push(row), (row = []), (cell = "");
    else cell += c;
  }
  if (quoted) throw new Error("The CSV has an unclosed quote");
  if (cell || row.length) row.push(cell), rows.push(row);
  const full = rows.filter((x) => x.some((v) => v.trim()));
  const head = (full.shift() ?? []).map((h) => h.trim());
  return full.map((x, i) => {
    if (x.length !== head.length) throw new Error(`Row ${i + 2} has ${x.length} cells, the header has ${head.length}`);
    return Object.fromEntries(head.map((h, j) => [h, x[j].trim()]));
  });
}

export function toNumber(value, where) {
  const text = String(value).trim();
  if (!/^-?(\d+|\d{1,3}(,\d{3})+)(\.\d+)?$/.test(text)) throw new Error(`${where}: "${value}" is not a plain number`);
  return Number(text.replace(/,/g, ""));
}

const column = (rows, name) => {
  if (!rows.length) throw new Error("The CSV has no rows");
  if (!(name in rows[0])) throw new Error(`Column "${name}" is not in the CSV (${Object.keys(rows[0]).join(", ")})`);
};

// bar: one value per label. line and race: wide format, one column per series.
export function series(spec, rows) {
  column(rows, spec.x);
  const labels = rows.map((row) => row[spec.x]);
  if (spec.type === "bar") {
    column(rows, spec.y);
    const values = rows.map((row, i) => toNumber(row[spec.y], `row ${i + 2}, ${spec.y}`));
    if (values.some((v) => v < 0)) throw new Error("Bar charts here start at zero, so they can't show negative values");
    const order = spec.sort === false ? labels.map((_, i) => i) : labels.map((_, i) => i).sort((a, b) => values[b] - values[a]);
    return { labels: order.map((i) => labels[i]), values: order.map((i) => values[i]) };
  }
  const names = spec.series ?? Object.keys(rows[0]).filter((k) => k !== spec.x);
  names.forEach((n) => column(rows, n));
  if (rows.length < 2) throw new Error(`A ${spec.type} chart needs at least two rows`);
  const lines = names.map((name) => ({ name, values: rows.map((row, i) => toNumber(row[name], `row ${i + 2}, ${name}`)) }));
  if (spec.type === "race" && lines.some((l) => l.values.some((v) => v < 0))) throw new Error("A bar chart race can't show negative values");
  return { labels, lines };
}

// A round top for the axis: 1, 2, 2.5 or 5 times a power of ten, in 4 steps.
export function axisTop(max) {
  if (max <= 0) return 1;
  const raw = max / 4;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].find((m) => m * pow >= raw - 1e-12) * pow;
  return Number((step * 4).toPrecision(12));
}
