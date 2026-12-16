// @ts-check
import { fileURLToPath } from "node:url";
import { defineConfig, includeIgnoreFile } from "eslint/config";
import js from "@eslint/js";
import tseslint from "typescript-eslint";
import astro from "eslint-plugin-astro";
import prettier from "eslint-config-prettier/flat";
import globals from "globals";

const gitignorePath = fileURLToPath(new URL(".gitignore", import.meta.url));

// The production CSP sets `require-trusted-types-for 'script'` with no policies,
// so the browser throws on every HTML-string sink.
const trustedTypesMessage =
  "Trusted Types blocks HTML-string sinks: build the DOM with createElement, textContent and attributes.";

export default defineConfig([
  // Files to skip
  includeIgnoreFile(gitignorePath, { name: "Imported .gitignore patterns" }),

  // Standard rule sets
  js.configs.recommended,
  tseslint.configs.strict,
  astro.configs.recommended,
  astro.configs["jsx-a11y-strict"],

  // Root config files (eslint.config.js, stylelint.config.js) run in Node
  {
    name: "project/node-config-files",
    files: ["*.{js,mjs,cjs}"],
    languageOptions: { globals: globals.node },
  },

  // Plain browser scripts served as-is, without bundling (theme.js)
  {
    name: "project/browser-scripts",
    files: ["src/scripts/**/*.js"],
    languageOptions: { globals: globals.browser },
  },

  // A disable comment that no longer disables anything is an error
  {
    name: "project/linter-options",
    linterOptions: { reportUnusedDisableDirectives: "error" },
  },

  // Project markup rules for Astro templates
  {
    name: "project/astro-markup",
    files: ["**/*.astro"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          // Styles go in scoped <style> blocks; the CSP blocks inline styles
          selector: "JSXAttribute[name.name='style']",
          message:
            "Use the component's scoped <style> block and design tokens instead.",
        },
        {
          // The site has no forms, so a button that defaults to submit is a bug
          selector:
            "JSXOpeningElement[name.name='button']:not(:has(JSXAttribute[name.name='type'][value.value='button']))",
          message: 'Give every <button> type="button".',
        },
      ],
      // role="list" is deliberate: Safari drops list semantics under list-style: none
      "astro/jsx-a11y/no-redundant-roles": ["error", { ul: ["list"] }],
    },
  },

  // Site code runs under the production CSP
  {
    name: "project/csp",
    files: ["src/**/*.{js,ts,astro}"],
    rules: {
      "no-eval": "error",
      "no-implied-eval": "error",
      "no-new-func": "error",
      "no-restricted-properties": [
        "error",
        { property: "innerHTML", message: trustedTypesMessage },
        { property: "outerHTML", message: trustedTypesMessage },
        { property: "insertAdjacentHTML", message: trustedTypesMessage },
        { object: "document", property: "write", message: trustedTypesMessage },
        {
          object: "document",
          property: "writeln",
          message: trustedTypesMessage,
        },
      ],
    },
  },

  // Last: disable rules that conflict with Prettier
  prettier,
]);
