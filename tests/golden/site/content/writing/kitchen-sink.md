---
title: "An awkward post that uses every block"
date: 2026-02-14
updated: 2026-06-12
excerpt: "A frozen test fixture, not a real post: every block the site designs, pushed to its edges, so a change to the prose styles shows up in a screenshot."
toc: true
cover:
  src: "../../assets/covers/kitchen-sink.jpg"
  alt: ""
  caption: "A cover caption long enough to wrap onto a second line on a phone, so its line height and its distance from the text are both on show."
---

This post is a fixture. It has *emphasis*, **strong text**, ***both at once*** and `inline code`. It links to [the About page](/about/), to [a section further down](#perché-the-notes-matter), to [another site](https://example.com/docs?a=1&b=2) and to [an email address](mailto:hello@example.com). It also has "straight quotes", a dash -- like this -- an ellipsis... and a time written as 10\:30.

A bare address has no place to break, so it must wrap inside the column instead of widening the page: https://example.com/kitchensinkfixturelongtokenkitchensinkfixturelongtokenkitchensinkfixturelongtokenkitchensinkfixturelongtokenkitchensinkfixturelongtoken

## Running text and lists

A list sits between paragraphs and keeps its role, even where Safari would drop it.

- A short item.
- An item with `inline code`, a [link that is long enough to wrap onto a second line](/writing/) and plain words after it.
- An item that holds a long identifier: `an_identifier_that_is_much_too_long_to_fit_on_one_line_of_a_phone_screen_without_wrapping`.

A figure is a picture with an optional caption, and it fills the column.

:::figure{src="../../assets/posts/kitchen-sink/learning-curve.png" alt="A line chart of reward against training steps: the blue curve climbs steeply and then levels off, while the orange one climbs slowly and stays below it."}
**Figure 1.** A caption long enough to wrap onto several lines on a phone, with *emphasis*, `inline code` and [a link](/writing/), so its line height and its distance from the picture are both on show.
:::

A figure may have no caption. The next one is taller, and has none.

:::figure{src="../../assets/posts/kitchen-sink/evaluation.png" alt="A second chart on a taller sheet, in the same two colours."}
:::

The text carries on after a figure with the gap a paragraph has.

### Example

The first sub-section called Example. A sub-section has a link icon but no place in the table of contents.

## The `gae()` function and its code

```py title="gae.py"
def gae(rewards, values, dones, gamma=0.99, lam=0.95):
    adv = torch.zeros_like(rewards)
    return adv
```

```sh
pnpm exec playwright test --config playwright.golden.config.ts --project chromium --grep "the kitchen-sink fixture" --repeat-each 5 --workers 8 --reporter list
```

```cpp title="escapes.cpp"
template <typename T>
bool both(const T& a, const T& b) { return a && b; }
const char* s = "It's <b>&amp;</b>";
```

### Example

The second sub-section called Example, which needs an address of its own.

## Perché the notes matter

:::note
Run `pnpm test:golden` after any change to the *prose* styles, and read the diff on [the Writing page](/writing/) before accepting it.
:::

:::pullquote
A pull quote is the author's own line, and this one is deliberately long enough to wrap onto three lines on a phone, so its quote mark and its line height are both on show.
:::

## A heading long enough to wrap beside its link icon at every phone width

That is everything the site designs today.
