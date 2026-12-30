import type { Company } from "./companies";

export type Filters = { state: string; status: string }; // "" means all
export const NO_FILTERS: Filters = { state: "", status: "" };

export function passes(company: Company, filters: Filters): boolean {
  return (!filters.state || company.state === filters.state) && (!filters.status || company.status === filters.status);
}

/** How many companies each choice would show. The other filter stays on, so a count is never a surprise. */
export function countChoices(companies: Company[], filters: Filters, field: "state" | "status"): Map<string, number> {
  const others = { ...filters, [field]: "" };
  const counts = new Map<string, number>();
  for (const c of companies) if (passes(c, others)) counts.set(c[field], (counts.get(c[field]) ?? 0) + 1);
  return counts;
}
