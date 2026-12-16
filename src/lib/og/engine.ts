import { readFileSync } from "node:fs";
import { createRequire, findPackageJSON } from "node:module";
import { join } from "node:path";
import type { CharacterRange } from "@/lib/content/rules";
import { extFamily, FONT_FAMILIES } from "./fonts";

/*
 * What decides how a card looks besides its element tree (template.ts): the fonts, the settings of
 * the PNG, and the versions of the packages that draw it. render.ts draws with it, image.ts hashes
 * it into the card's address, and the post rules read the characters it can draw. Node only; it
 * imports neither Satori nor sharp, directly or through the template, so `getPosts()` can read the
 * characters a title may use without drawing anything.
 */

/**
 * The subsets of a family the card loads, as the site loads them: latin, and latin-ext for the
 * characters the first lacks (fonts.ts says why the second is a family of its own).
 */
export const SUBSETS = [
  { subset: "latin", name: (family: string) => family },
  { subset: "latin-ext", name: extFamily },
] as const;

/**
 * The weights of each family the template uses, and the Fontsource package that has it; the card
 * loads each in every subset (`SUBSETS`) unless the entry names the ones it needs. Lora sets the
 * title, Google Sans the date line and Nunito the wordmark, which is the one text the template
 * writes itself, so its latin subset is all it needs. The TV's "fv" is not set here: it is an
 * outline in the mark's own image (`lettersPath` in src/lib/mark/tv.ts).
 */
export const WEIGHTS: readonly {
  family: string;
  weight: 400 | 500 | 800;
  package: string;
  /** The `SUBSETS` it loads; all of them when left out */
  subsets?: readonly (typeof SUBSETS)[number]["subset"][];
}[] = [
  { family: FONT_FAMILIES.serif, weight: 500, package: "lora" },
  { family: FONT_FAMILIES.sans, weight: 400, package: "google-sans" },
  {
    family: FONT_FAMILIES.brand,
    weight: 800,
    package: "nunito",
    subsets: ["latin"],
  },
];

/** The sky, the TV and the type are flat colours and their anti-aliasing: they fit a 256-colour palette */
export const PNG_OPTIONS = {
  palette: true,
  colors: 256,
  compressionLevel: 9,
};

/** The package.json that packages are looked up from: the project's, wherever the build runs */
const projectFile = () => join(process.cwd(), "package.json");

/** The packages whose version can change a card's pixels: the drawing, the PNG and the fonts */
const PACKAGES = [
  "satori",
  "sharp",
  ...new Set(WEIGHTS.map(({ package: dir }) => `@fontsource/${dir}`)),
];

function versionOf(name: string): string {
  const file = findPackageJSON(name, projectFile());
  if (!file) throw new Error(`Can't find ${name} to read its version`);
  return (JSON.parse(readFileSync(file, "utf8")) as { version: string })
    .version;
}

/** What draws a card, apart from what it says */
interface CardEngine {
  /** The installed version of each package in `PACKAGES` */
  versions: Record<string, string>;
  png: typeof PNG_OPTIONS;
}

let engine: CardEngine | undefined;

/** The engine of this build, read once. image.ts puts it in the hash of every card's address. */
export function cardEngine(): CardEngine {
  return (engine ??= {
    versions: Object.fromEntries(
      PACKAGES.map((name) => [name, versionOf(name)]),
    ),
    png: PNG_OPTIONS,
  });
}

/** `U+0000-00FF,U+0131`, as Fontsource's unicode.json writes a subset, as ranges of code points */
function parseUnicodeRange(text: string): CharacterRange[] {
  return text.split(",").map((part) => {
    const match = /^U\+([0-9A-F]+)(?:-([0-9A-F]+))?$/i.exec(part.trim());
    if (!match?.[1]) throw new Error(`Not a Unicode range: "${part}"`);
    const from = Number.parseInt(match[1], 16);
    return [from, match[2] ? Number.parseInt(match[2], 16) : from];
  });
}

/**
 * The characters a post's title may use: those the card's serif, Lora, has in the subsets it
 * loads. A title is the only text of a card that an author writes (Google Sans sets the date line).
 */
export function titleCharacters(): CharacterRange[] {
  const require = createRequire(projectFile());
  const subsets = JSON.parse(
    readFileSync(require.resolve("@fontsource/lora/unicode.json"), "utf8"),
  ) as Record<string, string>;
  return SUBSETS.flatMap(({ subset }) => {
    const ranges = subsets[subset];
    if (!ranges) throw new Error(`@fontsource/lora has no ${subset} subset`);
    return parseUnicodeRange(ranges);
  });
}
