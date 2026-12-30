import { readFileSync } from "node:fs";
import { CompanySearch } from "../components/CompanySearch";
import { parseCompanies } from "../lib/companies";

// Runs once, when the site is built. The visitor's browser gets the finished list.
export default function Page() {
  const companies = parseCompanies(readFileSync("data/companies.csv", "utf8"));
  return <CompanySearch companies={companies} />;
}
