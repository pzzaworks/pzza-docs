import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { toCssValue } from "../src/theme/presets.js";

describe("theme values", () => {
  it("cannot close the inline style element or the rule they are written into", () => {
    const value = toCssValue("red</style><script>alert(1)</script>; } body { color: blue");
    assert.doesNotMatch(value, /[<>;{}]/);
  });

  it("keeps ordinary colors, lengths and font stacks unchanged", () => {
    assert.equal(toCssValue("#0f172a"), "#0f172a");
    assert.equal(toCssValue("rgb(15 23 42 / 80%)"), "rgb(15 23 42 / 80%)");
    assert.equal(toCssValue('"Inter", ui-sans-serif, system-ui'), '"Inter", ui-sans-serif, system-ui');
    assert.equal(toCssValue(12), "12px");
  });
});
