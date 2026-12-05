import assert from "node:assert/strict";
import test from "node:test";

import { fromMinorUnits, toMinorUnits } from "./money.ts";

test("converts and rounds major units at the storage boundary", () => {
  assert.equal(toMinorUnits(1.005), 101);
  assert.equal(toMinorUnits(10.075), 1008);
  assert.equal(toMinorUnits(21474836.47), 2147483647);
  assert.equal(toMinorUnits(null), null);
  assert.equal(fromMinorUnits(1234), 12.34);
  assert.equal(fromMinorUnits(null), null);
});

test("rejects invalid and out-of-range amounts", () => {
  for (const value of [-1, Infinity, NaN, 21474836.48]) {
    assert.throws(() => toMinorUnits(value), RangeError);
  }
  assert.throws(() => fromMinorUnits(1.5), RangeError);
});
