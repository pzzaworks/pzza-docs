import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { utimes, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FileStore } from "../src/source/files.js";
import { contentDir, page, sourceFor } from "./helpers.js";

describe("locales", () => {
  it("never reads outside contentDir for an unconfigured locale", async () => {
    const root = await contentDir({
      "docs/en/index.mdx": page("Home"),
      "docs/de/index.mdx": page("Startseite"),
      "secret/notes.md": page("Secret", "Private notes."),
    });
    const source = sourceFor(path.join(root, "docs"), { locales: ["de"], defaultLocale: "en", localeStrategy: "directory" });

    for (const locale of ["../secret", "..", "xx"]) {
      assert.deepEqual(await source.getPages(locale), [], locale);
      assert.deepEqual(await source.getPageTree(locale), [], locale);
      assert.deepEqual(await source.getSearchIndex(locale), [], locale);
      assert.equal(await source.getPage(["notes"], locale), undefined, locale);
    }
    assert.equal((await source.getPage([], "de"))?.title, "Startseite");
    assert.equal((await source.getPage([], "en"))?.title, "Home");
    assert.equal((await source.getPage([]))?.title, "Home");
  });

  it("treats an unconfigured locale as having no pages with the suffix strategy", async () => {
    const source = sourceFor(await contentDir({ "index.mdx": page("Home"), "index.de.mdx": page("Startseite") }), { locales: ["de"] });
    assert.equal((await source.getPage([], "de"))?.title, "Startseite");
    assert.equal(await source.getPage([], "fr"), undefined);
  });
});

describe("last modified and caching", () => {
  it("recompiles an edited page even when its git commit time is unchanged", async () => {
    const dir = await contentDir({ "index.mdx": page("Home", "First version") });
    const git = (...args: string[]) => execFileSync("git", ["-c", "user.name=Test", "-c", "user.email=test@example.com", ...args], { cwd: dir, stdio: "ignore" });
    git("init", "-q");
    git("add", "index.mdx");
    git("commit", "-q", "-m", "init");

    const source = sourceFor(dir, { lastModified: "git" });
    const html = async (): Promise<string> => {
      const rendered = await source.getPage([]);
      assert.ok(rendered);
      return renderToStaticMarkup(createElement("div", null, rendered.content));
    };
    assert.match(await html(), /First version/);
    // Move the mtime forward explicitly so the edit is visible even on coarse-grained file systems.
    await writeFile(path.join(dir, "index.mdx"), page("Home", "Second version"));
    const later = new Date(Date.now() + 5000);
    await utimes(path.join(dir, "index.mdx"), later, later);
    assert.match(await html(), /Second version/);
  });

  it("walks the content folder once without watch and on every scan with it", async () => {
    const dir = await contentDir({ "index.mdx": page("Home") });
    const storeFor = (watch: boolean) =>
      new FileStore({ contentDir: dir, baseUrl: "/docs", locales: [], strategy: "suffix", prefix: "as-needed", lastModified: "fs", watch });
    const fixed = storeFor(false);
    const watching = storeFor(true);
    const titles = async (store: FileStore) => (await store.scan()).root.pages.map((p) => p.title).sort();

    assert.deepEqual(await titles(fixed), ["Home"]);
    assert.deepEqual(await titles(watching), ["Home"]);
    await writeFile(path.join(dir, "guide.mdx"), page("Guide"));
    assert.deepEqual(await titles(fixed), ["Home"]);
    assert.equal(await fixed.scan(), await fixed.scan());
    assert.deepEqual(await titles(watching), ["Guide", "Home"]);
  });

  it("reports a failed walk again instead of caching it", async () => {
    const dir = await contentDir({ "index.mdx": page("Home"), "meta.json": "[]" });
    const store = new FileStore({ contentDir: dir, baseUrl: "/docs", locales: [], strategy: "suffix", prefix: "as-needed", lastModified: "fs", watch: false });
    await assert.rejects(store.scan(), /Invalid meta\.json/);
    await writeFile(path.join(dir, "meta.json"), "{}");
    assert.deepEqual((await store.scan()).root.pages.map((p) => p.title), ["Home"]);
  });

  it('leaves lastModified unset with lastModified: false', async () => {
    const source = sourceFor(await contentDir({ "index.mdx": page("Home") }), { lastModified: false });
    assert.equal((await source.getPage([]))?.lastModified, undefined);
  });
});

describe("special characters in file names", () => {
  it("percent-encodes page URLs and still resolves the decoded slug", async () => {
    const source = sourceFor(
      await contentDir({
        "c#.mdx": page("C Sharp"),
        "why?.mdx": page("Why"),
        "über uns.mdx": page("About"),
        "100%.mdx": page("Complete"),
      }),
    );
    const urls = (await source.getPages()).map((p) => p.url).sort();
    assert.deepEqual(urls, ["/docs/100%25", "/docs/c%23", "/docs/why%3F", "/docs/%C3%BCber%20uns"].sort());
    // Next.js hands route handlers decoded segments.
    assert.equal((await source.getPage(["c#"]))?.url, "/docs/c%23");
    assert.equal((await source.getPage(["über uns"]))?.title, "About");
    for (const url of urls) assert.equal(new URL(url, "https://example.com").pathname, url, "the URL survives parsing unchanged");
  });

  it("resolves MDX imports relative to a file whose directory needs escaping", async () => {
    const dir = await contentDir({
      "notes #1/data.mjs": 'export const greeting = "hello from the sibling module";\n',
      "notes #1/index.mdx": page("Notes", 'import { greeting } from "./data.mjs";\n\n{greeting}'),
    });
    const rendered = await sourceFor(dir).getPage(["notes #1"]);
    assert.ok(rendered);
    assert.match(renderToStaticMarkup(createElement("div", null, rendered.content)), /hello from the sibling module/);
  });
});
