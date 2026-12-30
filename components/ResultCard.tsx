import { useState } from "react";
import { formatDate, formatRupees } from "../lib/format";
import type { Hit } from "../lib/search";

type Props = { hit: Hit; sameName: number; typedNumber: string };

export function ResultCard({ hit, sameName, typedNumber }: Props) {
  const { company, via } = hit;
  return (
    <li className="card">
      <h2>{company.name}</h2>
      {/* Status, state and year come first: together they separate every pair of same-named companies. */}
      <p className="facts">
        <span className={`badge ${company.status.toLowerCase().replace(" ", "-")}`}>{company.status}</span>
        <span>{company.state}</span>
        <span>Since {company.incorporated.slice(0, 4)}</span>
        {sameName > 1 && <span className="same">{sameName} companies have this exact name</span>}
      </p>
      {company.oldName && (
        <p className={via === "old name" ? "old matched" : "old"}>
          Formerly <strong>{company.oldName}</strong>
        </p>
      )}
      <dl>
        <div>
          <dt>Company number</dt>
          <dd className="number">
            <Marked text={company.number} part={typedNumber} />
            <CopyButton text={company.number} />
          </dd>
        </div>
        <div>
          <dt>Incorporated</dt>
          <dd>{formatDate(company.incorporated)}</dd>
        </div>
        <div>
          <dt>Paid-up capital</dt>
          <dd>{formatRupees(company.capital)}</dd>
        </div>
      </dl>
    </li>
  );
}

function Marked({ text, part }: { text: string; part: string }) {
  const at = part ? text.indexOf(part) : -1;
  if (at < 0) return <span>{text}</span>;
  return (
    <span>
      {text.slice(0, at)}
      <mark>{part}</mark>
      {text.slice(at + part.length)}
    </span>
  );
}

function CopyButton({ text }: { text: string }) {
  const [label, setLabel] = useState("Copy");
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setLabel("Copied");
    } catch {
      setLabel("Couldn’t copy");
    }
    setTimeout(() => setLabel("Copy"), 1500);
  }
  return (
    <button type="button" className="copy" onClick={copy} aria-label={label === "Copy" ? `Copy company number ${text}` : label}>
      {label}
    </button>
  );
}
