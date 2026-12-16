---
paths:
  - "src/scripts/**"
  - "src/components/**"
  - "src/layouts/**"
  - "src/pages/**/*.astro"
---

# Client scripts

Reference: docs/spec.md §6. The behaviour is checked by `tests/e2e/browsers/` (four browsers, any page) and `tests/golden/browsers/` (four browsers, the frozen posts); `tests/build/client-js.spec.ts` holds the JavaScript the site ships to a byte budget.

- Client JS covers only the docs/spec.md §6 behaviours. Keep it small: `tests/build/client-js.spec.ts` fails over its byte budget, and a script that needs more raises the budget on purpose.
- Production runs with `script-src 'self'` and Trusted Types set to `'none'`. No inline scripts except the JSON-LD data block. Never use `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `eval`, `new Function` or string timers (ESLint enforces it); use `textContent`, `createElement`, attributes and CSS keyed on data attributes.
- Scripts find their elements through `data-*` hooks (`data-theme-toggle`, `data-toc-link`), never through styling classes. Values they need come from the markup the same way.
- theme.js stays plain browser JS without imports (with `// @ts-check` and JSDoc types). BaseHead loads it through a `?url` import as a render-blocking classic script, first in `<head>`. It owns `<html data-theme>` and the only `<meta name="theme-color">`; `window.FVTheme` is typed in `src/env.d.ts`.
- Icon-only buttons use `IconButton.astro`, which requires a `label` and renders `type="button"`.
- Copy with `copyText` and report with `showCopyResult` (`src/scripts/clipboard.ts`), into the `role="status"` region that is in the HTML from the start (states and texts in docs/spec.md §6).
- External links open in a new tab with `rel="noopener noreferrer"` and a visually hidden "(opens in new tab)".
- Route paths and the ids the page owns come from `src/site.ts` (`ROUTES`, `PAGE_IDS`), not literals.
