/** The site's two appearances */
type FVThemeName = "light" | "dark";

/** The appearance controller that src/scripts/theme.js installs before first paint. */
interface FVTheme {
  /** The theme in effect: the saved choice, or else the OS setting */
  get(): FVThemeName;
  /**
   * Flips the theme. The choice is made at once, so `get()` answers with the new one
   * right away; `<html data-theme>`, the theme-color and the subscribers follow in the page's View
   * Transition, a frame later, or at once under Reduce Motion or where View Transitions aren't
   * supported. Read the page's theme from a subscriber, not just after the call.
   */
  toggle(): void;
  /** Calls `listener` on every change, once the page shows the new theme, for as long as the page lives */
  subscribe(listener: (theme: FVThemeName) => void): void;
}

interface Window {
  FVTheme: FVTheme;
}
