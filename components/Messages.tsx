import { MAX_QUERY, type Query } from "../lib/query";
import type { SearchResult } from "../lib/search";

const EXAMPLES = [
  { label: "A misspelt name", query: "vasundhara steel" },
  { label: "An old name", query: "Everline Foods" },
  { label: "Part of a company number", query: "102055" },
];

const capital = (word: string) => word[0].toUpperCase() + word.slice(1);
const short = (text: string) => (text.length > 40 ? `${text.slice(0, 40)}…` : text);

export function StartPanel({ onPick }: { onPick: (query: string) => void }) {
  return (
    <section className="start" aria-label="Examples">
      <p>Not sure what to type? Try one of these:</p>
      <div className="examples">
        {EXAMPLES.map(({ label, query }) => (
          <button key={query} type="button" onClick={() => onPick(query)}>
            {label}
            <strong>{query}</strong>
          </button>
        ))}
      </div>
    </section>
  );
}

/** Says when the results are not exactly what was typed. A lawyer must never mistake a guess for a match. */
export function Notice({ result, tooLong }: { result: SearchResult; tooLong: boolean }) {
  const { query, onlyClose, corrections } = result;
  return (
    <>
      {tooLong && <p className="notice">That was very long, so we searched only the first {MAX_QUERY} characters.</p>}
      {onlyClose && query.kind === "number" && (
        <p className="notice">
          <strong>No company has the number {query.number}.</strong> This is the closest we have. Check every digit.
        </p>
      )}
      {onlyClose && query.kind === "name" && (
        <p className="notice">
          <strong>No company matches everything you typed.</strong> These names are the closest.
        </p>
      )}
      {corrections.map(({ typed, used }) => (
        <p className="fix" key={typed}>
          Showing <strong>{used.map(capital).join(" or ")}</strong> for “{short(typed)}”
        </p>
      ))}
    </>
  );
}

type NoResultsProps = {
  typed: string;
  query: Query;
  hiddenByFilters: number;
  onClearFilters: () => void;
  onPick: (query: string) => void;
};

export function NoResults({ typed, query, hiddenByFilters, onClearFilters, onPick }: NoResultsProps) {
  if (hiddenByFilters > 0) {
    return (
      <div className="none">
        <h2>Your filters are hiding {hiddenByFilters === 1 ? "1 company" : `${hiddenByFilters} companies`}</h2>
        <p>Nothing matches the search and the filters together.</p>
        <button type="button" className="main" onClick={onClearFilters}>
          Clear filters
        </button>
      </div>
    );
  }

  const { title, tips } = explain(typed.trim(), query);
  return (
    <div className="none">
      <h2>{title}</h2>
      <p>What to try next:</p>
      <ul>
        {tips.map((tip) => (
          <li key={tip}>{tip}</li>
        ))}
      </ul>
      <button type="button" className="main" onClick={() => onPick("")}>
        Clear search
      </button>
    </div>
  );
}

function explain(typed: string, query: Query): { title: string; tips: string[] } {
  if (query.kind === "unusable") {
    if (query.reason === "script") return { title: "Please type in English letters", tips: ["Company names in this list are in English, for example Kaveriya Trading."] };
    if (query.reason === "symbols") return { title: "There is no name or number in that", tips: ["Type a company name, or at least 3 digits of a company number."] };
    if (query.reason === "legal") return { title: "Every company name ends like that", tips: ["Add the first word of the name, for example Kaveriya Private Limited."] };
    return { title: "That number is too short", tips: ["Type at least 3 characters of the company number."] };
  }
  if (query.kind === "number") {
    return {
      title: `No company number contains “${short(query.number)}”`,
      tips: [
        `A full company number has 21 characters. You typed ${query.number.length}.`,
        "Try only the last 6 digits.",
        "Search by the company’s name instead.",
      ],
    };
  }
  return {
    title: `No company matches “${short(typed)}”`,
    tips: [
      "Type only the first word of the name.",
      "Try the name the company had earlier.",
      "Use the company number from an invoice or letterhead.",
    ],
  };
}
