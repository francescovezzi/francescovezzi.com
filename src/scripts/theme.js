// @ts-check
/*
 * Appearance (light or dark): the single source of truth. BaseHead loads this file as a
 * classic, render-blocking script at the top of <head>, so the theme is set before first
 * paint. Plain browser JS without imports: it is served as-is, not bundled.
 *
 * - With no saved choice, the site follows the OS setting, live.
 * - The header button calls FVTheme.toggle() and saves the choice in localStorage. The choice is
 *   made at once (get() answers with it); the page cross-fades to the new theme in one View
 *   Transition (global.css sets its length), so surfaces, text and borders change together.
 *   <html data-theme>, the theme-color and the subscribers follow in the transition's callback;
 *   under Reduce Motion, or where View Transitions aren't supported, they follow at once.
 * - Toggling back to what the OS prefers deletes the saved choice: the OS leads again.
 * - It owns <meta name="theme-color">, so the browser chrome continues the header's band (the 404
 *   has no header: it takes its night sky).
 */
(() => {
  const KEY = "fv-theme";
  /**
   * --bg-alt of each theme as hex, the header's band, so the browser chrome continues it (light is
   * also in site.webmanifest)
   * @type {Record<FVThemeName, string>}
   */
  const CHROME = { light: "#F4F2ED", dark: "#1A1714" };
  /** The night scene's --bg (the 404, <html data-scene="night">), in both themes */
  const NIGHT = "#18182D";
  const os = window.matchMedia("(prefers-color-scheme: dark)");
  /** @type {Array<(theme: FVThemeName) => void>} */
  const listeners = [];
  /** @type {FVThemeName | null} The reader's choice while storage is blocked: it lasts until unload */
  let unsaved = null;

  /** @returns {FVThemeName | null} */
  function saved() {
    try {
      const value = localStorage.getItem(KEY);
      return value === "light" || value === "dark" ? value : null;
    } catch {
      return null; // Storage is blocked (privacy settings, sandboxed frame): follow the OS
    }
  }

  /** @returns {FVThemeName} */
  function osTheme() {
    return os.matches ? "dark" : "light";
  }

  /** @returns {FVThemeName} */
  function current() {
    return unsaved ?? saved() ?? osTheme();
  }

  // The only theme-color meta: this script is the first thing in <head>, and adds it
  const themeColor = document.createElement("meta");
  themeColor.name = "theme-color";
  document.head.append(themeColor);

  function apply() {
    const theme = current();
    document.documentElement.dataset.theme = theme;
    themeColor.content =
      document.documentElement.dataset["scene"] === "night"
        ? NIGHT
        : CHROME[theme];
    for (const listener of listeners) listener(theme);
  }

  // Follow the OS live, as long as the reader hasn't chosen
  os.addEventListener("change", () => {
    if (!unsaved && !saved()) apply();
  });
  // Follow a choice made elsewhere: in another tab, or on another page while this one was in the
  // back/forward cache
  window.addEventListener("storage", (event) => {
    if (event.key === KEY || event.key === null) apply();
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) apply();
  });

  window.FVTheme = {
    get: current,
    toggle() {
      const next = current() === "dark" ? "light" : "dark";
      // Going back to what the OS prefers is no choice at all
      const choice = next === osTheme() ? null : next;
      try {
        if (choice) localStorage.setItem(KEY, choice);
        else localStorage.removeItem(KEY);
        unsaved = null;
      } catch {
        // Storage is blocked: keep the choice here, until the page unloads
        unsaved = choice;
      }
      // The choice is made at once; only the page's repaint waits for the transition. For the
      // length of the fade the browser shows a snapshot that the pointer can't get through, so a
      // second click lands on <html>, not on the button: a pointer can't undo a toggle until the
      // fade ends. A key press still reaches the button, and flips the choice back.
      const reduce = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      if (document.startViewTransition && !reduce) {
        document.startViewTransition(apply);
      } else {
        apply();
      }
    },
    subscribe(listener) {
      listeners.push(listener);
    },
  };

  // iOS Safari applies :active (the pressed states) only once the page has a touch listener
  document.addEventListener(
    "touchstart",
    () => {
      // Intentionally empty
    },
    { passive: true },
  );

  apply();
})();
