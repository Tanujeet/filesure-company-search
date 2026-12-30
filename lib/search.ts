// Finds and orders companies. Pure functions: no React, no browser.
import type { Company } from "./companies";
import { parseQuery, type Query } from "./query";
import { allowedMistakes, mistakes, sound, words } from "./text";

export type Hit = {
  company: Company;
  score: number; // 0 to 100, how well the name or number matches
  via: "name" | "old name" | "number";
};

export type SearchResult = {
  query: Query;
  hits: Hit[];
  /** true when nothing fits everything typed and these are only the closest companies */
  onlyClose: boolean;
  /** spelling fixes we made, e.g. { typed: "manthn", used: ["manthan"] } */
  corrections: { typed: string; used: string[] }[];
};

type NameEntry = { words: string[]; joined: string };
type Entry = { company: Company; name: NameEntry; old: NameEntry | null };
export type Index = { entries: Entry[]; vocabulary: string[] };

const LEGAL_IN_DATA = new Set(["private", "pvt", "limited", "ltd"]);

function nameEntry(name: string): NameEntry {
  const kept = words(name).filter((w) => !LEGAL_IN_DATA.has(w));
  return { words: kept, joined: kept.join("") };
}

export function buildIndex(companies: Company[]): Index {
  const entries = companies.map((company) => ({
    company,
    name: nameEntry(company.name),
    old: company.oldName ? nameEntry(company.oldName) : null,
  }));
  const vocabulary = [...new Set(entries.flatMap((e) => [...e.name.words, ...(e.old?.words ?? [])]))];
  return { entries, vocabulary };
}

// ---------- Step 1: match each typed word against the words that exist in the data ----------

type WordMatch = { matches: Map<string, number>; corrected: boolean };

/** Exact or "starts with" wins. Only if neither exists do we look for spelling mistakes, and keep the nearest. */
function matchWord(typed: string, vocabulary: string[]): WordMatch {
  const matches = new Map<string, number>();
  for (const word of vocabulary) {
    if (word === typed) matches.set(word, 1);
    else if (word.startsWith(typed)) matches.set(word, 0.9);
    else if (word.length >= 5 && typed.startsWith(word)) matches.set(word, 0.8); // "infrastructure" for Infra
  }
  if (matches.size) return { matches, corrected: false };

  let best = allowedMistakes(typed.length) + 0.01;
  const typedSound = sound(typed);
  const canCompareSound = typedSound.length >= 4; // "zzzz" sounds like just "s", which fits far too much
  for (const word of vocabulary) {
    const count = Math.min(
      mistakes(typed, word),
      mistakes(typed, word, "start") + 0.5, // still typing the word
      canCompareSound ? mistakes(typedSound, sound(word)) + 0.5 : Infinity, // sounds the same
      canCompareSound ? mistakes(typedSound, sound(word), "start") + 1 : Infinity, // Cauvery for Kaveriya
    );
    if (count > best) continue;
    if (count < best) matches.clear();
    best = count;
    matches.set(word, 0.85 - 0.08 * count);
  }
  return { matches, corrected: matches.size > 0 };
}

/** Repairs spaces in the wrong place: "lotus field agro" and "lotusfieldagro" both become "lotusfield agro". */
function mendSpaces(typed: string[], vocabulary: string[]): string[] {
  const mended: string[] = [];
  for (const word of typed) {
    const last = mended.at(-1);
    const first = vocabulary.find((v) => word.startsWith(v) && word.length - v.length >= 3);
    const rest = first && word.slice(first.length);
    if (last && vocabulary.includes(last + word)) mended[mended.length - 1] = last + word;
    else if (first && rest && vocabulary.some((v) => v.startsWith(rest))) mended.push(first, rest);
    else mended.push(word);
  }
  return [...new Set(mended)];
}

// ---------- Step 2: score one name ----------

type NameScore = { score: number; complete: boolean };

function scoreName(name: NameEntry, typed: WordMatch[]): NameScore {
  const free = [...name.words];
  let total = 0;
  let found = 0;
  let brandFound = false;
  for (const { matches } of typed) {
    let bestAt = -1;
    free.forEach((word, i) => {
      if ((matches.get(word) ?? 0) > (bestAt < 0 ? 0 : matches.get(free[bestAt])!)) bestAt = i;
    });
    if (bestAt < 0) continue;
    const [word] = free.splice(bestAt, 1);
    total += matches.get(word)!;
    found++;
    if (word === name.words[0]) brandFound = true;
  }

  const complete = typed.length > 0 && found === typed.length;
  // A name that only shares a common word such as "Foods" is not close.
  if (!complete && !brandFound) return { score: 0, complete };
  return { score: (total / typed.length) * 100 - free.length * 2, complete };
}

/** Ignores spaces, for "blue peak foods" or "bluepeakfoods". Slower, so used only when words alone find nothing. */
function scoreJoined(name: NameEntry, joinedQuery: string): NameScore {
  const allowed = joinedQuery.length * 0.15;
  const fits = joinedQuery.length >= 6 && Math.abs(joinedQuery.length - name.joined.length) <= allowed;
  const count = fits ? mistakes(joinedQuery, name.joined) : Infinity;
  return count <= allowed ? { score: 95 - count * 6, complete: true } : { score: 0, complete: false };
}

// ---------- Step 3: search ----------

export function search(index: Index, input: string): SearchResult {
  const query = parseQuery(input);
  const result = (hits: Hit[], onlyClose = false, corrections: SearchResult["corrections"] = []): SearchResult => ({
    query, hits: hits.sort(compareHits), onlyClose, corrections,
  });

  if (query.kind === "unusable") return result([]);
  if (query.kind === "empty") return result(index.entries.map((e) => ({ company: e.company, score: 0, via: "name" })));
  if (query.kind === "number") return searchNumber(index, query.number, result);

  const typedWords = mendSpaces(query.words, index.vocabulary);
  const typed = typedWords.map((w) => matchWord(w, index.vocabulary));
  const entries = index.entries.filter(
    ({ company }) => (!query.state || company.state === query.state) && query.digits.every((d) => company.number.includes(d)),
  );
  // Only a state or a year was typed: list everything that fits it.
  if (!query.words.length) return result(entries.map(({ company }) => ({ company, score: 0, via: "name" })));

  const collect = (scoreOf: (name: NameEntry) => NameScore) => {
    const complete: Hit[] = [];
    const close: Hit[] = [];
    for (const { company, name, old } of entries) {
      const now = scoreOf(name);
      const before = old && scoreOf(old);
      // The current name wins unless only the old one fits, or the old one fits clearly better.
      const useOld = !!before && before.score > 0 && (before.complete !== now.complete ? before.complete : before.score - 5 > now.score);
      const best = useOld ? before : now;
      if (best.score <= 0) continue;
      const bonus = legalBonus(query.legal, useOld ? company.oldName : company.name);
      const score = Math.round(best.score - (useOld ? 3 : 0) + bonus);
      (best.complete ? complete : close).push({ company, score, via: useOld ? "old name" : "name" });
    }
    return { complete, close };
  };

  const byWord = collect((name) => scoreName(name, typed));
  if (!byWord.complete.length) {
    const joinedQuery = typedWords.join("");
    const joined = collect((name) => scoreJoined(name, joinedQuery));
    if (joined.complete.length) return result(joined.complete);
    // Nothing fits everything typed. Among the close ones, put the most similar name first.
    for (const hit of byWord.close) {
      const { words: nameWords } = nameEntry(hit.via === "name" ? hit.company.name : hit.company.oldName);
      hit.score -= mistakes(nameWords.join(""), joinedQuery, "inside");
    }
  }

  const corrections = typedWords.flatMap((w, i) => (typed[i].corrected ? [{ typed: w, used: [...typed[i].matches.keys()] }] : []));
  return byWord.complete.length ? result(byWord.complete, false, corrections) : result(byWord.close, true, corrections);
}

/** "Limited" alone means a public company; "Pvt Ltd" means a private one. Only enough to break a tie. */
function legalBonus(typed: "private" | "public" | null, name: string): number {
  if (!typed) return 0;
  const isPrivate = /\b(private|pvt)\b/i.test(name);
  return isPrivate === (typed === "private") ? 1 : 0;
}

function searchNumber(index: Index, typed: string, result: (hits: Hit[], onlyClose?: boolean) => SearchResult): SearchResult {
  const exact: Hit[] = [];
  for (const { company } of index.entries) {
    const at = company.number.indexOf(typed);
    if (at < 0) continue;
    const atEdge = at === 0 || at + typed.length === company.number.length;
    exact.push({ company, score: typed.length === company.number.length ? 100 : atEdge ? 90 : 80, via: "number" });
  }
  if (exact.length || typed.length < 6) return result(exact);

  // One wrong character in a short piece, up to three in a full number.
  const allowed = typed.length < 12 ? 1 : typed.length < 18 ? 2 : 3;
  let best = allowed;
  let close: Hit[] = [];
  for (const { company } of index.entries) {
    const count = mistakes(typed, company.number, "inside");
    if (count > best) continue;
    if (count < best) close = [];
    best = count;
    close.push({ company, score: 70 - count * 5, via: "number" });
  }
  return result(close, true);
}

/** Best match first. Only when two match equally well does an active company go above a closed one. */
function compareHits(a: Hit, b: Hit): number {
  return (
    b.score - a.score ||
    Number(b.company.status === "Active") - Number(a.company.status === "Active") ||
    compareText(a.company.name, b.company.name) ||
    compareText(a.company.incorporated, b.company.incorporated)
  );
}

const compareText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
