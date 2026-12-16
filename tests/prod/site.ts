import { SITE as CONFIG } from "@/site";

/** The production site. Shared by the config (baseURL) and the tests. */
export const SITE = new URL(CONFIG.url);
