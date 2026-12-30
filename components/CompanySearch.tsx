"use client";

import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import type { Company } from "../lib/companies";
import { countChoices, NO_FILTERS, passes, type Filters } from "../lib/filters";
import { MAX_QUERY } from "../lib/query";
import { buildIndex, search } from "../lib/search";
import { FilterBar } from "./FilterBar";
import { NoResults, Notice, StartPanel } from "./Messages";
import { ResultCard } from "./ResultCard";

const PAGE = 20;

export function CompanySearch({ companies }: { companies: Company[] }) {
  const [text, setText] = useState("");
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [limit, setLimit] = useState(PAGE);
  const [ready, setReady] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const index = useMemo(() => buildIndex(companies), [companies]);
  const states = useMemo(() => [...new Set(companies.map((c) => c.state))].sort(), [companies]);
  const sameName = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of companies) counts.set(c.name, (counts.get(c.name) ?? 0) + 1);
    return counts;
  }, [companies]);

  // Search follows the typing without ever making the box feel slow.
  const typed = useDeferredValue(text);
  const result = useMemo(() => search(index, typed), [index, typed]);
  const found = useMemo(() => result.hits.map((h) => h.company), [result]);
  const hits = useMemo(() => result.hits.filter((h) => passes(h.company, filters)), [result, filters]);

  // The address keeps the search, so a result can be bookmarked or sent to a colleague.
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const state = params.get("state") ?? "";
    const status = params.get("status") ?? "";
    setText((params.get("q") ?? "").slice(0, MAX_QUERY));
    setFilters({
      state: companies.some((c) => c.state === state) ? state : "",
      status: companies.some((c) => c.status === status) ? status : "",
    });
    setReady(true);
  }, [companies]);
  useEffect(() => {
    if (!ready) return;
    const params = new URLSearchParams();
    if (typed.trim()) params.set("q", typed.trim().slice(0, MAX_QUERY));
    if (filters.state) params.set("state", filters.state);
    if (filters.status) params.set("status", filters.status);
    history.replaceState(null, "", params.size ? `?${params}` : location.pathname);
  }, [ready, typed, filters]);

  // "/" jumps to the search box from anywhere on the page.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || (e.target as HTMLElement).closest("input, select, textarea")) return;
      e.preventDefault();
      input.current?.focus();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  function searchFor(next: string) {
    setText(next);
    setLimit(PAGE);
    input.current?.focus();
  }
  function changeFilters(next: Filters) {
    setFilters(next);
    setLimit(PAGE);
  }

  const filtered = filters.state !== "" || filters.status !== "";
  const atStart = result.query.kind === "empty" && !filtered;

  return (
    <>
      <header className="top">
        <div className="wrap">
          <a className="brand" href="./">
            <SearchIcon /> Company search
          </a>
        </div>
      </header>

      <main className="wrap">
        <h1>Find a company</h1>
        <p className="lead">Search by name, old name or company number (CIN). Spelling mistakes are fine.</p>

        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            // Results are already there; on a phone this just puts the keyboard away.
            if (matchMedia("(pointer: coarse)").matches) input.current?.blur();
          }}
        >
          <div className="box">
            <SearchIcon />
            <input
              ref={input}
              type="text"
              inputMode="search"
              enterKeyHint="search"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              aria-label="Company name, old name or company number"
              placeholder="Company name or number"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setLimit(PAGE);
              }}
              onKeyDown={(e) => e.key === "Escape" && searchFor("")}
            />
            {text && (
              <button type="button" className="clear" onClick={() => searchFor("")} aria-label="Clear search">
                ×
              </button>
            )}
          </div>
        </form>

        <FilterBar
          filters={filters}
          onChange={changeFilters}
          states={states}
          stateCounts={countChoices(found, filters, "state")}
          statusCounts={countChoices(found, filters, "status")}
        />

        {atStart ? (
          <StartPanel onPick={searchFor} />
        ) : (
          <section aria-label="Results">
            <p className={hits.length ? "count" : "sr"} role="status">
              {hits.length === 0 ? "No companies found" : `${hits.length} ${hits.length === 1 ? "company" : "companies"}`}
              {result.onlyClose && hits.length > 0 && " close to your search"}
            </p>
            {hits.length > 0 ? (
              <>
                <Notice result={result} tooLong={typed.trim().length > MAX_QUERY} />
                <ul className="results">
                  {hits.slice(0, limit).map((hit) => (
                    <ResultCard
                      key={hit.company.number}
                      hit={hit}
                      sameName={sameName.get(hit.company.name)!}
                      typedNumber={result.query.kind === "number" ? result.query.number : ""}
                    />
                  ))}
                </ul>
                {hits.length > limit && (
                  <button type="button" className="more" onClick={() => setLimit(limit + PAGE)}>
                    Show {Math.min(PAGE, hits.length - limit)} more
                  </button>
                )}
              </>
            ) : (
              <NoResults
                typed={typed}
                query={result.query}
                hiddenByFilters={found.length}
                onClearFilters={() => changeFilters(NO_FILTERS)}
                onPick={searchFor}
              />
            )}
          </section>
        )}
      </main>

      <footer className="wrap">
        {companies.length} made-up companies. Built by Tanujeet Singh for the FileSure take-home project.
      </footer>
    </>
  );
}

function SearchIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <circle cx="8.5" cy="8.5" r="5.5" />
      <path d="m13 13 4.5 4.5" />
    </svg>
  );
}
