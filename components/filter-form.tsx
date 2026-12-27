"use client";

import { SlidersHorizontal, X } from "lucide-react";
import { useEffect, useId, useRef } from "react";
import { Chip } from "@/components/ui/chip";
import { buttonClass, fieldClass, linkClass } from "@/components/ui/styles";
import {
  AGES,
  ALL_TRADES,
  NO_FILTERS,
  SORTS,
  countFilters,
  readSort,
  type FilterOptions,
  type Filters,
  type Option,
  type Sort,
} from "@/lib/search";

const QUICK: { label: string; name: "cost" | "path"; value: string }[] = [
  { label: "Free", name: "cost", value: "free" },
  { label: "Get paid", name: "cost", value: "paid_to_learn" },
  { label: "Career training", name: "path", value: ALL_TRADES },
  { label: "College", name: "path", value: "pre_college" },
];

type Change = (filters: Filters, sort: Sort) => void;

/** The search box, filters and sorting, wrapped around the results. */
export function FilterForm({
  filters,
  sort,
  options,
  count,
  onChange,
  children,
}: {
  filters: Filters;
  sort: Sort;
  options: FilterOptions;
  /** How many programs match, once we know. */
  count?: number;
  /** Missing until the page is ready to filter. */
  onChange?: Change;
  children: React.ReactNode;
}) {
  const searchBox = useRef<HTMLInputElement>(null);
  const sheet = useRef<HTMLDialogElement>(null);
  const sheetTitle = useId();
  const active = countFilters({ ...filters, q: "" });

  // Keep the box in step with the URL after Back, Forward or "Clear all".
  useEffect(() => {
    if (searchBox.current) searchBox.current.value = filters.q;
  }, [filters.q]);

  // The sheet is hidden on wide screens, but an open one would still block the page.
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 64rem)");
    const close = () => sheet.current?.close();
    wide.addEventListener("change", close);
    return () => wide.removeEventListener("change", close);
  }, []);

  // Typed words count even if nobody pressed Search.
  const change = (changes: Partial<Filters>) =>
    onChange?.({ ...filters, q: searchBox.current?.value.trim() ?? "", ...changes }, sort);
  const fields = <Fields filters={filters} options={options} change={change} />;
  const clear = active > 0 && (
    <button
      type="button"
      onClick={() => change({ ...NO_FILTERS, q: filters.q })}
      className={`${linkClass} min-h-11`}
    >
      Clear filters
    </button>
  );

  return (
    <>
      <form
        role="search"
        action="/explore"
        onSubmit={(event) => {
          event.preventDefault();
          change({});
        }}
        className="mt-6 flex gap-2"
      >
        <input
          ref={searchBox}
          name="q"
          type="search"
          aria-label="Search programs"
          defaultValue={filters.q}
          placeholder="Welding, Newark, college…"
          className={`${fieldClass} min-w-0 flex-1`}
        />
        <button type="submit" className={buttonClass()}>
          Search
        </button>
      </form>

      <fieldset className="mt-3 flex flex-wrap gap-2">
        <legend className="sr-only">Quick filters</legend>
        {QUICK.filter(({ name, value }) =>
          options[name].some((option) => option.value === value),
        ).map(({ label, name, value }) => (
          <Chip
            key={value}
            type="checkbox"
            checked={filters[name] === value}
            onChange={(event) => change({ [name]: event.target.checked ? value : "" })}
          >
            {label}
          </Chip>
        ))}
      </fieldset>

      <div className="mt-6 lg:grid lg:grid-cols-[15rem_1fr] lg:gap-10">
        <section aria-label="Filters" className="hidden lg:block">
          <h2 className="mb-3 text-xl font-extrabold">Filters</h2>
          {fields}
          {clear}
        </section>

        <div>
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => sheet.current?.showModal()}
              className={`${buttonClass("secondary")} lg:hidden`}
            >
              <SlidersHorizontal aria-hidden="true" className="size-5" />
              Filters{active > 0 && ` (${active})`}
            </button>
            <label className="flex items-center gap-2 lg:ml-auto">
              <span className="shrink-0 text-sm font-medium max-lg:sr-only">Sort by</span>
              <select
                value={sort}
                onChange={(event) => onChange?.(filters, readSort(event.target.value))}
                className={fieldClass}
              >
                {Object.entries(SORTS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {children}
        </div>
      </div>

      <dialog
        ref={sheet}
        aria-labelledby={sheetTitle}
        // The sheet fills the dialog, so a click on the dialog itself is outside it.
        onClick={(event) => event.target === event.currentTarget && sheet.current?.close()}
        className="mx-auto mt-auto mb-0 max-h-[88dvh] w-full max-w-xl translate-y-0 flex-col rounded-t-card bg-background text-foreground transition-transform duration-200 backdrop:bg-black/50 open:flex starting:open:translate-y-full"
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-3">
          <h2 id={sheetTitle} className="text-xl font-extrabold">
            Filters
          </h2>
          <button
            type="button"
            aria-label="Close filters"
            onClick={() => sheet.current?.close()}
            className="-mr-2 inline-flex size-11 items-center justify-center rounded-full"
          >
            <X aria-hidden="true" className="size-6" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{fields}</div>
        <div className="flex items-center justify-between gap-4 border-t border-line px-5 py-3">
          {clear}
          <button
            type="button"
            onClick={() => sheet.current?.close()}
            className={`${buttonClass()} ml-auto`}
          >
            {count === undefined
              ? "Show programs"
              : `Show ${count} ${count === 1 ? "program" : "programs"}`}
          </button>
        </div>
      </dialog>
    </>
  );
}

function Fields({
  filters,
  options,
  change,
}: {
  filters: Filters;
  options: FilterOptions;
  change: (changes: Partial<Filters>) => void;
}) {
  const rows: [keyof Filters, string, string, Option[]][] = [
    ["path", "Type of program", "Any type", options.path],
    ["trade", "Career field", "Any field", options.trade],
    ["cost", "Cost", "Any cost", options.cost],
    ["age", "Your age", "Any age", AGES.map((age) => ({ value: `${age}`, label: `${age}` }))],
    ["county", "County", "Any county", options.county],
    ["format", "Online or in person", "Either one", options.format],
    ["deadline", "Deadline", "Any time", [{ value: "soon", label: "In the next 30 days" }]],
  ];
  return (
    <div className="space-y-4">
      {rows.map(([name, label, any, choices]) => (
        <label key={name} className="block">
          <span className="text-sm font-medium">{label}</span>
          <select
            value={filters[name]}
            onChange={(event) => change({ [name]: event.target.value })}
            className={`${fieldClass} mt-1`}
          >
            <option value="">{any}</option>
            {choices.map((choice) => (
              <option key={choice.value} value={choice.value}>
                {choice.label}
              </option>
            ))}
          </select>
        </label>
      ))}
    </div>
  );
}
