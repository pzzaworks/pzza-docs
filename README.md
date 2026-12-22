<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/pzzadocs.svg" />
    <img src="assets/pzzadocs-ink.svg" alt="PzzaDocs" width="80" />
  </picture>
</p>

<h1 align="center">PzzaDocs</h1>

<p align="center">
  Customizable MDX documentation framework for Next.js. Drop a folder of MDX files into your app and get a complete docs site with sidebar, search, theming, and LLM-ready outputs.
</p>

<p align="center">
  <a href="https://docs.pzza.works">Documentation</a> ·
  <a href="https://docs.pzza.works/showcase">Showcase</a> ·
  <a href="CHANGELOG.md">Changelog</a> ·
  <a href="https://github.com/pzzaworks/pzza-docs/discussions">Discussions</a>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/pzzadocs"><img src="https://img.shields.io/npm/v/pzzadocs.svg" alt="npm version" /></a>
  <a href="https://nodejs.org/"><img src="https://img.shields.io/badge/node-%3E%3D22.12.0-brightgreen" alt="Node.js Version" /></a>
  <a href="https://nextjs.org/"><img src="https://img.shields.io/badge/Next.js-16-black?logo=next.js&logoColor=white" alt="Next.js" /></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-007ACC?logo=typescript&logoColor=white" alt="TypeScript" /></a>
  <a href="https://opensource.org/licenses/MIT"><img src="https://img.shields.io/badge/License-MIT-yellow.svg" alt="License: MIT" /></a>
</p>

<p align="center">
  <img src="assets/screenshot.png" alt="PzzaDocs in light and dark mode: sidebar, code block with diff markers, Mermaid diagram and the search palette" width="100%" />
</p>

## Features

- **File-based content**: MDX and Markdown pages with frontmatter, `meta.json` ordering, route groups, root folders, and locales
- **Built-in components**: Callout, Tabs, Steps, Cards, Accordion, Type Table, Files, Mermaid, and Image Zoom available in every page without imports, plus a dismissible Banner from `pzzadocs/ui`
- **Code blocks**: Dual light and dark highlighting with Shiki, line numbers, highlight and diff markers, tabbed fences, and package manager tabs
- **Diagrams and math**: Mermaid fences render as theme-aware diagrams and TeX math renders with KaTeX
- **Search**: Structured client-side index over pages, headings, and paragraphs with a command palette
- **Theming**: Plain CSS tokens with presets, density, fonts, and radius configured from one object, no utility framework required
- **Localization**: Suffix or per-directory locale files with fallback, locale-prefixed URLs, and translatable UI strings
- **LLM outputs**: `llms.txt`, `llms-full.txt`, per-page Markdown, and copy or open-in-assistant page actions
- **Server-first**: React Server Components, runtime MDX compilation with caching, static generation ready

## Requirements

- Node.js 22.12 or newer
- Next.js 16 (App Router), React 19 and React DOM 19 as peer dependencies

## Getting started

### New project

Scaffold a Next.js site with PzzaDocs, starter content, search, and `llms.txt` routes already wired up with [create-pzzadocs](https://github.com/pzzaworks/create-pzzadocs):

```bash
npx create-pzzadocs my-docs
cd my-docs
npm run dev
```

Then open [http://localhost:3000/docs](http://localhost:3000/docs). `pnpm create pzzadocs`, `yarn create pzzadocs`, and `bun create pzzadocs` work too.

### Existing Next.js app

```bash
npm install pzzadocs
```

Define the config and a content source:

```ts
// docs.config.ts
import { defineConfig } from "pzzadocs";

export default defineConfig({
  title: "My Docs",
  baseUrl: "/docs",
  nav: { links: [{ text: "Overview", href: "/docs" }] },
});
```

```ts
// lib/source.ts
import { createSource } from "pzzadocs";
import config from "@/docs.config";

export const source = createSource(config);
```

Wrap the app in `RootProvider` and import the stylesheet once in the root layout (add `pzzadocs/math.css` too if your pages use math):

```tsx
// app/layout.tsx
import type { ReactNode } from "react";
import { RootProvider } from "pzzadocs/ui";
import "pzzadocs/styles.css";
import config from "@/docs.config";

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <RootProvider theme={config.theme} search={config.search}>
          {children}
        </RootProvider>
      </body>
    </html>
  );
}
```

Add the docs layout and a catch-all page:

```tsx
// app/docs/layout.tsx
import type { ReactNode } from "react";
import { DocsLayout } from "pzzadocs/ui";
import config from "@/docs.config";
import { source } from "@/lib/source";

export default async function Layout({ children }: { children: ReactNode }) {
  const tree = await source.getPageTree();
  return (
    <DocsLayout tree={tree} config={config}>
      {children}
    </DocsLayout>
  );
}
```

```tsx
// app/docs/[[...slug]]/page.tsx
import { notFound } from "next/navigation";
import { DocsBody, DocsPage, DocsTitle } from "pzzadocs/ui";
import { source } from "@/lib/source";

export default async function Page({ params }: { params: Promise<{ slug?: string[] }> }) {
  const { slug = [] } = await params;
  const page = await source.getPage(slug);
  if (!page) notFound();
  const tree = await source.getPageTree();

  return (
    <DocsPage toc={page.toc} tree={tree} url={page.url}>
      <DocsTitle>{page.title}</DocsTitle>
      <DocsBody>{page.content}</DocsBody>
    </DocsPage>
  );
}
```

Search reads its index from `/api/search` by default:

```ts
// app/api/search/route.ts
import { source } from "@/lib/source";

export const dynamic = "force-static";

export async function GET() {
  return Response.json(await source.getSearchIndex());
}
```

Write content in `content/docs/*.mdx` and order it with `meta.json`. The source reads the content folder from disk at request time, so standalone and serverless builds need it listed in `outputFileTracingIncludes` in `next.config.ts`.

The [installation guide](https://docs.pzza.works/getting-started/installation) covers the full setup, including `generateStaticParams`, metadata, and the `llms.txt`, `llms-full.txt` and per-page Markdown routes. The [create-pzzadocs template](https://github.com/pzzaworks/create-pzzadocs/tree/main/template) is a complete working example.

## Package entry points

| Import | Contents |
| --- | --- |
| `pzzadocs` | `defineConfig`, `createSource` and theme and tree helpers. Server only. |
| `pzzadocs/ui` | Layout and page components: `RootProvider`, `DocsLayout`, `DocsPage`, `Sidebar`, `TOC`, `Search`, `Banner`, theme controls and more |
| `pzzadocs/mdx` | The MDX components, for use outside compiled pages or to override defaults |
| `pzzadocs/styles.css` | The framework stylesheet |
| `pzzadocs/math.css` | KaTeX styles and fonts for math |

The source returned by `createSource` provides `getPage`, `getPages`, `getPageTree`, `getNeighbours`, `getSearchIndex`, `getMarkdown`, `getLlmsTxt`, `getLlmsFullTxt` and `getSuggestions`.

## Built with PzzaDocs

<table>
<tr>
<td width="50%" valign="top">
<a href="https://astreus.pzza.works/docs"><img src="assets/showcase/astreus.jpg" alt="Astreus AI docs" width="100%" /></a>
<br />
<a href="https://astreus.pzza.works/docs"><b>Astreus AI</b></a> - TypeScript framework for building agents
</td>
<td width="50%" valign="top">
<a href="https://forgetless.pzza.works/docs"><img src="assets/showcase/forgetless.jpg" alt="Forgetless docs" width="100%" /></a>
<br />
<a href="https://forgetless.pzza.works/docs"><b>Forgetless</b></a> - Rust library that fits LLM context into a token budget
</td>
</tr>
<tr>
<td width="50%" valign="top">
<a href="https://code.pzza.works/docs"><img src="assets/showcase/pzzacode.jpg" alt="PzzaCode docs" width="100%" /></a>
<br />
<a href="https://code.pzza.works/docs"><b>PzzaCode</b></a> - Desktop app for running coding agent sessions side by side
</td>
<td width="50%" valign="top">
<a href="https://verora.pzza.works/docs"><img src="assets/showcase/verora.jpg" alt="Verora Protocol docs" width="100%" /></a>
<br />
<a href="https://verora.pzza.works/docs"><b>Verora Protocol</b></a> - Decentralized agent oracle protocol
</td>
</tr>
</table>

More on the [showcase page](https://docs.pzza.works/showcase).

## Documentation

- [Documentation](https://docs.pzza.works)
- [Installation](https://docs.pzza.works/getting-started/installation)
- [Writing content](https://docs.pzza.works/guides/content)
- [Theming](https://docs.pzza.works/guides/theming)
- [Changelog](CHANGELOG.md)

## Development

```bash
git clone https://github.com/pzzaworks/pzza-docs.git
cd pzza-docs
npm install
```

| Command | What it does |
| --- | --- |
| `npm run build` | Builds the package into `dist/` with tsup |
| `npm run dev` | Rebuilds on change |
| `npm run typecheck` | Type-checks the sources and the tests |
| `npm run lint` | Runs ESLint on `src/` and `test/` |
| `npm test` | Runs the tests in `test/` with Node's built-in test runner |

The tests run the TypeScript sources directly through Node's type stripping and module hooks, so use a current Node.js release for them.

## Related

- [create-pzzadocs](https://github.com/pzzaworks/create-pzzadocs) - scaffolds a new Next.js docs site with PzzaDocs

## Community

Questions and ideas are welcome in [GitHub Discussions](https://github.com/pzzaworks/pzza-docs/discussions). Report bugs in [Issues](https://github.com/pzzaworks/pzza-docs/issues). Report security vulnerabilities privately through [GitHub's vulnerability reporting](https://github.com/pzzaworks/pzza-docs/security/advisories/new), never in public issues.

## Contributing

Contributions are welcome. Read the [contributing guide](https://github.com/pzzaworks/.github/blob/main/CONTRIBUTING.md) and open an issue or a discussion first for larger changes. Before sending a pull request, run `npm run typecheck`, `npm run lint`, `npm test` and `npm run build`, and add an entry to [CHANGELOG.md](CHANGELOG.md) for user-facing changes.

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

Made by [pzzaworks](https://pzza.works).
