"use client";

import { useEffect, useRef, useState } from "react";
import {
  AGES,
  countFilters,
  readFilters,
  type FilterOptions,
  type Filters,
  type Option,
} from "@/lib/search";

const fieldClass =
  "mt-1 block w-full rounded-lg border border-zinc-500 bg-background px-3 py-2.5 text-base";

export function FilterForm({
  filters,
  options,
  onChange,
}: {
  filters: Filters;
  options: FilterOptions;
  onChange?: (filters: Filters) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const searchBox = useRef<HTMLInputElement>(null);
  const active = countFilters({ ...filters, q: "" });

  // Keep the box in step with the URL after Back, Forward or "Clear all".
  useEffect(() => {
    if (searchBox.current) searchBox.current.value = filters.q;
  }, [filters.q]);

  const submit = (form: HTMLFormElement) =>
    onChange?.(readFilters(new FormData(form), options));

  const select = (
    name: keyof Filters,
    label: string,
    any: string,
    choices: Option[],
  ) => (
    <div>
      <label htmlFor={name} className="text-sm font-medium">
        {label}
      </label>
      <select
        id={name}
        name={name}
        value={filters[name]}
        onChange={(event) => submit(event.currentTarget.form!)}
        className={fieldClass}
      >
        <option value="">{any}</option>
        {choices.map(({ value, label }) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
    </div>
  );

  return (
    <form
      role="search"
      action="/explore"
      onSubmit={(event) => {
        event.preventDefault();
        submit(event.currentTarget);
      }}
      className="mt-6"
    >
      <label htmlFor="q" className="text-sm font-medium">
        Search
      </label>
      <div className="mt-1 flex gap-2">
        <input
          ref={searchBox}
          id="q"
          name="q"
          type="search"
          defaultValue={filters.q}
          placeholder="Welding, Newark, college…"
          className="min-w-0 flex-1 rounded-lg border border-zinc-500 bg-background px-3 py-2.5 text-base placeholder:text-zinc-600 dark:placeholder:text-zinc-400"
        />
        <button
          type="submit"
          className="rounded-lg bg-blue-700 px-4 py-2.5 font-semibold text-white hover:bg-blue-800"
        >
          Search
        </button>
      </div>

      {/* Phones start with the filters folded away. */}
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls="filters"
        onClick={() => setIsOpen(!isOpen)}
        className="mt-3 w-full rounded-lg border border-zinc-500 px-4 py-2.5 font-medium sm:hidden"
      >
        {isOpen ? "Hide filters" : "Show filters"}
        {active > 0 && ` (${active} on)`}
      </button>
      <div
        id="filters"
        className={`${isOpen ? "grid" : "hidden"} mt-3 gap-3 sm:grid sm:grid-cols-3`}
      >
        {select("path", "Type of program", "Any type", options.path)}
        {select("trade", "Trade", "Any trade", options.trade)}
        {select("cost", "Cost", "Any cost", options.cost)}
        {select(
          "age",
          "Your age",
          "Any age",
          AGES.map((age) => ({ value: String(age), label: String(age) })),
        )}
        {select("county", "County", "Any county", options.county)}
        {select("format", "Online or in person", "Either one", options.format)}
        {select("deadline", "Deadline", "Any time", [
          { value: "soon", label: "In the next 30 days" },
        ])}
      </div>
    </form>
  );
}
