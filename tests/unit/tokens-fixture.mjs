import { loadTokens, declarations } from "../../scripts/sync-tokens.mjs";

let cached;
/** Värdet för en token i HFA DS, ur samma källa som bygget använder. */
export async function tokenValue(set, name) {
  cached ??= (await loadTokens()).json;
  const decl = new Map(declarations(cached[set]));
  return decl.get("--" + name.replace(/[._]/g, "-"));
}
