// @ts-check
/** @type {import("stylelint").Config} */
export default {
  extends: ["stylelint-config-standard", "stylelint-config-html/astro"],
  plugins: ["stylelint-declaration-strict-value"],

  // Never lint build output, even from the editor
  ignoreFiles: ["dist/**", "dist-golden/**"],

  // Disable comments must give a reason, must still be needed,
  // and must name a rule that exists
  reportDescriptionlessDisables: true,
  reportNeedlessDisables: true,
  reportInvalidScopeDisables: true,

  rules: {
    // Design values must come from tokens
    "scale-unlimited/declaration-strict-value": [
      [
        "/color$/",
        "background",
        "fill",
        "stroke",
        "box-shadow",
        "font-family",
        "font-size",
        "border-radius",
      ],
      {
        ignoreFunctions: false,
        ignoreValues: [
          "inherit",
          "/^currentcolor$/i",
          "transparent",
          "none",
          "0",
        ],
      },
    ],

    // Only the site's breakpoints (.claude/rules/styles.md), in any notation
    "media-feature-name-value-allowed-list": {
      "/width$/": ["375px", "600px", "821px", "1024px"],
    },

    // The design's rule: no !important
    "declaration-no-important": true,

    // Astro's scoped-style escape hatch: :global(...)
    "selector-pseudo-class-no-unknown": [
      true,
      { ignorePseudoClasses: ["global"] },
    ],
  },

  overrides: [
    {
      // Where raw values are defined: the design tokens, and the font faces they name
      files: ["src/styles/tokens.css", "src/styles/fonts.css"],
      rules: { "scale-unlimited/declaration-strict-value": null },
    },
  ],
};
