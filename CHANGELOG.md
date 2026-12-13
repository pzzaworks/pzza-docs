# Changelog

All notable changes to the `pzzadocs` package. Versions follow [Semantic Versioning](https://semver.org/), and the dates are the npm publish dates (UTC).

## 0.1.9 - 2026-12-13

### Changed

- In production (`next build` and `next start`) the content folder is read once per process instead of on every page lookup, so build time grows linearly with the page count. Content edits on a running production server need a restart or a new deploy; development still picks them up at once.
- `DocsPage` derives breadcrumbs and previous and next links on the server when it gets a `url`, so the page tree is no longer serialized into every page's payload.

## 0.1.8 - 2026-12-11

### Added

- `footer.poweredBy` config option and `DocsPage` `poweredBy` prop to hide the "Powered by PzzaDocs" footer link. It stays visible by default.
- `engines` field declaring Node.js 22.12.0 or newer, the minimum required by the bundled Mermaid release.
- npm keywords for search, diagrams, math and `llms.txt`.

### Changed

- The mobile navigation drawer animates out when it closes, and its toggle icon crossfades between the open and close states.
- The npm description now reads "MDX documentation framework for Next.js".
- The README logo has a light and a dark variant so it reads on both GitHub themes.

## 0.1.7 - 2026-11-20

### Changed

- Mermaid 12.3.0, which brings patched DOMPurify and KaTeX releases. Mermaid 12.3.0 requires Node.js 22.12.0 or newer.

### Fixed

- Only configured locales reach the filesystem, so a route parameter such as `../secret` can no longer read Markdown outside the content directory.
- Custom heading ids are reserved before generated ones, and `llms.txt` Markdown anchors use the rendered ids.
- Page URLs are encoded, index pages listed through `"..."` in `meta.json` are kept, and hidden pages are skipped in previous and next links.
- The compile cache is keyed on the file modification time, so edited pages recompile even when `lastModified` comes from git.
- `lastModified: false` is honoured, and MDX base URLs are built with `pathToFileURL`.
- Page action labels no longer go stale, the search error message clears once a retried index load succeeds, and a code fence language such as `constructor` no longer resolves to an `Object.prototype` member.
- Standalone Next.js builds include only the content folder instead of tracing the whole consuming project.
- Theme values have `<` and `>` stripped so a value cannot close the inline style element.

## 0.1.6 - 2026-10-11

### Fixed

- The viewport stays the scroll container on docs pages. Sites that clipped horizontal overflow on both `html` and `body` made `body` the scroller, so the sticky header, sidebar and table of contents scrolled away.

## 0.1.5 - 2026-10-11

### Fixed

- A route group with an index page stays a plain sidebar label instead of becoming a link that was marked active alongside its index page.

## 0.1.4 - 2026-10-11

### Added

- `showRoots` prop on `Sidebar`.

### Changed

- The sidebar root switcher is hidden when the header has nav links, since the tabs already switch between sections.

## 0.1.3 - 2026-10-11

### Added

- `LocaleSwitcher`, a header locale menu with link or callback entries, keyboard navigation and a check on the active locale.
- `selectLanguage` UI label for the switcher's accessible name.
- `homeUrl` config option so the logo can link to a localized home page.

## 0.1.2 - 2026-10-11

### Added

- Directory locale strategy: `contentDir/<locale>` overlays the default locale file by file, so untranslated pages fall back to the source language.
- `localePrefix` config option so page URLs can carry the locale segment.
- Translatable UI strings through `UiLabels`, `DEFAULT_LABELS`, `resolveLabels` and the `translations` config, delivered to client components through `RootProvider` and to server-rendered parts through `DocsLayout` and `DocsPage` props.

### Changed

- The last-modified date is formatted with the page locale.

## 0.1.1 - 2026-10-11

### Added

- Author metadata pointing to the pzza.works website.

## 0.1.0 - 2026-10-11

### Added

- First release: file-based MDX and Markdown content with frontmatter and `meta.json` ordering, `createSource`, `DocsLayout`, `DocsPage`, `RootProvider`, client-side search with a command palette, dual-theme code highlighting, built-in MDX components, CSS token theming and `llms.txt` outputs.
- Mermaid fences rendered as theme-aware diagrams that load the library on demand.
- TeX math rendered at compile time with KaTeX, configured through the `math` section, with the stylesheet and fonts published as `pzzadocs/math.css`.
- Tinted colour presets (`ocean`, `dusk`, `forest`, `ember`, `rose`), the `accent` and `accentForeground` tokens, and the `ThemePresetPicker` client component.
