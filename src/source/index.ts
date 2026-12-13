import path from "node:path";
import type { MDXComponents } from "mdx/types";
import type { CompiledPage, Neighbours, PageData, PageSuggestion, PageTreeNode, ResolvedDocsConfig, SearchRecord } from "../types.js";
import { getBreadcrumbsFromTree, flattenTree } from "../tree.js";
import { resolveCodeThemes } from "./code/themes.js";
import { compileMdx } from "./compile.js";
import { FileStore, type ScanResult } from "./files.js";
import { toLlmsTxt, toMarkdown } from "./markdown.js";
import type { PageStructure } from "./rehype-structure.js";
import { suggestPages } from "./suggestions.js";
import { assertUniqueUrls, buildTree } from "./tree.js";

export interface SourceOptions {
  /** Extra MDX components merged over `defaultMdxComponents`. */
  components?: MDXComponents;
}

export interface Source {
  /** Every page with parsed frontmatter, in filesystem order. No MDX is compiled. */
  getPages(locale?: string): Promise<PageData[]>;
  /** Compiles and returns one page, or undefined when the slug has no file. */
  getPage(slug?: string[], locale?: string): Promise<CompiledPage | undefined>;
  getPageTree(locale?: string): Promise<PageTreeNode[]>;
  /** Flat record list for the search endpoint. Compiles every page; cached until any content file changes (in production, for the life of the process). */
  getSearchIndex(locale?: string): Promise<SearchRecord[]>;
  getNeighbours(slug?: string[], locale?: string): Promise<Neighbours>;
  /** Raw Markdown of a page with heading anchors appended as `[#id]`. */
  getMarkdown(slug?: string[], locale?: string): Promise<string | undefined>;
  /** `llms.txt`: index of every page with descriptions, organised by the tree. */
  getLlmsTxt(locale?: string): Promise<string>;
  /** `llms-full.txt`: every page's Markdown concatenated in tree order. */
  getLlmsFullTxt(locale?: string): Promise<string>;
  /** "Did you mean" candidates for an unknown path, for a not-found page. */
  getSuggestions(pathname: string, limit?: number, locale?: string): Promise<PageSuggestion[]>;
}

interface CompiledCacheEntry {
  mtimeMs: number;
  toc: CompiledPage["toc"];
  content: CompiledPage["content"];
  structure: PageStructure;
}

interface CompiledPageResult {
  page: CompiledPage;
  structure: PageStructure;
}

interface DerivedCache<T> {
  hash: string;
  value: T;
}

const DEFAULT_LOCALE_KEY = "";
// Read once at module scope so bundlers see a single, static cwd lookup instead of one per request.
const WORKING_DIR = process.cwd();

export function createSourceWithComponents(config: ResolvedDocsConfig, components: MDXComponents): Source {
  // The content folder is only known at runtime, so Turbopack cannot scope this path and would trace
  // the whole project into standalone output. Sites include their content folder explicitly instead
  // with `outputFileTracingIncludes` (docs: Project structure > Deployment).
  const contentDir = path.isAbsolute(config.contentDir)
    ? config.contentDir
    : path.join(/*turbopackIgnore: true*/ WORKING_DIR, config.contentDir);
  const store = new FileStore({
    contentDir,
    baseUrl: config.baseUrl,
    locales: config.locales,
    defaultLocale: config.defaultLocale,
    strategy: config.localeStrategy,
    prefix: config.localePrefix,
    lastModified: config.lastModified,
    // Content only changes under a running process in development; a production build or
    // server reads the folder once instead of walking it again for every page lookup.
    watch: process.env.NODE_ENV !== "production",
  });
  const compiledCache = new Map<string, CompiledCacheEntry>();
  const codeThemes = resolveCodeThemes(config.theme);
  const treeCache = new Map<string, DerivedCache<PageTreeNode[]>>();
  const searchCache = new Map<string, DerivedCache<SearchRecord[]>>();

  const normalizeLocale = (locale?: string): string | undefined => {
    if (!locale || locale === config.defaultLocale) return undefined;
    return locale;
  };

  // Locales usually come straight from a route segment. Only configured ones reach the
  // filesystem or the per-locale caches; any other value behaves as a locale without pages.
  const isKnownLocale = (locale?: string): boolean => {
    const normalized = normalizeLocale(locale);
    return normalized === undefined || config.locales.includes(normalized);
  };

  const scan = async (locale?: string): Promise<ScanResult> => {
    if (!isKnownLocale(locale)) return { root: { dir: "", pages: [], dirs: [] }, hash: "" };
    return store.scan(normalizeLocale(locale));
  };

  const collectPages = (result: ScanResult): PageData[] => {
    const out: PageData[] = [];
    const walk = (dir: ScanResult["root"]): void => {
      out.push(...dir.pages);
      dir.dirs.forEach(walk);
    };
    walk(result.root);
    assertUniqueUrls(out);
    return out;
  };

  const getPages = async (locale?: string): Promise<PageData[]> => collectPages(await scan(locale));

  const getPageTree = async (locale?: string): Promise<PageTreeNode[]> => {
    if (!isKnownLocale(locale)) return [];
    const result = await scan(locale);
    collectPages(result);
    const key = normalizeLocale(locale) ?? DEFAULT_LOCALE_KEY;
    const cached = treeCache.get(key);
    if (cached && cached.hash === result.hash) return cached.value;
    const tree = buildTree(result.root, config.locales);
    treeCache.set(key, { hash: result.hash, value: tree });
    return tree;
  };

  // The compiled output is cached per file; the page fields come from `data`, which already
  // carries the URL and locale of the request (one file can serve several locales).
  const compilePage = async (data: PageData): Promise<CompiledPageResult> => {
    const loaded = await store.loadFile(data.path);
    // Keyed by the file mtime: `lastModified` can be a commit time, which stays put while the file is edited.
    const mtimeMs = loaded.mtimeMs;
    let entry = compiledCache.get(data.path);
    if (!entry || entry.mtimeMs !== mtimeMs) {
      const { toc, content, structure } = await compileMdx(loaded.body, data.path, components, { toc: config.toc, codeThemes, math: config.math });
      entry = { mtimeMs, toc, content, structure };
      compiledCache.set(data.path, entry);
    }
    return { page: { ...data, toc: entry.toc, content: entry.content }, structure: entry.structure };
  };

  const findPage = async (slug: string[] = [], locale?: string): Promise<PageData | undefined> => {
    const key = slug.join("/");
    const pages = await getPages(locale);
    return pages.find((p) => p.slug.join("/") === key);
  };

  /** Pages in sidebar reading order, and the pages the tree does not show (excluded or not listed in meta.json). */
  const treeOrder = async (locale?: string): Promise<{ visible: PageData[]; hidden: PageData[] }> => {
    const [pages, tree] = await Promise.all([getPages(locale), getPageTree(locale)]);
    const byUrl = new Map(pages.map((p) => [p.url, p]));
    const visible: PageData[] = [];
    for (const link of flattenTree(tree)) {
      const page = byUrl.get(link.url);
      if (page) visible.push(page);
    }
    const shown = new Set(visible);
    return { visible, hidden: pages.filter((page) => !shown.has(page)) };
  };

  // Hidden pages are still served, so they stay in the search index and llms-full.txt, after the visible ones.
  const pagesInTreeOrder = async (locale?: string): Promise<PageData[]> => {
    const { visible, hidden } = await treeOrder(locale);
    return [...visible, ...hidden];
  };

  const buildSearchIndex = async (locale?: string): Promise<SearchRecord[]> => {
    const [pages, tree] = await Promise.all([pagesInTreeOrder(locale), getPageTree(locale)]);
    const records: SearchRecord[] = [];
    for (const data of pages) {
      const { page, structure } = await compilePage(data);
      const breadcrumbs = getBreadcrumbsFromTree(tree, page.url).slice(0, -1).map((c) => c.name);
      const base = { pageUrl: page.url, breadcrumbs, tag: page.tag };
      records.push({ ...base, type: "page", id: page.url, url: page.url, title: page.title, description: page.description });
      for (const heading of structure.headings) {
        records.push({ ...base, type: "heading", id: `${page.url}#${heading.id}`, url: `${page.url}#${heading.id}`, content: heading.content, pageTitle: page.title });
      }
      structure.contents.forEach((block, index) => {
        const hash = block.heading ? `#${block.heading}` : "";
        records.push({ ...base, type: "text", id: `${page.url}#text-${index}`, url: `${page.url}${hash}`, content: block.content, headingId: block.heading, pageTitle: page.title });
      });
    }
    return records;
  };

  // Anchors come from the compiled page so they always match the ids rendered on the HTML page.
  const getMarkdownFor = async (data: PageData): Promise<string> => {
    const [{ body }, { structure }] = await Promise.all([store.loadFile(data.path), compilePage(data)]);
    return toMarkdown(data, body, structure.source);
  };

  return {
    getPages,
    async getPage(slug, locale) {
      const data = await findPage(slug, locale);
      return data ? (await compilePage(data)).page : undefined;
    },
    getPageTree,
    async getSearchIndex(locale) {
      if (!isKnownLocale(locale)) return [];
      const result = await scan(locale);
      const key = normalizeLocale(locale) ?? DEFAULT_LOCALE_KEY;
      const cached = searchCache.get(key);
      if (cached && cached.hash === result.hash) return cached.value;
      const records = await buildSearchIndex(locale);
      searchCache.set(key, { hash: result.hash, value: records });
      return records;
    },
    async getNeighbours(slug, locale) {
      const data = await findPage(slug, locale);
      if (!data) return {};
      // Only pages the sidebar shows take part in prev/next: link items from meta.json are not pages,
      // and pages hidden with "!name" (or left out of `pages`) must not be advertised next to visible ones.
      const { visible: pages } = await treeOrder(locale);
      const index = pages.findIndex((p) => p.url === data.url);
      if (index === -1) return {};
      const toLink = (page: PageData | undefined) => (page ? { name: page.title, url: page.url } : undefined);
      return { previous: toLink(pages[index - 1]), next: toLink(pages[index + 1]) };
    },
    async getMarkdown(slug, locale) {
      const data = await findPage(slug, locale);
      return data ? getMarkdownFor(data) : undefined;
    },
    async getLlmsTxt(locale) {
      const [pages, tree] = await Promise.all([getPages(locale), getPageTree(locale)]);
      const descriptions = new Map(pages.map((p) => [p.url, p.description]));
      return toLlmsTxt({
        title: config.title,
        description: config.description,
        tree,
        markdownPath: config.llm.markdownPath,
        siteUrl: config.siteUrl,
        include: (url) => descriptions.has(url),
        describe: (url) => descriptions.get(url),
      });
    },
    async getLlmsFullTxt(locale) {
      const pages = await pagesInTreeOrder(locale);
      const parts = await Promise.all(
        pages.map(async (page) => {
          const markdown = await getMarkdownFor(page);
          // Each section names its canonical page so the concatenated file stays navigable.
          return `<!-- ${config.siteUrl ?? ""}${page.url} -->\n${markdown}`;
        }),
      );
      return parts.join("\n---\n\n");
    },
    async getSuggestions(pathname, limit = 5, locale) {
      return suggestPages(await getPages(locale), pathname, limit);
    },
  };
}
