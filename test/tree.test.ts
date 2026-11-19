import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { PageTreeNode } from "../src/types.js";
import { contentDir, page, sourceFor } from "./helpers.js";

/** Compact view of a tree: pages as their URL, folders as `{ name: children }`. */
function outline(nodes: PageTreeNode[]): unknown[] {
  return nodes.map((node) => {
    if (node.type === "page") return node.url;
    if (node.type === "folder") return { [node.name]: outline(node.children) };
    return `--${node.name}--`;
  });
}

describe("page tree", () => {
  it('keeps the root index page when meta.json uses "..."', async () => {
    const source = sourceFor(
      await contentDir({
        "meta.json": JSON.stringify({ pages: ["..."] }),
        "index.mdx": page("Home"),
        "guide.mdx": page("Guide"),
      }),
    );
    assert.deepEqual(outline(await source.getPageTree()), ["/docs", "/docs/guide"]);
  });

  it('keeps a route group index page when its meta.json uses "..."', async () => {
    const source = sourceFor(
      await contentDir({
        "(start)/meta.json": JSON.stringify({ title: "Start", pages: ["..."] }),
        "(start)/index.mdx": page("Home"),
        "(start)/quick.mdx": page("Quick"),
      }),
    );
    assert.deepEqual(outline(await source.getPageTree()), [{ Start: ["/docs", "/docs/quick"] }]);
  });

  it('does not repeat an index page the folder label already links to', async () => {
    const source = sourceFor(
      await contentDir({
        "guides/meta.json": JSON.stringify({ title: "Guides", pages: ["..."] }),
        "guides/index.mdx": page("Guides"),
        "guides/setup.mdx": page("Setup"),
      }),
    );
    const tree = await source.getPageTree();
    assert.deepEqual(outline(tree), [{ Guides: ["/docs/guides/setup"] }]);
    assert.equal(tree[0]?.type === "folder" ? tree[0].url : undefined, "/docs/guides");
  });

  it("respects an explicit index entry or exclusion", async () => {
    const source = sourceFor(
      await contentDir({
        "meta.json": JSON.stringify({ pages: ["!index", "..."] }),
        "index.mdx": page("Home"),
        "guide.mdx": page("Guide"),
      }),
    );
    assert.deepEqual(outline(await source.getPageTree()), ["/docs/guide"]);
  });
});

describe("neighbours", () => {
  it("skips pages hidden from the sidebar", async () => {
    const source = sourceFor(
      await contentDir({
        "meta.json": JSON.stringify({ pages: ["a", "b", "!internal", "..."] }),
        "a.mdx": page("A"),
        "b.mdx": page("B"),
        "internal.mdx": page("Internal"),
      }),
    );
    assert.deepEqual(await source.getNeighbours(["b"]), { previous: { name: "A", url: "/docs/a" }, next: undefined });
    assert.deepEqual(await source.getNeighbours(["internal"]), {});
    // Hidden pages are still served, so they stay searchable.
    const index = await source.getSearchIndex();
    assert.ok(index.some((record) => record.type === "page" && record.url === "/docs/internal"));
  });
});
