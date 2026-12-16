import { loadSiteTokens, declarations } from "../../scripts/sync-tokens.mjs";

let cached;
/** Värdet för en token som sajten använder (HFA DS + brand-tokens.json). */
export async function tokenValue(set, name) {
  cached ??= (await loadSiteTokens()).json;
  const decl = new Map(declarations(cached[set]));
  return decl.get("--" + name.replace(/[._]/g, "-"));
}
