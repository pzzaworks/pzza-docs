<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/pzzadocs.svg" />
    <img src="assets/pzzadocs-ink.svg" alt="PzzaDocs" width="80" />
  </picture>
</p>

Customizable MDX documentation framework for Next.js. Drop a folder of MDX files into your app and get a complete docs site with sidebar, search, theming, and LLM-ready outputs.

<p align="center">
  <img src="assets/screenshot.png" alt="PzzaDocs in light and dark mode: sidebar, code block with diff markers, Mermaid diagram and the search palette" width="100%" />
</p>

[![npm version](https://img.shields.io/npm/v/pzzadocs.svg)](https://www.npmjs.com/package/pzzadocs)
[![Node.js Version](https://img.shields.io/badge/node-%3E%3D22.12.0-brightgreen)](https://nodejs.org/)
[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js&logoColor=white)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

## Getting Started

### New project

Scaffold a Next.js site with PzzaDocs, starter content, search, and `llms.txt` routes already wired up:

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

## Basic Usage

```ts
// docs.config.ts
import { defineConfig } from "pzzadocs";

export default defineConfig({
  title: "My Docs",
  baseUrl: "/docs",
  nav: { links: [{ text: "Overview", href: "/docs" }] },
});
```

```tsx
// app/docs/[[...slug]]/page.tsx
import { notFound } from "next/navigation";
import { createSource } from "pzzadocs";
import { DocsBody, DocsPage, DocsTitle } from "pzzadocs/ui";
import config from "@/docs.config";

const source = createSource(config);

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

Write content in `content/docs/*.mdx`, order it with `meta.json`, and import `pzzadocs/styles.css` (and `pzzadocs/math.css` for formulas) once in your root layout.

## Core Features

- **File-based Content**: MDX and Markdown pages with frontmatter, `meta.json` ordering, route groups, root folders, and locales
- **Built-in Components**: Callout, Tabs, Steps, Cards, Accordion, Type Table, Files, Banner, and Image Zoom available in every page
- **Code Blocks**: Dual light and dark highlighting, line numbers, highlight and diff markers, tabbed fences, and package manager tabs
- **Diagrams and Math**: Mermaid fences render as theme-aware diagrams and TeX math renders with KaTeX
- **Search**: Structured client-side index over pages, headings, and paragraphs with a command palette
- **Theming**: Plain CSS tokens with presets, density, fonts, and radius configured from one object, no utility framework required
- **Localization**: Suffix or per-directory locale files with fallback, locale-prefixed URLs, and translatable UI strings
- **LLM Outputs**: `llms.txt`, `llms-full.txt`, per-page Markdown, and copy or open-in-assistant page actions
- **Server-first**: React Server Components, runtime MDX compilation with caching, static generation ready

## Built with PzzaDocs

<table>
<tr>
<td width="50%" valign="top">
<a href="https://astreus.org/docs"><img src="assets/showcase/astreus.jpg" alt="Astreus AI docs" width="100%" /></a>
<br />
<a href="https://astreus.org/docs"><b>Astreus AI</b></a> - TypeScript framework for building agents
</td>
<td width="50%" valign="top">
<a href="https://forgetless.org/docs"><img src="assets/showcase/forgetless.jpg" alt="Forgetless docs" width="100%" /></a>
<br />
<a href="https://forgetless.org/docs"><b>Forgetless</b></a> - Rust library that fits LLM context into a token budget
</td>
</tr>
<tr>
<td width="50%" valign="top">
<a href="https://code.pzza.works/docs"><img src="assets/showcase/pzzacode.jpg" alt="PzzaCode docs" width="100%" /></a>
<br />
<a href="https://code.pzza.works/docs"><b>PzzaCode</b></a> - Desktop app for running coding agent sessions side by side
</td>
<td width="50%" valign="top">
<a href="https://veroraprotocol.com/docs"><img src="assets/showcase/verora.jpg" alt="Verora Protocol docs" width="100%" /></a>
<br />
<a href="https://veroraprotocol.com/docs"><b>Verora Protocol</b></a> - Decentralized agent oracle protocol
</td>
</tr>
</table>

More on the [showcase page](https://docs.pzza.works/showcase).

## Documentation

For detailed documentation and guides, visit:
- [Official Documentation](https://docs.pzza.works)
- [Theming](https://docs.pzza.works/guides/theming)
- [Writing Content](https://docs.pzza.works/guides/content)

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Contact

pzzaworks - [https://pzza.works](https://pzza.works)

Project Link: [https://github.com/pzzaworks/pzza-docs](https://github.com/pzzaworks/pzza-docs)
