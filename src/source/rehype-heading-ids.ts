import GithubSlugger from "github-slugger";
import type { Element, Root } from "hast";
import { toString } from "hast-util-to-string";
import { visit } from "unist-util-visit";

const HEADING = /^h[1-6]$/;

/**
 * Gives every heading an `id` slugged from its text (GitHub style, `-1`, `-2`
 * suffixes for repeats). Ids set explicitly with `## Title [#custom-id]` are
 * reserved before any slug is generated, so a generated id never duplicates a
 * custom one, wherever the two headings appear on the page.
 */
export function rehypeHeadingIds() {
  return (tree: Root): void => {
    const headings: Element[] = [];
    visit(tree, "element", (node: Element) => {
      if (HEADING.test(node.tagName)) headings.push(node);
    });

    const slugger = new GithubSlugger();
    for (const heading of headings) {
      const id = heading.properties["id"];
      // Registered verbatim (not re-slugged) so exactly this id counts as taken.
      if (typeof id === "string" && id !== "" && !Object.hasOwn(slugger.occurrences, id)) slugger.occurrences[id] = 0;
    }
    for (const heading of headings) {
      const id = heading.properties["id"];
      if (typeof id !== "string" || id === "") heading.properties["id"] = slugger.slug(toString(heading));
    }
  };
}
