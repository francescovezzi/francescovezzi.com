---
name: review-post
description: Review a blog post of francescovezzi.com for its author, an Italian non-native writer who wants American English. Checks that the logic is sound and the structure, clarity and coherence make the post easy to follow, then grammar, spelling and unnatural phrasing. Reports only the findings that matter, never edits. Use when asked to review, proofread or give feedback on a post, a draft or an edit of one.
---

# Review a post

**Goal**: a reader finds the post easy to follow, read and understand: a clear point, argued in a sound, well-ordered way. Logic and structure first, language second.

**Report, don't edit.** The text is the author's (`.claude/rules/content.md`). Change the file only if asked to apply findings, and then only the lines you flagged.

**Find broadly, then report narrowly.** Sections 2 and 3 only collect candidates. Section 4 judges each one, and only what survives is reported.

## 1. Read

The post is the slug or path given. With none, take the post with uncommitted changes (`git status --short src/content/writing`: `git diff` misses a new, untracked file), else the newest by `date`, and say which. Read it whole, once, as a first-time reader, before judging any part.

**An edit** (a post with uncommitted changes, or one the user says was edited): also run `git diff` on it. Judge logic and structure on the whole post, including whether the change fits it; report language findings only on the changed lines. A new file is all changed.

Then measure sections (words per heading, `###` counted apart from its `##`). It prints `words heading`, one line per section:

```bash
awk 'BEGIN{h="(intro)"} NR==1&&/^---$/{f=1;next} f&&/^---$/{f=0;next} f{next} /^###? /{print n,h;h=$(0);n=0;next} {n+=NF} END{print n,h}' src/content/writing/<slug>.md
```

Then write a reverse outline for yourself: the post's thesis in one sentence, then one line per section stating what it claims or does. Judge against it, and show it in the report only if it exposes a problem (a thesis you can't state, a section whose line doesn't serve it).

## 2. Logic, structure and content (most important)

- **Logic**:
  - Thesis and support: the thesis is stated early and every section serves it. Each claim has support (a reason, an example, a result) or is plainly an opinion.
  - Steps: each conclusion follows from what precedes it: no skipped step, circular reasoning or non sequitur. Connectives (because, so, but, however) say something true.
  - Scope: claims aren't broader than their support ("always", "everyone", "the only way"). Trade-offs and comparisons are fair.
  - Objections: the reader's obvious question or objection is answered where it arises, or soon after.
- **Point**: the title, excerpt and opening say what the post is and why to read it; the ending delivers it. Title and excerpt still match the body.
- **Flow**: each section has one job, in an order that builds: context before detail, a term defined before it is used. Each paragraph has one idea, with its point early, and the step from one paragraph or section to the next is visible. Flag repetition, misplaced material, sections to merge, split or reorder.
- **Headings**: `##`/`###` nest logically, say what the section holds, and read well alone (with `toc: true` they are the "On this page" list).
  - Flag a `##` followed immediately by a `###`, with no text between: suggest a sentence or two that introduces the section, or removing one of the two headings.
- **Pull quotes**: flag one that closes a section when the next pull quote is close enough for the two to compete for the reader's attention. Suggest which to keep, and making the other plain text or moving it away.
- **Balance**: from the word counts, flag a section far longer or shorter than its peers, or whose size doesn't match its importance.
- **Coherence**: no contradictions in claims, numbers, names, tense or point of view; one term per thing; a claim about this site matches the repo (a command, a file, a count).
- **Clarity**: vague claims, missing context, unexplained jargon or acronyms, a list that should be prose (or the reverse).
- Keep the author's voice: first person, informal, contractions, opinions, fragments used on purpose. Never push toward a formal register.

## 3. Language

American English. Flag what is wrong or clearly unnatural, not what merely differs from how you would write it.

- **Grammar and syntax**: articles (missing, extra, or `the` before a general noun; `a`/`an` by sound), prepositions, tense, agreement, word order, dangling modifiers, broken parallelism.
- **Spelling and punctuation**: American forms (color, organize, behavior, program, while, not whilst), one spelling per word, periods and commas inside quotes (in prose, not code), consistent serial comma and hyphenation, typos.
- **Italian traps**: false friends (actually for "currently", eventually for "possibly", sensible for "sensitive", pretend for "claim"); calques ("depends by", "explain me", "I am agree", "do a mistake"); uncountable nouns (informations, advices, feedbacks); adverb placement ("I like very much it"); since/for with present perfect; "more easy"; "the people is"; `to` + verb after prepositions ("look forward to read").
- **Sound**: sentences that parse but a native speaker wouldn't say, translated idioms, over-long or nested sentences, a word repeated within a line. Give the natural version.

## 4. Triage (second pass)

You can always find something to improve; that is not a reason to report it. With the whole post read and every candidate listed, judge each one separately:

1. **Real?** Re-read it in context (and the diff, for an edit). Could it be right: a term defined elsewhere, a deliberate informal turn, code, a quote? Does the repo bear out a claim you called wrong? If unsure, drop it.
2. **Cost?** Say in one sentence what the reader loses: they are misled, stop to ask X, must reread, or hear a sentence a native wouldn't write. No sentence, drop it.
3. **Better?** A fix that is only different, longer or more formal is not a fix: drop it.

Then sort by the cost: ignoring it would make the post clearly worse, barely worse, or not worse.

- **Main** (clearly worse): a broken or unsupported argument, a missing step, a contradiction, a wrong claim about the site, a section that is misplaced or missing, a sentence a native speaker would stumble on, or a mistake that repeats. The author is learning, so a repeated mistake counts even when each instance is small.
- **Minor** (barely worse): real, but the post works without the fix: a one-off slip or typo, a slightly weak connective or heading, a small gain in clarity.
- **Drop** (not worse; never mention): taste or preference; a variant that is also correct; a "rule" native writers routinely ignore (a sentence ending in a preposition, a split infinitive, "which" for "that"); a vague "could be more specific" that names no question the reader is left asking; a duplicate of another finding (merge it into that one).

## 5. Report

A verdict of 2 to 3 lines: what works, the biggest problem (or that none is worth raising). Then the **Main** findings in two lists, most impact first (not by position): a broken argument, then a misplaced or missing section, then a repeated mistake, then a one-off error. At most about 7 per list; move the weakest to Minor.

- **Logic list** (logic, structure and content): the section, what is wrong (for a logic gap, the question the reader is left asking), and a concrete fix (move, merge, cut, add what). Example: _Results_: says the build is "always fast" with no number, so the reader asks "how fast, compared with what?". Add the measurement, or say it's an opinion.
- **Language list**: `file:line`, the quote, the fix. Add a short why only when the error isn't obvious, since the author is learning from it. Group repeated mistakes into one item with the count. Example: `src/content/writing/<slug>.md:42` "depends by" → "depends on" (Italian _dipende da_).
- **Minor** (last, one list for both kinds): one line each, `file:line` or section, the quote and the fix, no explanation. At most about 5; drop the rest.

A list with no findings gets one line saying so: a good post should get short lists, never padded ones. Dropped candidates are not mentioned, not even counted.

Suggested wording stays inside the blocks the site designs (`docs/spec.md` §4): paragraphs, `##`/`###`, `-` lists, `:::note`, `:::pullquote`, code, links. No tables, ordered lists, blockquotes, images, `#` or `####`, and no link in a heading.
