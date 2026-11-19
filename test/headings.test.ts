import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { contentDir, page, sourceFor } from "./helpers.js";

const BODY = [
  "## Intro",
  "",
  "Text.",
  "",
  "## Setup [#intro]",
  "",
  "## Intro",
  "",
  "## Planned [toc]",
  "",
  "## Quiet [!toc]",
  "",
  "## Using C#",
  "",
  "## Closed heading ##",
  "",
  "## [Linked](https://example.com) heading",
  "",
  "## _Emphasis_ heading",
  "",
  "Setext heading",
  "--------------",
  "",
  "```md",
  "## Not a heading",
  "```",
].join("\n");

describe("heading ids", () => {
  it("never generates an id that duplicates a custom [#id]", async () => {
    const source = sourceFor(await contentDir({ "index.mdx": page("Home", BODY) }));
    const rendered = await source.getPage([]);
    assert.ok(rendered);
    const ids = rendered.toc.map((item) => item.id);
    // The custom id keeps its value; both generated "Intro" slugs step around it.
    assert.deepEqual(ids.slice(0, 3), ["intro-1", "intro", "intro-2"]);
    const renderedIds = ids.filter((id) => id !== "planned");
    assert.equal(new Set(renderedIds).size, renderedIds.length, `duplicate ids in ${renderedIds.join(", ")}`);
  });

  it("annotates the Markdown output with the ids the page renders", async () => {
    const source = sourceFor(await contentDir({ "index.mdx": page("Home", BODY) }));
    const [rendered, markdown, index] = await Promise.all([source.getPage([]), source.getMarkdown([]), source.getSearchIndex()]);
    assert.ok(rendered && markdown);

    // Every heading id in the search index (which only holds rendered headings) is linked from the Markdown.
    const headingIds = index.flatMap((record) => (record.type === "heading" && !record.id.endsWith("#planned") ? [record.id.split("#")[1]] : []));
    for (const id of headingIds) assert.ok(markdown.includes(`[#${id}]`), `missing [#${id}] in:\n${markdown}`);

    const lines = markdown.split("\n");
    assert.ok(lines.includes("## Intro [#intro-1]"));
    assert.ok(lines.includes("## Setup [#intro]"));
    assert.ok(lines.includes("## Quiet [#quiet]"));
    assert.ok(lines.includes("## Using C# [#using-c]"), "a trailing # without a space is heading text, not a closing sequence");
    assert.ok(lines.includes("## Closed heading [#closed-heading]"));
    assert.ok(lines.includes("## [Linked](https://example.com) heading [#linked-heading]"));
    assert.ok(lines.includes("## _Emphasis_ heading [#emphasis-heading]"));
    assert.ok(lines.includes("Setext heading [#setext-heading]"));
    assert.ok(lines.includes("## Not a heading"), "code fences are left untouched");
    assert.ok(!markdown.includes("Planned"), "[toc] headings are not rendered, so they are dropped");
    assert.equal(lines[0], "# Home", "the title becomes the H1 when the body has none");
  });
});
