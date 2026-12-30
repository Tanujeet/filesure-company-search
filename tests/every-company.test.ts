import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { parseCompanies } from "../lib/companies";
import { buildIndex, search } from "../lib/search";

const companies = parseCompanies(readFileSync("data/companies.csv", "utf8"));
const index = buildIndex(companies);
const find = (q: string) => search(index, q);
const plain = (name: string) => name.replace(/[()]/g, ""); // "(India)" and "India" are the same words
const names = (q: string) => find(q).hits.map((h) => h.company.name);

describe("every company in the list", () => {
  test("is first for its full number", () => {
    for (const c of companies) expect(find(c.number).hits.map((h) => h.company)).toEqual([c]);
  });

  test("is found by its exact name, above any other name", () => {
    for (const c of companies) {
      const { hits, onlyClose } = find(c.name);
      expect(onlyClose).toBe(false);
      expect(plain(hits[0].company.name)).toBe(plain(c.name));
      expect(hits.some((h) => h.company === c)).toBe(true);
    }
  });

  test("is found by its old name, and says so", () => {
    for (const c of companies.filter((c) => c.oldName)) {
      expect(find(c.oldName).hits.find((h) => h.company === c)?.via, c.oldName).toBe("old name");
    }
  });

  test("is found with any one letter missing, doubled or swapped in the first word", () => {
    for (const name of new Set(companies.map((c) => plain(c.name).replace(/ (Private )?Limited$/, "")))) {
      const [brand, ...rest] = name.split(" ");
      for (let i = 0; i < brand.length; i++) {
        const missing = brand.slice(0, i) + brand.slice(i + 1);
        const doubled = brand.slice(0, i) + brand[i] + brand.slice(i);
        const swapped = brand.slice(0, i) + (brand[i + 1] ?? "") + brand[i] + brand.slice(i + 2);
        for (const typo of [missing, doubled, swapped]) {
          const top = names([typo, ...rest].join(" "))[0] ?? "nothing";
          expect(plain(top).startsWith(name), `${typo} ${rest.join(" ")} -> ${top}`).toBe(true);
        }
      }
    }
  }, 30_000);
});
