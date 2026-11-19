import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { after } from "node:test";
import { defineConfig } from "../src/config.js";
import { createSourceWithComponents, type Source } from "../src/source/index.js";
import type { DocsConfig } from "../src/types.js";

/** Writes `files` (relative path to contents) into a fresh temporary directory removed after the test file. */
export async function contentDir(files: Record<string, string>): Promise<string> {
  const root = await mkdtemp(path.join(tmpdir(), "pzzadocs-test-"));
  after(() => rm(root, { recursive: true, force: true }));
  for (const [file, contents] of Object.entries(files)) {
    const absolute = path.join(root, file);
    await mkdir(path.dirname(absolute), { recursive: true });
    await writeFile(absolute, contents);
  }
  return root;
}

/** A page file with a title in its frontmatter. */
export function page(title: string, body = ""): string {
  return `---\ntitle: ${title}\n---\n\n${body}\n`;
}

/** A source over `dir` with file system dates (no git calls) and no custom MDX components. */
export function sourceFor(dir: string, config: Partial<DocsConfig> = {}): Source {
  return createSourceWithComponents(defineConfig({ title: "Test", contentDir: dir, lastModified: "fs", ...config }), {});
}
