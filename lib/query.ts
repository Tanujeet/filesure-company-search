// Works out what the person meant: a company number, or a name with optional state and year.
import { words } from "./text";

export const MAX_QUERY = 100;

export type Query =
  | { kind: "empty" }
  | { kind: "unusable"; reason: "script" | "symbols" | "legal" | "short-number" }
  | { kind: "number"; number: string }
  | { kind: "name"; words: string[]; legal: "private" | "public" | null; state: string | null; digits: string[] };

// How each state may be typed. Keys are compared word by word.
const STATE_SPELLINGS: Record<string, string> = {
  delhi: "Delhi", "new delhi": "Delhi",
  gujarat: "Gujarat", gujrat: "Gujarat",
  karnataka: "Karnataka", karnatka: "Karnataka",
  kerala: "Kerala", kerela: "Kerala",
  maharashtra: "Maharashtra", maharastra: "Maharashtra",
  rajasthan: "Rajasthan", rajsthan: "Rajasthan",
  "tamil nadu": "Tamil Nadu", tamilnadu: "Tamil Nadu",
  telangana: "Telangana", telengana: "Telangana",
  "uttar pradesh": "Uttar Pradesh", up: "Uttar Pradesh",
  "west bengal": "West Bengal", bengal: "West Bengal",
};

const PRIVATE = new Set(["private", "pvt", "pvtltd", "p"]);
const LEGAL = new Set([...PRIVATE, "limited", "ltd", "company", "co"]);
const CIN = /[LU]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6}/;

export function parseQuery(input: string): Query {
  let text = input.trim();
  // Too long: keep the first part, without a half-cut last word.
  if (text.length > MAX_QUERY) text = text.slice(0, MAX_QUERY).replace(/\s+\S*$/, "");
  if (!text) return { kind: "empty" };

  const all = words(text);
  if (!all.length) return { kind: "unusable", reason: /\p{L}/u.test(text) ? "script" : "symbols" };

  // A company number: a complete one anywhere in the text, or digits with no real word beside them.
  const compact = all.join("").toUpperCase();
  const complete = compact.match(CIN);
  if (complete) return { kind: "number", number: complete[0] };
  if (/\d/.test(compact) && !all.some((w) => /^[a-z]{4,}$/.test(w))) {
    return compact.length < 3 ? { kind: "unusable", reason: "short-number" } : { kind: "number", number: compact };
  }

  const legalWords = all.filter((w) => LEGAL.has(w));
  let rest = all.filter((w) => !LEGAL.has(w));
  const legal = legalWords.some((w) => PRIVATE.has(w)) ? "private" : legalWords.length ? "public" : null;

  // Take a state out of the words: "yashodeep agro west bengal".
  let state: string | null = null;
  for (const size of [2, 1]) {
    for (let i = 0; !state && i + size <= rest.length; i++) {
      const found = STATE_SPELLINGS[rest.slice(i, i + size).join(" ")];
      if (found) {
        state = found;
        rest = [...rest.slice(0, i), ...rest.slice(i + size)];
      }
    }
  }

  const digits = rest.filter((w) => /^\d+$/.test(w));
  const nameWords = rest.filter((w) => !/^\d+$/.test(w));
  if (!nameWords.length && !state && !digits.length) return { kind: "unusable", reason: "legal" };
  return { kind: "name", words: nameWords, legal, state, digits };
}
