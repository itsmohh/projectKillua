"use client";

import { SlidersHorizontal, X } from "lucide-react";
import { useEffect, useId, useRef } from "react";
import { Chip } from "@/components/ui/chip";
import { buttonClass, fieldClass, linkClass } from "@/components/ui/styles";
import {
  AGES,
  ALL_TRADES,
  DEADLINES,
  NO_FILTERS,
  SCHOOL,
  SORTS,
  countFilters,
  readSort,
  type FilterOptions,
  type Filters,
  type Option,
  type Sort,
} from "@/lib/search";

const QUICK: { label: string; name: "cost" | "path" | "deadline"; value: string }[] = [
  { label: "Open now", name: "deadline", value: "open" },
  { label: "Free", name: "cost", value: "free" },
  { label: "Get paid", name: "cost", value: "paid_to_learn" },
  { label: "Career training", name: "path", value: ALL_TRADES },
  { label: "College", name: "path", value: "pre_college" },
];

type Row = [name: keyof Filters, label: string, any: string, choices: Option[]];

/** The filters most people need, which are beside the search box on wide screens. */
const BAR_LABELS: Partial<Record<keyof Filters, string>> = {
  school: "High school",
  trade: "Career field",
  county: "County",
};

function filterRows(options: FilterOptions): Row[] {
  const list = (labels: Record<string, string>) =>
    Object.entries(labels).map(([value, label]) => ({ value, label }));
  return [
    ["school", "Are you in high school?", "Show all", list(SCHOOL)],
    ["age", "Your age", "Any age", AGES.map((age) => ({ value: `${age}`, label: `${age}` }))],
    ["trade", "Career field", "Any field", options.trade],
    ["cost", "Cost", "Any cost", options.cost],
    ["county", "County", "Any county", options.county],
    ["path", "Type of program", "Any type", options.path],
    ["format", "Online or in person", "Either one", options.format],
    ["deadline", "Applications", "Any time", list(DEADLINES)],
  ];
}

type Change = (filters: Filters, sort: Sort) => void;

/** The search box, filters and sorting, wrapped around the results. */
export function FilterForm({
  filters,
  sort,
  options,
  count,
  countFor,
  onChange,
  panel,
  children,
}: {
  filters: Filters;
  sort: Sort;
  options: FilterOptions;
  /** How many programs match, once we know. */
  count?: number;
  /** How many would match with one filter changed, once we know. */
  countFor?: (name: keyof Filters, value: string) => number;
  /** Missing until the page is ready to filter. */
  onChange?: Change;
  /** The chosen program, beside the results on wide screens. */
  panel?: React.ReactNode;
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

  // Typed words count even if nobody pressed Search.
  const change = (changes: Partial<Filters>) =>
    onChange?.({ ...filters, q: searchBox.current?.value.trim() ?? "", ...changes }, sort);
  const rows = filterRows(options);
  const field = (row: Row, inBar = false) => (
    <Field
      key={row[0]}
      row={row}
      inBar={inBar}
      value={filters[row[0]]}
      change={change}
      countFor={countFor}
    />
  );
  const sortBox = (
    <select
      aria-label="Sort by"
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
  );
  const clear = active > 0 && (
    <button
      type="button"
      onClick={() => change({ ...NO_FILTERS, q: filters.q })}
      className={`${linkClass} min-h-11`}
    >
      Clear filters
    </button>
  );
  const chosen = rows.flatMap(([name, label, , choices]) => {
    const choice = choices.find(({ value }) => value === filters[name]);
    return choice ? [{ name, text: name === "age" ? `Age ${choice.label}` : choice.label, label }] : [];
  });

  return (
    <>
      <div className="mt-5 flex flex-wrap gap-2 lg:flex-nowrap">
        <form
          role="search"
          action="/explore"
          onSubmit={(event) => {
            event.preventDefault();
            change({});
          }}
          className="flex w-full min-w-0 gap-2 lg:flex-1"
        >
          <input
            ref={searchBox}
            name="q"
            type="search"
            aria-label="Search programs"
            defaultValue={filters.q}
            placeholder="Nursing, mechanic, Newark…"
            className={`${fieldClass} min-w-0 flex-1`}
          />
          <button type="submit" className={buttonClass()}>
            Search
          </button>
        </form>
        <div className="hidden gap-2 lg:flex">
          {rows.filter(([name]) => name in BAR_LABELS).map((row) => field(row, true))}
        </div>
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => sheet.current?.showModal()}
          className={buttonClass("secondary")}
        >
          <SlidersHorizontal aria-hidden="true" className="size-5" />
          Filters{active > 0 && ` (${active})`}
        </button>
        <div className="max-lg:flex-1 lg:hidden">{sortBox}</div>
      </div>

      <fieldset className="-mx-4 mt-3 flex min-w-0 gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:flex-wrap sm:px-0">
        <legend className="sr-only">Quick filters</legend>
        {QUICK.filter(
          ({ name, value }) =>
            name === "deadline" || options[name].some((option) => option.value === value),
        ).map(({ label, name, value }) => (
          <Chip
            key={value}
            type="checkbox"
            checked={filters[name] === value}
            onChange={(event) => change({ [name]: event.target.checked ? value : "" })}
          >
            <span className="whitespace-nowrap">{label}</span>
          </Chip>
        ))}
      </fieldset>

      {chosen.length > 0 && (
        <ul aria-label="Your filters" className="mt-4 flex flex-wrap items-center gap-2">
          {chosen.map(({ name, text, label }) => (
            <li key={name}>
              <button
                type="button"
                aria-label={`Remove filter: ${label}, ${text}`}
                onClick={() => change({ [name]: "" })}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-control bg-sunken px-3 text-sm font-medium hover:text-primary"
              >
                {text}
                <X aria-hidden="true" className="size-4" />
              </button>
            </li>
          ))}
          <li className="ml-1">{clear}</li>
        </ul>
      )}

      {/* As wide as the page, with the list and the program side by side. */}
      <div
        className={`mt-4 lg:border-t lg:border-line ${count === 0 ? "" : "lg:grid lg:grid-cols-[25rem_minmax(0,1fr)]"}`}
      >
        <div className={`lg:pt-3 ${count === 0 ? "max-w-2xl" : "lg:border-r lg:border-line"}`}>
          <div className={`hidden items-center justify-between gap-3 pr-4 ${count === 0 ? "" : "lg:flex"}`}>
            <span aria-hidden="true" className="text-sm text-muted">
              Sort by
            </span>
            <div className="w-56">{sortBox}</div>
          </div>
          {children}
        </div>
        <div className="hidden lg:block">{panel}</div>
      </div>

      <dialog
        ref={sheet}
        aria-labelledby={sheetTitle}
        // The sheet fills the dialog, so a click on the dialog itself is outside it.
        onClick={(event) => event.target === event.currentTarget && sheet.current?.close()}
        className="mx-auto mt-auto mb-0 max-h-[88dvh] w-full max-w-xl translate-y-0 flex-col rounded-t-card lg:my-auto lg:rounded-card bg-background text-foreground transition-transform duration-200 backdrop:bg-black/50 open:flex starting:open:translate-y-full"
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-3">
          <h2 id={sheetTitle} className="text-xl font-semibold">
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
        <div className="space-y-4 overflow-y-auto px-5 py-4">{rows.map((row) => field(row))}</div>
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

function Field({
  row: [name, label, any, choices],
  inBar,
  value,
  change,
  countFor,
}: {
  row: Row;
  /** In the bar beside the search box, where the first choice doubles as the label. */
  inBar: boolean;
  value: string;
  change: (changes: Partial<Filters>) => void;
  countFor?: (name: keyof Filters, value: string) => number;
}) {
  const option = (choice: Option) => {
    const count = countFor?.(name, choice.value);
    return (
      // Nobody can pick a choice that leads nowhere, unless they already have.
      <option
        key={choice.value}
        value={choice.value}
        disabled={count === 0 && choice.value !== value}
      >
        {choice.label}
        {count !== undefined && ` (${count})`}
      </option>
    );
  };
  const headings = [...new Set(choices.map(({ under }) => under))];
  return (
    <label className="block">
      <span className={inBar ? "sr-only" : "text-sm font-medium"}>{label}</span>
      <select
        value={value}
        onChange={(event) => change({ [name]: event.target.value })}
        className={inBar ? `${fieldClass} min-h-12 max-w-44 font-medium` : `${fieldClass} mt-1`}
      >
        <option value="">{inBar ? BAR_LABELS[name] : any}</option>
        {headings.map((heading) => {
          const inside = choices.filter(({ under }) => under === heading).map(option);
          return heading ? (
            <optgroup key={heading} label={heading}>
              {inside}
            </optgroup>
          ) : (
            inside
          );
        })}
      </select>
    </label>
  );
}
