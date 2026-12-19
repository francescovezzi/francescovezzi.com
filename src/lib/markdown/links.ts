/** Whether a link's address names a host: it starts `http://`, `https://` or `//` (docs/spec.md §4) */
export function hasHost(url: string): boolean {
  return /^(?:https?:)?\/\//i.test(url);
}
