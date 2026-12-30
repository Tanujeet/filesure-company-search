import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { parseCompanies } from "../lib/companies";
import { buildIndex, search } from "../lib/search";

const companies = parseCompanies(readFileSync("data/companies.csv", "utf8"));
const index = buildIndex(companies);
const find = (q: string) => search(index, q);
const names = (q: string) => find(q).hits.map((h) => h.company.name);

describe("spelling people really use", () => {
  test.each([
    ["vasundhara steels", "Vasundhra Steels"],
    ["wasundhara steel", "Vasundhra Steels"],
    ["yashodip agro", "Yashodeep Agro"],
    ["zefirus software", "Zephyrus Software"],
    ["orkidale textile", "Orchidale Textiles"],
    ["harborly foods", "Harbourly Foods"],
    ["westbrook packging", "Westbrooke Packaging"],
    ["kwillon steels", "Quillon Steels"],
    ["sahyadri foods", "Sahyadriya Foods"],
    ["blue peak foods", "Bluepeak Foods"],
    ["bluepeakfoods", "Bluepeak Foods"],
    ["KAVERIYA   TRADING pvt. ltd.", "Kaveriya Trading"],
    ["lotus field agro", "Lotusfield Agro"],
    ["cauvery trading", "Kaveriya Trading"],
    ["sahyadriya infrastructure", "Sahyadriya Infra"],
    ["kaveriya traders", "Kaveriya Trading"],
    ["trading kaveriya", "Kaveriya Trading"],
    ["Girnar Infra (India) Ltd", "Girnar Infra (India)"],
  ])("%s", (typed, expected) => expect(names(typed)[0]).toContain(expected));
});

describe("ranking (choices made by Tanujeet)", () => {
  test("same name: active companies come before closed ones, which stay visible", () => {
    const top = find("kaveriya trading").hits.filter((h) => h.company.name === "Kaveriya Trading Private Limited");
    expect(top.map((h) => h.company.status === "Active")).toEqual([true, true, false, false, false]);
  });

  test("a better name match beats an active company", () => {
    const { hits } = find("Yashodeep Agro India Private Limited");
    expect(hits[0].company).toMatchObject({ name: "Yashodeep Agro India Private Limited", status: "Strike Off" });
  });

  test("current name comes before the same words as an old name", () => {
    const { hits } = find("harbourly electricals");
    const firstOld = hits.findIndex((h) => h.via === "old name");
    expect(firstOld).toBeGreaterThan(0);
    expect(hits.slice(firstOld).every((h) => h.via === "old name")).toBe(true);
  });

  test("Limited and Private Limited are told apart", () => {
    expect(names("yashodeep agro limited")[0]).toBe("Yashodeep Agro Limited");
    expect(names("yashodeep agro pvt ltd")[0]).toBe("Yashodeep Agro Private Limited");
  });

  test("two companies with one name never share status, state and year", () => {
    const keys = companies.map((c) => [c.name, c.status, c.state, c.incorporated.slice(0, 4)].join("|"));
    expect(new Set(keys).size).toBe(companies.length);
  });
});

describe("company numbers", () => {
  test("lower case, spaces, and text around it", () => {
    for (const q of ["u80156rj2000ptc102055", "U80156 RJ 2000 PTC 102055", "CIN: U80156RJ2000PTC102055"]) {
      expect(find(q).hits.map((h) => h.company.number), q).toEqual(["U80156RJ2000PTC102055"]);
    }
  });
  test("last six digits, or first part", () => {
    expect(find("102055").hits[0].company.number).toBe("U80156RJ2000PTC102055");
    expect(find("U80156").hits[0].company.number).toBe("U80156RJ2000PTC102055");
  });
  test("a wrong digit gives the closest number, marked as not exact", () => {
    const { hits, onlyClose } = find("U80156RJ2000PTC102065");
    expect(onlyClose).toBe(true);
    expect(hits[0].company.number).toBe("U80156RJ2000PTC102055");
  });
  test("an unknown number finds nothing", () => expect(find("L99999ZZ1901XXX999999").hits).toEqual([]));
});

describe("name with state or year", () => {
  test("state", () => {
    const { hits } = find("yashodeep agro west bengal");
    expect(hits.map((h) => h.company.state)).toEqual(["West Bengal"]);
  });
  test("state on its own lists that state", () => expect(find("kerala").hits).toHaveLength(52));
  test("year", () => expect(find("yashodeep agro 1997").hits[0].company.number).toBe("U88446RJ1997PTC180419"));
});

describe("empty, wrong and very long input", () => {
  test("empty lists everything", () => {
    expect(find("   ").query.kind).toBe("empty");
    expect(find("").hits).toHaveLength(600);
  });
  test.each([["!!! ???", "symbols"], ["कावेरी ट्रेडिंग", "script"], ["private limited", "legal"], ["12", "short-number"]])(
    "%s explains itself", (q, reason) => {
      expect(find(q).query).toMatchObject({ kind: "unusable", reason });
      expect(find(q).hits).toEqual([]);
    });
  test("unrelated names find nothing, even with a common word", () => {
    for (const q of [
      "Reliance Foods", "Tata Steels", "Infosys", "Everest Foods", "Adani Infra", "Mahindra Logistics", "Godrej Agro",
      "Parle Foods", "Wipro Software", "Bajaj Electricals", "Dabur", "Patanjali Foods", "Zomato", "Havells", "Birla Textiles",
      "Ashirvad", "Haldiram Foods", "Marico", "Vedanta", "Jindal Steels", "asdfghjkl", "zzzz", "<script>alert(1)</script>",
    ]) {
      expect(names(q), q).toEqual([]);
    }
  });
  test("known name plus unknown words is offered as close, not as a match", () => {
    const { hits, onlyClose } = find("bluepeak solutions");
    expect(onlyClose).toBe(true);
    expect(hits.every((h) => h.company.name.startsWith("Bluepeak") || h.company.oldName.startsWith("Bluepeak"))).toBe(true);
  });
  test("very long input is cut at a whole word", () => {
    const { hits, onlyClose } = find("kaveriya trading ".repeat(300));
    expect(onlyClose).toBe(false);
    expect(hits[0].company.name).toBe("Kaveriya Trading Private Limited");
  });
  test("very long input is quick and safe", () => {
    const start = performance.now();
    find("kaveriya trading ".repeat(5000));
    find("x".repeat(100000));
    expect(performance.now() - start).toBeLessThan(500);
  });
});

test("broken CSV stops the build", () => {
  expect(() => parseCompanies("a,b\n1,2")).toThrow("Unexpected CSV columns");
  const header = readFileSync("data/companies.csv", "utf8").split("\n")[0];
  expect(() => parseCompanies(`${header}\nU1,Name,,Delhi,2020-01-01,Active,5`)).toThrow("Bad CSV row 2");
});
