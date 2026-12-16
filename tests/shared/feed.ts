/** The feed's Content-Type: RSS served as XML */
export const FEED_CONTENT_TYPE = /^application\/(rss\+)?xml\b/;

/** A feed's fields, as the browser's XML parser reads them (see readFeed). */
export type Fields = Record<string, string | null>;

export interface Feed {
  parseError: string | null;
  version: string | null;
  channel: Fields;
  atomLink: Fields;
  items: Fields[];
}

/**
 * Reads a feed with the browser's XML parser. It runs in the page, so it must stand alone.
 * Fields are the element's own children without a namespace: a channel holds both <link> and
 * <atom:link>, and an item's <title> isn't the channel's.
 */
export function readFeed(xml: string): Feed {
  const ATOM = "http://www.w3.org/2005/Atom";
  const CONTENT = "http://purl.org/rss/1.0/modules/content/";
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  const children = (parent: Element | null | undefined) =>
    Array.from(parent?.children ?? []);
  const named = (
    parent: Element | null | undefined,
    name: string,
    namespace: string | null = null,
  ) =>
    children(parent).filter(
      (el) => el.localName === name && el.namespaceURI === namespace,
    );
  const child = (
    parent: Element | null | undefined,
    name: string,
    namespace: string | null = null,
  ) => named(parent, name, namespace)[0];
  const fields = (parent: Element | null | undefined, names: string[]) =>
    Object.fromEntries(
      names.map((name) => [name, child(parent, name)?.textContent ?? null]),
    );
  const channel = child(doc.documentElement, "channel");
  const atomLink = child(channel, "link", ATOM);
  return {
    parseError: doc.querySelector("parsererror")?.textContent ?? null,
    version: doc.documentElement.getAttribute("version"),
    channel: fields(channel, [
      "title",
      "link",
      "description",
      "language",
      "lastBuildDate",
    ]),
    atomLink: Object.fromEntries(
      ["rel", "href", "type"].map((name) => [
        name,
        atomLink?.getAttribute(name) ?? null,
      ]),
    ),
    items: named(channel, "item").map((item) => ({
      ...fields(item, ["title", "link", "guid", "pubDate", "description"]),
      permaLink: child(item, "guid")?.getAttribute("isPermaLink") ?? null,
      // The <category> elements in order, joined by ", "
      categories: named(item, "category")
        .map((category) => category.textContent)
        .join(", "),
      content: child(item, "encoded", CONTENT)?.textContent ?? null,
    })),
  };
}
