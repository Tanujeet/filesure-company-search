import type { Filters } from "../lib/filters";

const STATUSES = ["Active", "Strike Off", "Under Liquidation", "Amalgamated"];

type Props = {
  filters: Filters;
  onChange: (next: Filters) => void;
  states: string[];
  stateCounts: Map<string, number>;
  statusCounts: Map<string, number>;
};

export function FilterBar({ filters, onChange, states, stateCounts, statusCounts }: Props) {
  return (
    <div className="filters">
      <label className={filters.state ? "state on" : "state"}>
        <span className="sr">State</span>
        <select value={filters.state} onChange={(e) => onChange({ ...filters, state: e.target.value })}>
          <option value="">All states</option>
          {states.map((state) => (
            <option key={state} value={state}>
              {state} ({stateCounts.get(state) ?? 0})
            </option>
          ))}
        </select>
      </label>
      <div className="chips" role="group" aria-label="Status">
        {STATUSES.map((status) => {
          const on = filters.status === status;
          return (
            <button key={status} type="button" aria-pressed={on} onClick={() => onChange({ ...filters, status: on ? "" : status })}>
              {status} <span>{statusCounts.get(status) ?? 0}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
