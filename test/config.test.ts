import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { defineConfig } from "../src/config.js";

describe("footer config", () => {
  it("shows the powered-by link unless it is turned off", () => {
    assert.equal(defineConfig({ title: "Docs" }).footer.poweredBy, true);
    assert.equal(defineConfig({ title: "Docs", footer: {} }).footer.poweredBy, true);
    assert.equal(defineConfig({ title: "Docs", footer: { poweredBy: false } }).footer.poweredBy, false);
  });
});
