# francescovezzi.com: what the site is and does

The behaviour, content model and non-visual requirements of the site. It is the written form of what the code does: the tests in `tests/` check it, and `docs/testing.md` says which test guards what. Copy is final: don't rewrite it.

The sections are numbered §4 to §8 and §12, with gaps, because comments in `src/` and `tests/` cite them by number. Keep the numbers when you add or move text.

Site constants (name, URL, email, profiles, job title, feed description, language, routes, reserved ids, social image size) live in `src/site.ts`.

## §4 Content

Posts are Markdown files in `src/content/writing/`. `docs/testing.md` says how to add, rename or delete one.

### Frontmatter

Validated by `src/lib/content/frontmatter.ts` (through `src/content.config.ts`). An unknown key fails the build, so a typo can't silently drop a field. Text is trimmed.

| Key | Meaning |
| --- | --- |
| `title` | The post's h1, its `<title>` (with the site name), its list rows. At most 42 characters, so the `<title>` stays within the 60 search results show, and only characters Lora has (Latin letters and common punctuation: the link-preview card is set in it) |
| `date` | `YYYY-MM-DD`, as an unquoted YAML date or a quoted string; nothing a time zone could shift (`src/lib/day.ts`) |
| `updated` (optional) | `YYYY-MM-DD`, later than `date`: the day of the last substantive change, never a typo, a style change or a redeploy (a date bumped to look fresh is a signal search engines learn to ignore). The post page shows it (`Published …`, `Updated …`), and it is BlogPosting `dateModified`, `article:modified_time`, the post's sitemap `lastmod` and the feed's `lastBuildDate` (§7). Lists, order, the feed's `pubDate` and the link-preview cards use `date` only |
| `toc` (optional) | `true` for "On this page" in the right track (§6); left out or `false`, the post has none, and from 1024px its title block and column are centred in the frame instead (§5, PostColumn). `true` with no `##` section fails the build |
| `draft` (optional) | `true` keeps the post out of the built site (pages, lists, links, feed, sitemap). `pnpm dev` shows it |
| `related` (optional) | Up to two slugs of other posts, which "Keep reading" suggests first, in this order (§5) |
| `excerpt` | List rows, the post's lead, the meta description, the feed's description. At most 160 characters, what search results show of a description |
| `cover` (optional) | `src` (`"../../assets/covers/<slug>.jpg"`), `alt` (describes the image; `""` when the caption says it all, and then `caption` is required; never a copy of the caption) and `caption` |

Both limits are in the schema, so the build and `pnpm dev` refuse a longer one (a draft too), saying how many characters to cut. Why these numbers: `docs/decisions.md`.

The slug is the file name without `.md`. It is the URL (`/writing/<slug>/`) and the feed's guid, so it never changes once published: a rename or a deletion needs a redirect in `public/_redirects`.

### Rules across posts

`src/lib/content/rules.ts`, run by `getPosts()` (`src/lib/collection.ts`) in every build. All problems are listed at once, each naming its file.

- The file name is a slug: lowercase words joined by single hyphens.
- A post that isn't a draft isn't dated in the future (a day ahead passes, for an author east of UTC); the same for `updated`.
- Titles are unique, whatever the case or spacing.
- Each slug in `related` is another post's, and a post that isn't a draft names no draft. (The schema refuses a third slug, or one listed twice.)
- A cover is a landscape image at least 1600×1000 and 16:9 or wider (so 1778×1000 is the smallest 16:9 one): the page crops it to 16:9 on phones and 21:9 on wide screens, and the structured data lists 16:9, 4:3 and square crops of it (§7), which are never upscaled.
- A figure's image is at least 640px wide, the width of the column it fills, so it is never stretched (§8 has the widths it is served at). One 1280px wide, twice the column, is also sharp on a high-density screen; a narrower one is a little soft there. Only the width is checked: a figure may be any height, and a tall one is as tall as its ratio.
- A post's file name is also the name of its link-preview card (§7), so it can't be `home`, `writing` or `about`, which are the pages' cards. The build says so.

### Body syntax → HTML

What the build refuses is fixed by `tests/unit/post-markdown.spec.ts`, and what the page and its scripts rely on in the markup (the ids, the `data-copy-*` hooks, the roles); `src/styles/prose.css` styles it. Add a new block to the golden fixture `kitchen-sink.md`, which shows each block at its edges, so the screenshots and the accessibility and overflow checks cover it (`docs/testing.md`).

| Block | Markdown | HTML |
| --- | --- | --- |
| paragraph | text | `<p>` |
| section | `## …` · `### …` | `div.fv-anchor-h.fv-h2` (`.fv-h3`) › `h2[id][tabindex=-1]` (h3 gets no tabindex), then `span.fv-anchor-glue` › nbsp + `a.fv-anchor.fv-hit44` (link icon + check icon) |
| list | `- item` | `ul[role=list] > li` |
| pull quote | `:::pullquote` … `:::` | `p.fv-pullquote`, not `<blockquote>`: it's the author's own line. One or two lines: a longer aside is a paragraph, practical side information a note |
| figure | `:::figure{src="…" alt="…"}` + caption + `:::` | `figure.fv-figure` › `img` (+ `figcaption` with the caption's inline Markdown: emphasis, code and links). See **Figures** below |
| note | `:::note` … `:::` | `div.fv-note` › `strong.fv-note-label` "Note" + the content. Not `<aside>`: no extra landmark |
| code | ` ```py title="gae.py" ` | `div.fv-code` › `div.fv-code-bar` (`span.fv-code-title` if titled + Copy button) + `pre.fv-code-scroll[tabindex=0][role=region][aria-label]` › `code` |
| link · code | `[…](…)` · `` `…` `` | `a.fv-link` / plain `<code>`. A link to another site (an address starting `http://`, `https://` or `//`) also gets `target="_blank"`, `rel="noopener noreferrer"` and a visually hidden " (opens in new tab)" last inside it, as **ExternalLink** does (§5) |

Only these are designed. The build fails, naming file, line and column, on:

- `#` (a post's title is its only h1) and `####` or deeper; a `###` before any `##`;
- tables, ordered and task lists, loose lists, nested content in a list item, blockquotes, images written as `![](…)` (a picture is a `:::figure`), footnotes, raw HTML, horizontal rules, strikethrough;
- any other directive (Sätteri drops them silently), including a stray `:word` in prose: write `10\:30`;
- a `:::figure` that is not as **Figures** says below;
- a code block without a language or with options other than a title;
- a link to the site's own domain by its full address: write `/about/`;
- a link to another site inside a heading: the heading's text is also its "On this page" entry, which would read "(opens in new tab)". Put the link in the paragraph below.

Ask before using anything else: it needs design first.

### Figures

A picture in the text is a `:::figure` block: its image and alt text as attributes, its caption, if it has one, inside.

```text
:::figure{src="../../assets/posts/<slug>/jump.png" alt="What the picture shows"}
**Figure 1.** The caption, which may have *emphasis*, `code` and [links](/about/).
:::
```

- **`src`** is the image's path from the post, to a JPEG, PNG, WebP or AVIF file in `src/assets/posts/<slug>/` (beside the covers' `src/assets/covers/`; the fixture site keeps its own next to its posts). The build refuses a path to another site or from the site's root, a file name with anything but lowercase letters, digits, `-`, `_` and `.`, a file that isn't there, and a file the build doesn't take as a figure's image: another format (GIF and SVG aren't designed) or one outside that folder. A picture in that folder that no published post names (a draft's, one a deleted post left) is not in the built site. Name the folder after the post: a deleted post takes it with it.
- **`alt`** describes what the picture shows, for someone who can't see it, and is on one line with the other attributes (a long alt may run over lines only inside its quotes; a double quote in it ends it, so use ' or “ ”). `alt=""` is for a picture the caption says it all about, and then the caption is required.
- **The caption** is one paragraph, optional, left as the author wrote it (`**Figure 1.**` is a habit, not a rule: nothing numbers figures).
- **The look**: the picture is as wide as the reading column and as tall as its ratio makes it, on `--paper` (white in both appearances, so a transparent figure can be read in the dark one), with a one-pixel edge and `--r-md` corners. The caption is the cover's: `--t-4`, `--muted`, at most a line of text wide, `--s-3` under the picture. The figure has the margin a code block has (`--s-7`), and takes the gap of its heading when it follows one. On paper it doesn't split across pages.
- Its size is in the rules across posts (§4), how it is served in §8 and its place in the feed in §7.

### Pipeline

`src/lib/markdown/`, one module per job, plugins for Sätteri (remark and rehype don't run): `features` (parsing options shared by the site and the feed), `syntax-guard`, `blocks` (`:::note`, `:::pullquote`, `:::figure`), `site-chrome` (heading links, the code bar, list roles, the new tab of a link to another site, how a figure's image is delivered; site only), `site` (what `astro.config.ts` uses), `feed` (plain HTML for RSS), with `code`, `errors`, `figure` (what a `:::figure` may say), `hast`, `icons` and `links` as helpers.

- Heading ids use github-slugger (Astro's default), from `satteriHeadingIdsPlugin()`, which runs before `site-chrome`.
- The page owns the ids in `PAGE_IDS` (`src/site.ts`): the build fails if a heading would take one, or has no letters or digits to make an id from.
- "On this page" is the depth-2 headings of `render(entry)`, for a post with `toc: true`.
- Code blocks are monochrome: `markdown.syntaxHighlight: false`.

### Derived values

`src/lib/posts.ts`, pure functions.

- **dateLabel** `Jun 4, 2026`: `en-US`, short month, in UTC, for `date` and for `updated`. `<time datetime>` is the ISO day. There is no reading time: a post shows its date and nothing else about its length.
- **Order**: newest first by `date`, then by slug.
- **Keep reading**: 2 other posts, those `related` names first, in its order, then the newest of the rest. With no other post, only the "All writing" link.

`tests/golden/expected.ts` is the table of expected values for the frozen fixture posts: golden tests check it on the rendered pages.

## §5 Components

The same markup repeats across pages: each pattern is one component.

**Spacing contract**: a component never sets a margin on its own outer edge. The page owns the space between blocks: section padding, a margin on its own elements, or a `margin-top` it passes to the component that follows through a `class` prop.

- **BaseLayout** renders the head (§7), the skip link (`.skip-link` → `#main`), `SiteHeader`, `<main id="main" tabindex="-1">` and `SiteFooter`. A scene (`scene="night"`, which only the 404 is) sets `<html data-scene="night">`, which swaps every colour token for the night palette in both appearances (`tokens.css`, screen only), and has neither header nor footer.
- **SiteHeader**: a strip of sky. The header is `--bg-alt`, the footer's colour, with the footer's cloud bank mirrored left to right and hanging from its bottom edge into `--page-top` (**CloudBank**, shared with the footer; at most 34px), and, in the dark appearance from 821px, six still stars in the band's middle (decoration, hidden from assistive technology; nothing moves). In it: the wordmark, "FrancescoVezzi", one word in Nunito 800 and `--accent-ink`, the header's only clay, with a hidden space that keeps its accessible name "Francesco Vezzi"; the Writing and About links; and the appearance button, a sun that turns into a moon with the theme. The pages are `--text` at rest and stay `--text` under a pointer, which draws a 2px `--accent-ink` underline, 6px below, as a title does (§6.5); the line appears on hover only, never at rest, so forced-colours mode doesn't underline every page. The page you are on has `aria-current="page"` and a 2px `--text` underline, 6px below (a mark and not a colour, so the cue doesn't rely on hue), and doesn't react to a hover. A post marks Writing `aria-current="true"`, underlined the same way, and it still hovers (its line turns `--accent-ink`), since it leads back to the index. The wordmark, which is marked on Home, is never underlined. The appearance button shows its chip while it is pressed and not under a pointer: its glyph's turn is the feedback. The 404 marks nothing. Why: docs/decisions.md, "The header underlines the page you are on".
- **PageTitle**: an h1 and an optional lead (Post's, `26.5em` wide, so it breaks at the same words at every width; a centred lead balances its lines instead) and, with no lead, About's h1. On a post with no TOC both are centred from 1024px (PostColumn, below). Home and Writing have no PageTitle: their h1 is the page's one line, set by **IntroTitle** (Lora 400 at `--d-intro`, one tone, in the list's column). Home opens with a greeting, "Hello, world!", above it, in Lora 500 italic. The h1 opens with the name, "I’m Francesco. I love automating things, from software to robots, and training agents.", so the page's main heading says who this is; the Writing list below says what the site is.
- **ExternalLink**: a link to another site, in running text. It is drawn like a link in a post (`--accent-ink`, a 1px underline in `--link-underline` that takes the text's colour on hover), opens in a new tab with `rel="noopener noreferrer"` and a visually hidden " (opens in new tab)" after its text, and on paper is followed by its address. About's intro uses it; a post's links to other sites get the same three things from the Markdown pipeline (§4).
- **PostList**: rows in a `<ul role="list">` capped at `--measure-prose`, with no rules between them, in one of three variants. `full` (Home, the three newest posts, titles as h3): the title (Google Sans 700 at `--d-list`), the excerpt and "Read more", with no date, since Home greets and Writing is the archive; the title is the row's one link for a keyboard and a screen reader, and "Read more" repeats it for a pointer and a finger (`aria-hidden`, `tabindex="-1"`), its arrow fading in on a row's hover or on the title's keyboard focus (always shown on touch). `index` (Writing, every post, titles as h2): the title (600 at `--d-5`) with its date inline after it, then the excerpt, the title link stretched over the row so each row is one link and one tap target. `compact` (Keep reading, as h3): the title (700 at `--d-5`) and the excerpt, as `index` does, with no date, since the byline is a post page's only date; rows `--s-8` apart, and the title link stretched over the row, so each row is one link and one tap target, as Writing's. With no posts the list renders nothing, never an empty `<ul>`: Home leaves out its whole writing section, and Writing keeps its h1.
- **PostDate**: a day as a `<time datetime>` with its label (`Jun 4, 2026`), the one markup for every date a page shows: a list row's, the byline's.
- **PostMeta**: one date is a bare `<time datetime>`. On the post page, a post with `updated` shows two, each labelled and with no separator: `Published Jun 4, 2026` and `Updated Oct 12, 2026` (label, no-break space, `<time>`), wrapping to two lines on a narrow phone. On a post with no TOC the dates are centred with the title, from 1024px. Lists show the publication date only.
- **Star**: one star of a night sky, round or a four-point sparkle (`--sparkle`, `tokens.css`). The header's, the footer's and the 404's skies are made of them, each placing its stars by their order in it.
- **ListHeader**: a small h2 label in clay capitals ("Writing" on Home, "Keep reading" under a post). **PillLink**: every "All writing", a clay pill with an arrow, the way on from a list.
- **SiteFooter**: a bank of seven clouds on its top edge (**CloudBank**, the header's too), a line ("Questions, ideas, or just want to say hi? I’d love to hear from you."), one row of Email · GitHub · LinkedIn with an icon each (the profiles open in a new tab, say so, and carry `rel="me"`), and a last line, © · RSS feed · Open source :). "Open source" is a quiet link like the feed, in a new tab like the profiles, to `SITE.repo` (the site's repository); its smile is in the link's own colour and hidden from assistive technology, so the link's name is "Open source (opens in new tab)". Under 600px the © has the line to itself and "RSS feed · Open source :)" sit together under it. The TV stands on a cloud at the right end of that line (its first line, on a phone), under seven stars (four under 600px) in the empty gap above it, which no text can enter. All of that is decoration, hidden from assistive technology. The footer ships no script and has no copy button (docs/decisions.md). **TvMark** is the TV as inline SVG, shared by the footer and the 404. Its drawing is `src/lib/mark/`'s: `tv.ts` holds every number, and the "fv" is an outline kept there (`lettersPath`), so no page needs a font for it. The link-preview cards and the app icons (§7) are drawn from the same SVG.
- **404** is a scene of its own, not the site frame: no header, no footer, no PageTitle. `<html data-scene="night">` gives it the link-preview cards' night sky in both appearances (screen only). It fills the screen (`min-height: 100svh`) under ten stars, and splits the height the scene doesn't need 1 : 2 above and below it, so the scene sits about a third of the way down, not at the middle (a short phone has none to split). A TV (150px, upright and at rest: it never moves) hangs above the h1 "Not Found", `--drop` below it, with a beam of light behind the h1, sized in its em: 44px wide at the TV, 0.6em past each side of the h1, closed by a half-ellipse. One link, "Go back home", with a ↖ arrow, in `--accent-ink`, brightening in place under a pointer (the same clay, lighter: `--accent-ink-lit`), `clamp(--s-8, 8svh, --s-10)` under the h1, where the beam's light ends. The page has no script of its own (the head's theme script is every page's). In print it is the message alone.
- **About** is static markup, and the page is a `.fv-frame` (with `--page-top` and `--page-bottom`) around a grid of two cells: the copy, and the portrait. The copy is the title block (the h1 and four paragraphs of running text: who the author is, where they work and what they studied, and life outside work), with no frame of its own: it sits inside the page's `.fv-frame`, which sets the gutters. Four words in the paragraphs are links to other sites (Lab0, the Stellantis demo, and the thesis' paper and code), each an **ExternalLink**.
  - **One column** (under 1024px, unless the window is short, and always on paper): the portrait first (`--s-8` above the title), leading-aligned and `clamp(144px, min(30vw, 30svh), 200px)` wide: 144px on a phone, up to 200px on a tablet. The `svh` term holds it at 144px in a window just over 480px high; a browser without `svh` keeps 144px.
  - **Two columns** (a screen layout: a sheet turned sideways prints one column): from 1024px, and from 600px in a window under 480px high, which is a phone on its side. The post frame's reading column and a track beside it, `minmax(0, --measure-prose) minmax(track, 1fr)`, `--s-9` apart (the post frame's own gap is `--s-10`, docs/decisions.md), where the track is at least 144px in a short window and 208px from 1024px and 480px high. All the text is in the reading column; the portrait is in the right track, with its right edge on the frame: 144px in a short window, however wide (from about 950px wide, a short desktop window, the track is wider than the face, which keeps the frame's right edge; a phone on its side, 932px at most, has a track exactly as wide as the face), and in a window 480px high or more it fills the track, 208px at 1024px, growing to 312px at 1128px. It is beside the copy, not in its rows, and its top sits on the h1's cap height (0.2 × `--d-1` below the line box). The title and the whole portrait are on the first screen of a phone on its side. Under 600px wide the page stays one column even when short (568×320, the first iPhone SE), and the title is below the first screen there. The DOM order is the copy first, so the h1 comes first for assistive tech; the image takes no focus, so moving it moves none.
  - **The intro** is four paragraphs of running text (`.fv-read`: `--t-read`, `--prose`, capped at `--measure-text`), `--s-6` apart and `--s-4` under the h1. They are not a deck: on About they are the content.
- **PostColumn** is the frame of every block of a post page, and the post chooses its layout from 1024px (a screen layout: on paper every post is one column). A post with `toc: true` has the site frame's two tracks, as About does: the text in the left column, aligned with the wordmark, and "On this page" in the right track. A post without it has no right track, so the whole column (title, lead, dates, text and Keep reading) sits in the middle of the frame, under the frame-wide cover, and the title block centres its text: the h1, the lead and the dates are centred, the lead balancing its lines (`text-wrap: balance`) so a centred two-liner doesn't end on a stub. The text, the cover's caption and Keep reading stay left-aligned. Below 1024px every post is one reading column on the wordmark's edge, with a TOC or without: a phone's column already fills the screen, so only the text would centre, and there is no room for a side TOC. Why: docs/decisions.md, “A post without ‘On this page’ is centred, from 1024px”.
- **Toc** has two forms from one list of sections (`TocList`): "Contents", a `<details>` under the post meta (a line of text; the open list is a `--bg-alt` panel, like a note), and the sticky column "On this page" (§6).
- **PostBody** is the post's text with its prose styles, its copy script and status region; **KeepReading** closes the post (the post has no author box: the wordmark and the nav say who wrote it, and the BlogPosting `author` says it to search engines); **PostCover** is the cover figure.
- The post body is Markdown, not components (§4).

## §6 Behaviour: the only client JS

Plain `<script>` modules (Astro bundles them) and no UI-framework islands. Hover styles exist only under `@media (hover: hover)`; `:active` styles apply everywhere, touch included. Every `<button>` is `type="button"`.

1. **Appearance** (`src/scripts/theme.js`)
   - Sets `data-theme` on `<html>` before first paint, and creates the one `<meta name="theme-color">`. Its value is the header's band, `--bg-alt` as hex (`#F4F2ED` light, `#1A1714` dark), so the browser's bar continues it; the 404, which has no header, takes its night sky (`#18182D`). `site.webmanifest`'s `theme_color` is the light one.
   - With no saved choice, it follows the OS live. The header button calls `FVTheme.toggle()`; toggling back to the OS value clears `localStorage['fv-theme']`. Without storage, the choice is kept until the page unloads. A choice made in another tab, or on another page while this one sat in the back/forward cache, shows at once. The page cross-fades to the new theme in one View Transition (instantly under Reduce Motion or where unsupported).
   - The button's `aria-label` and `title` read "Switch to dark appearance" or "Switch to light appearance", set from `FVTheme.get()` on load and from `FVTheme.subscribe()`.
2. **Copy**: the code Copy button and the heading link.
   - Each control holds both states in its markup (`.fv-copy-idle` / `.fv-copy-done`). On success the script sets `data-copied="true"` for 1.8 s.
   - The code button copies its block's `code.textContent`.
   - The result is announced in a visually hidden `role="status"` that is in the HTML from the start, cleared before each message so a repeat is announced again:
     - code: "Code copied to clipboard" / "Couldn’t copy — select the code instead"
     - heading: "Link to section copied" / "Section link is in the address bar"
3. **Heading links**: a plain click calls `history.replaceState` to `#id` (no jump, no history entry), then copies `location.href`. Modified clicks fall through. The icon shows on heading hover or focus where hover exists; on touch it is always visible.
4. **On this page** (`src/scripts/toc.ts`), only when a post has `toc: true`.
   - From 1024px a sticky right column at `--anchor-top`, "On this page": rows in `--faint`, 32px tall with a mouse or a trackpad and 44px on touch, the section being read in `--accent-ink` (a change of hue, not darkness) and a hover in `--text`. Below it a collapsed `<details>`, "Contents", under the post meta, its rows at least 44px.
   - The disclosure is a tinted rounded box that eases open where the browser can animate to `height: auto`.
   - Scroll-spy: the active item is the last h2 whose top is at or above max(120px, 25% of the viewport height), with `aria-current="location"`. At the end of the page the h2s below that line can't reach it: one a click marked stays marked, and otherwise the last h2 is active.
   - Click: smooth-scroll (instant under reduced motion) to the heading's scroll margin line, `replaceState`, then focus the heading. The spy pauses until `scrollend`, with a 1.2 s fallback.
5. **Clickable rows and hover**:
   - On Writing and in Keep reading the title link's `::after` covers the row, and the focus ring goes around the whole row. On Home only the title (and "Read more") is the link. Pressed, on every device, the title dims to 0.6.
   - A title stays `--text` under a pointer, and a 2px `--accent-ink` underline appears at `--underline-offset`: anywhere on a Writing or a Keep reading row, on the title alone on Home. The underline is always there and transparent at rest, so only its colour fades (`--dur-base`) and nothing shifts; it is written as `text-decoration-line`, `-thickness` and `-color`, never the `underline 2px` shorthand, which Safari before 26.2 drops whole.
   - "Read more" (Home) turns `--accent-ink` on its own hover instead, with no underline.
   - The header's pages answer as a title does: they stay `--text` and a 2px `--accent-ink` underline appears (§5, SiteHeader).
   - Titles, text and the header's pages underline; the footer's links and actions change colour (docs/decisions.md).

Script locations: the header's `ThemeToggle`, `PostBody` (`src/scripts/post-copy.ts`: code Copy and heading links) and `Toc` (`src/scripts/toc.ts`), with helpers in `src/scripts/anchors.ts` and `clipboard.ts`. The footer © year is the build year, rendered statically.

Kept as built: 44px hit targets (`--hit`, `.fv-hit44`), the skip link, the `--ring` focus ring, reduced-motion handling, "(opens in new tab)" on external links. Every text/background pair passes WCAG 2.2 AA in both themes; the lowest is `--faint` on `--bg-alt`, at 4.94:1 in light. Re-check if a colour token moves.

## §7 Head, SEO, feeds

| Page | `<title>` | description | og:type | og:image key | JSON-LD | header `active` |
| --- | --- | --- | --- | --- | --- | --- |
| Home | `Francesco Vezzi · ML & Physical AI Engineer` | set | `website` | `home` | WebSite + Person | `home` |
| Writing | `Writing · Francesco Vezzi` | set | `website` | `writing` | none | `writing` |
| About | `About · Francesco Vezzi` | set | `profile` | `about` | ProfilePage | `about` |
| Post | `<post title> · Francesco Vezzi` | `excerpt` | `article` + `article:published_time` + `article:modified_time` | slug | BlogPosting | `post` |
| 404 | `Page not found · Francesco Vezzi` | none | none | none | none | none |

- **Every page**: `<html lang="en" translate="no">`, `<meta charset>`, the viewport (`width=device-width, initial-scale=1, viewport-fit=cover`), theme.js, `<meta name="google" content="notranslate">`, `<meta name="darkreader-lock">`, `<meta name="build" content={WORKERS_CI_COMMIT_SHA ?? "local"}>` (`production.yaml` polls it after each deploy), the icons (an SVG for any size; PNGs of 48, 32 and 192px and the one for iOS; `/favicon.ico` holds 32 and 48px), the manifest, the RSS `<link rel="alternate">` and the font preloads (§8).
- **Every page except the 404**: `<link rel="canonical">`, `<meta name="robots" content="max-image-preview:large">` (large image previews in search, Discover and cards; the 404 has `noindex` alone), `og:title` (the page's title without ` · Francesco Vezzi`, which `og:site_name` carries; Home's has no suffix), `og:description`, `og:url`, `og:site_name` (the site name), `og:locale` (`en_US`), `og:image` (+ width 1200, height 630, type `image/png`, alt), `twitter:card=summary_large_image` and `twitter:image:alt`. The 404 is `noindex`, with no canonical or social tags.
- **og:image** is the absolute URL of `/assets/og/<key>.png?v=<hash>`, and `og:image:alt` and `twitter:image:alt` are the card's title, then ` — Francesco Vezzi`. Every page and every published post has its own card, drawn by the build (see **Link-preview cards** below). The `<hash>` is eight hex characters that change when the card's picture does, so LinkedIn and WhatsApp, which keep a preview for days, fetch it again.
- **JSON-LD** (the one inline script allowed, a data block). One Person entity, found by its `@id` (`ENTITY_IDS` in `src/site.ts`) wherever it is mentioned:
  - **Person**: `@id`, name, `url` (the About page, the page that identifies the author), jobTitle, `image` (the portrait, a 400×500 JPEG from `getImage()`) and `sameAs` (the footer's profiles, then the profiles that are only here: Google Scholar, ResearchGate and X), from `SITE`.
  - **Home**: an `@graph` of one WebSite (`@id`, name, `alternateName` the domain, url: where search engines read the site name, so it matches the wordmark and `og:site_name`) and the Person.
  - **About**: a ProfilePage whose `mainEntity` is the Person.
  - **BlogPosting**: `headline`, `description`, `datePublished`, `dateModified`, `url`, `image` and `author` (the Person by `@id`, with its name and the About page's url).
    - **Dates**: `datePublished` is `date`, `dateModified` is `updated ?? date` (always there), both full ISO 8601 with a time zone, at midnight UTC (`2026-06-04T00:00:00+00:00`), the day the byline shows. `article:published_time` and `article:modified_time` carry the same strings.
    - **Images**: a post with a cover lists three crops of it (16:9 at 1200×675, 4:3 at 1200×900, 1:1 at 1000×1000, JPEG, `fit: "cover"`, never upscaled: §4), then the social card; a post without a cover lists the card alone.
  - **Every date signal agrees on the day**: the byline `<time>`s, the Writing list's row, the structured data, `article:*_time`, the sitemap's `lastmod` and the feed's `pubDate`.
- **Link-preview cards** (`src/lib/og/`, `src/pages/assets/og/[key].png.ts`): 1200×630 PNGs, one per page (`home`, `writing`, `about`) and per published post (its slug), written to `dist/assets/og/` by `astro build` and drawn on request by `pnpm dev` (drafts included: open `/assets/og/<slug>.png`). Nothing to make or keep per post. There is nothing in `public/assets/og/`: a file there would collide with the generated one.
  - **Text.** A card's title is its page's h1 when that fits the card's 42 characters (About's does: `Ciao! I’m Francesco.`), and otherwise a short one written for the card, in the h1's voice, in `OG_PAGES` (`card.ts`): Home's card is the greeting and the h1's first sentence, `Hello, world! I’m Francesco.`, what a visitor reads first, because Home is the link people share when they share the person (About's keeps `Ciao! I’m Francesco.`, its own h1); Writing's is `Notes on RL, physical AI, and more.`, with a no-break space in "physical AI". A page's card has nothing under its title; a post's has its publication date (never the update: an edit never forces a new card). There is no label and no role line.
  - **Look.** One template (`template.ts`), a night scene: a deep indigo ground with fifteen sparse stars and the rim of a planet, edged in clay, whose top is inside the bottom band; the TV mark peeking in at the top right (300px, bleeding off the corner); the wordmark at the top left, `FrancescoVezzi` as the header draws it, in Nunito 800 44px and the night scene's `--accent-ink`; the title in Lora 500 80px (line-height 1.1, at most two lines in 1040px, balanced), and for a post its date in Google Sans 32px. The frame is an even 80px at the top and sides, every text node sets its line height, and the title block sits on the bottom edge, so the last line lands in the same place on every card. The bottom 128px stay empty, where X prints the page's title. The colours are hex copies of tokens in `tokens.css` (the title and the TV from the light theme, the sky and the wordmark from the night scene), held to them by a test; the planet and the date line are in no token.
  - **Guards**: a post title with a character Lora lacks (an arrow, a Greek letter, an emoji, Cyrillic, CJK) fails `getPosts()` first, in `pnpm dev` too and for drafts, naming the file and the code point. In the build itself, a character Lora and Google Sans lack that gets past that fails it, naming the card, and so does a card that isn't 1200×630 or is over 300 KB (WhatsApp drops it).
- **Icons** (`src/lib/mark/icons.ts`, served by `src/pages/favicon.svg.ts`, `favicon.ico.ts` and `assets/[icon].png.ts`): drawn by the build from the TV mark, in its colours (`src/lib/mark/colors.ts`, held to the tokens by a test). There is nothing in `public/` to keep in step with it. `/favicon.svg` is the mark alone, at any size. The PNGs are of two kinds: the mark alone on transparent, filling its square (the 32 and 48px tab icons and the 192px one), and a tile, the mark on the page's colour with an 11% margin (the 180px icon for iOS, which fills transparency with black, and the manifest's 512px one). `/favicon.ico` holds the 32 and 48px images, for a crawler that asks for it blindly. `tests/build/icons.spec.ts` checks what the head names against what is served, and `tests/unit/link-preview-cards.spec.ts` holds the colours to the tokens.
- **Sitemap and robots**: `@astrojs/sitemap`, with no 404 entry. A post's entry has a `lastmod`, the day its page gives as `article:modified_time` (`updated ?? date`), read from the built page by `src/lib/sitemap.ts`; the other pages have none, because a date nobody keeps true is ignored once it proves wrong. `public/robots.txt` is `User-agent: *`, `Allow: /`, `Sitemap: https://francescovezzi.com/sitemap-index.xml`.
- **Redirects**: `public/_redirects` keeps every published address working (301, both spellings); `docs/testing.md`.
- **RSS** (`src/pages/rss.xml.ts`, `@astrojs/rss`):
  - `description` is the excerpt; `content` is the full post as plain HTML that reads without CSS, rendered from `entry.body` with the feed pipeline, never `entry.rendered.html`, which carries the site chrome.
  - Code titles become `<p><code>title</code></p>` before the `pre`; `class`, `id` and `data-*` are dropped; `href` and `src` are absolute.
  - The cover comes first, as `<figure><img alt><figcaption>`, a 1200px JPEG at an absolute URL.
  - A figure is the same: `<figure><img alt width height><figcaption>`, a JPEG up to 1200px wide (a narrower source keeps its own width), flattened onto white where the source is transparent (a JPEG has none, and would turn it black).
  - The channel has `<language>en</language>`, `lastBuildDate` (the newest `updated ?? date` of any post: an update changes the feed's content, never an item's `pubDate` or guid, so readers don't announce the post again) and `atom:link rel="self"`.

## §8 Performance

- Static HTML; zero framework JS.
- **Fonts**: self-hosted with Fontsource, with metric-matched fallback faces (`src/styles/fonts.css`). Lora 500 and 500-italic, Nunito 800 (the header's wordmark) and Google Sans 400, 400-italic, 500, 600 and 700 are in the stylesheet every page loads; a face downloads only when a page draws text in it. The "fv" of the TV mark is no webfont: it is an outline in the drawing (`lettersPath` in `src/lib/mark/tv.ts`), laid out once from Nunito 800, the face the wordmark loads. Lora 400 (Home's and Writing's one line) comes with `IntroTitle`, and JetBrains Mono 400 (code) and Lora 600 (a post's `##` and `###`) with `PostBody`. What a page preloads is the latin woff2 of the faces its first screen draws, and no others: Google Sans 400 (the nav) and Nunito 800 (the wordmark) on every page with the header, Lora 400 on Home and Writing (their intro; neither sets text upright in Lora 500) and Lora 500 on the other pages (the h1); a face preloaded and not drawn is a wasted request and a console warning (`tests/e2e/fonts.spec.ts`).
- **Images** go through `astro:assets`: the cover and the portrait through `<Picture formats={['avif', 'webp']}>`, which keeps a JPEG fallback; a post's figures through Astro's own Markdown image handling, as one `<img>` with a `srcset` of WebP files (docs/decisions.md, "A figure is one WebP `<img>`, not a `<picture>`").
  - **Cover**: widths 640/1080/1600/2400 (`COVER_WIDTHS` in `src/site.ts`, whose 1600 is also the narrowest cover the build accepts), `sizes="(min-width: 1080px) 1000px, 100vw"`, `loading="eager" fetchpriority="high"`. The aspect is 16:9 on phones and 21:9 from 821px.
  - **Figures** (a post's `:::figure`): one `<img>` in WebP, widths 640/960/1280 (`FIGURE_WIDTHS` in `src/site.ts`, whose 640 is also the narrowest figure the build accepts; a source narrower than 1280px is served at its own width), `sizes="(min-width: 700px) 40rem, 100vw"`, `loading="lazy" decoding="async"`, and the source's `width` and `height` as attributes, so the page keeps the room before the picture arrives and the text below doesn't move. A phone gets the 640 or 960px file, a high-density laptop the 1280px one, never all three. Astro's Markdown image handling makes the files and the markup (`site-chrome.ts` hands it the widths, `sizes` and format).
  - **Portrait** (2004×2505 source): 4:5, widths 400/800, `sizes="(min-width: 1024px) 312px, 200px"`, `loading="eager" fetchpriority="high"` (the largest paint on About).

## §12 Release checks

What has to hold before a change ships, and what checks it:

- `pnpm verify` passes and `pnpm build` prints no warnings. The second is enforced: `pnpm build` fails on a warning (`scripts/build.ts`), and `verify` and CI build through it.
- Every layout looks as the golden screenshots, at 320, 375, 768, 840 and 1280px in the light appearance and at 375px in the dark one (`tests/golden/visual.spec.ts`), and passes axe in both, on every page (`tests/golden/layouts/accessibility.spec.ts`).
- The derived values of §4 reproduce on the frozen posts (`tests/golden/post-table.spec.ts`, `tests/golden/lists.spec.ts`), but for the lists' caps and Keep reading's order, which two posts can't show (docs/decisions.md, "Two published fixtures").
- `dist/` ships no framework runtime, and its JavaScript (theme.js, the header, footer, post and TOC scripts and their helpers) fits a byte budget (`tests/build/client-js.spec.ts`).
- Keyboard: the skip link lands on `<main>`, every control shows an unclipped focus ring, a TOC jump moves focus to its heading (the `skip-link` and `focus` specs, and `post-toc-jumps` in `tests/golden/browsers`).
- A published address is a page or a redirect (`astro build` checks `public/_redirects`, `tests/build/redirects.spec.ts` what the server answers, and `pnpm test:published` the live sitemap, as the last step of `pnpm verify`).
- By hand, after a release that changes what they look at: Lighthouse (mobile) and lab web vitals on Home, About and a post, the JSON-LD in Google's Rich Results Test and the schema validator, and `/rss.xml` in the W3C Feed Validator. What each is for, when it is due and what passing means: `docs/testing.md`, By hand (the `manual-checks` skill runs them).
