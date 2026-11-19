import type { PageData, PageTreeNode } from "../types.js";
import type { SourceHeadings } from "./rehype-structure.js";
import { CUSTOM_ID, TOC_HIDE } from "./remark-headings.js";

/** ATX closing sequence: only a run of `#` preceded by whitespace closes a heading (`## C#` keeps its `#`). */
const ATX_CLOSING = /\s+#+\s*$/;

/** Heading text with the controls the compiler strips (`[#id]`, `[!toc]`) removed, in the same order. */
function stripControls(text: string): string {
  return text.replace(CUSTOM_ID, "").replace(TOC_HIDE, "").replace(/\s+$/, "");
}

/**
 * Markdown for LLM consumption: frontmatter stripped, the title as an H1 when the
 * body has none, `[toc]` headings dropped, and every rendered heading suffixed
 * with its anchor as `[#id]` so agents can deep-link into the rendered page.
 *
 * Headings are located by their source lines as recorded by the compiler, so
 * the anchors are exactly the ids on the HTML page (links, emphasis or inline
 * JSX in a heading do not change them) and `#` lines inside code fences, JSX
 * expressions or comments are left alone.
 */
export function toMarkdown(page: PageData, body: string, source: SourceHeadings): string {
  const lines = body.split(/\r?\n/);
  const drop = new Set<number>();
  for (const range of source.tocOnly) {
    for (let line = range.startLine; line <= range.endLine; line += 1) drop.add(line);
  }

  for (const heading of source.headings) {
    // ATX headings span one line; setext headings end with their underline, so the text ends a line earlier.
    const atx = heading.startLine === heading.endLine;
    const index = (atx ? heading.startLine : heading.endLine - 1) - 1;
    const line = lines[index];
    if (line === undefined || heading.id === "") continue;
    const text = stripControls(atx ? line.replace(ATX_CLOSING, "") : line);
    lines[index] = `${text} [#${heading.id}]`;
  }

  const out = lines.filter((_, index) => !drop.has(index + 1));
  const hasH1 = source.headings.some((heading) => heading.depth === 1);
  const header = hasH1 ? [] : [`# ${page.title}`, "", ...(page.description ? [page.description, ""] : [])];
  return [...header, ...out].join("\n").replace(/\n{3,}/g, "\n\n").trim() + "\n";
}

export interface LlmsTxtOptions {
  title: string;
  description?: string;
  tree: PageTreeNode[];
  /** Maps a page URL to the Markdown route linked from the index. */
  markdownPath: (url: string) => string;
  /** Origin prefixed to every link; links stay relative when unset. */
  siteUrl?: string;
  /** True for URLs backed by a page file; link items are skipped. */
  include: (url: string) => boolean;
  /** Description lookup by page URL. */
  describe: (url: string) => string | undefined;
}

/** `llms.txt`: a Markdown index of the whole tree with one link per page. */
export function toLlmsTxt(options: LlmsTxtOptions): string {
  const lines: string[] = [`# ${options.title}`];
  if (options.description) lines.push("", `> ${options.description}`);

  const line = (name: string, url: string): string => {
    const description = options.describe(url);
    return `- [${name}](${options.siteUrl ?? ""}${options.markdownPath(url)})${description ? `: ${description}` : ""}`;
  };

  const walk = (nodes: PageTreeNode[], depth: number): void => {
    for (const node of nodes) {
      if (node.type === "page") {
        if (!node.external && options.include(node.url)) lines.push(line(node.name, node.url));
      } else if (node.type === "folder") {
        lines.push("", `${"#".repeat(Math.min(depth + 2, 6))} ${node.name}`);
        if (node.description) lines.push("", node.description);
        lines.push("");
        const listedByChild = node.children.some((c) => c.type === "page" && c.url === node.url);
        if (node.url && !listedByChild && options.include(node.url)) lines.push(line(node.name, node.url));
        walk(node.children, depth + 1);
      }
    }
  };

  lines.push("");
  walk(options.tree, 0);
  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim() + "\n";
}
