import assert from "node:assert/strict";
import { test } from "node:test";
import { axisTop, parseCsv, series, toNumber } from "../scripts/data.mjs";

test("reads quoted cells", () => {
  assert.deepEqual(parseCsv('a,b\n"x, ""y""","1,200"\n'), [{ a: 'x, "y"', b: "1,200" }]);
});
test("stops on cells that are not numbers", () => {
  assert.equal(toNumber("1,200.5", "row 2"), 1200.5);
  for (const bad of ["", "n/a", "12%", "1,2"]) assert.throws(() => toNumber(bad, "row 2"));
});
test("sorts bars and keeps each value with its label", () => {
  assert.deepEqual(series({ type: "bar", x: "k", y: "v" }, parseCsv("k,v\na,1\nb,3\n")), { labels: ["b", "a"], values: [3, 1] });
});
test("rounds the axis up", () => {
  for (const [max, top] of [[95.8, 100], [3, 4], [1438, 2000], [0.3, 0.4]]) assert.equal(axisTop(max), top);
});
