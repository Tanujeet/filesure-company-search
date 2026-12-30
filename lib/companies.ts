// Turns the CSV text into typed companies. Stops the build if a row is broken,
// so bad data can never reach the live page.

export type Company = {
  number: string;
  name: string;
  oldName: string; // "" when the company never changed its name
  state: string;
  incorporated: string; // YYYY-MM-DD
  status: string;
  capital: number; // paid-up capital in rupees
};

const HEADER = "company_number,name,old_name,state,incorporated,status,paid_up_capital_inr";

export function parseCompanies(csv: string): Company[] {
  const [header, ...lines] = csv.replace(/^\uFEFF/, "").trim().split(/\r?\n/);
  if (header !== HEADER) throw new Error(`Unexpected CSV columns: ${header}`);

  const seen = new Set<string>();
  return lines.map((line, i) => {
    const cells = line.split(",").map((cell) => cell.trim());
    const [number, name, oldName, state, incorporated, status, capital] = cells;
    const valid =
      cells.length === 7 &&
      !line.includes('"') && // quoted cells are not used in this file
      /^[LU]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6}$/.test(number) &&
      name && state && status &&
      /^\d{4}-\d{2}-\d{2}$/.test(incorporated) &&
      /^\d+$/.test(capital) &&
      !seen.has(number);
    if (!valid) throw new Error(`Bad CSV row ${i + 2}: ${line}`);
    seen.add(number);
    return { number, name, oldName, state, incorporated, status, capital: Number(capital) };
  });
}
