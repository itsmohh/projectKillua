"use client";

import { SlidersHorizontal, X } from "lucide-react";
import { useEffect, useId, useRef } from "react";
import { Chip } from "@/components/ui/chip";
import { buttonClass, fieldClass, linkClass } from "@/components/ui/styles";
import {
  AGES,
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

/** One-tap filters for phones, where the rest are behind a button. */
const QUICK: { label: string; name: "cost" | "deadline"; value: string }[] = [
  { label: "Open now", name: "deadline", value: "open" },
  { label: "Free", name: "cost", value: "free" },
  { label: "Get paid", name: "cost", value: "paid_to_learn" },
];

type Row = [name: keyof Filters, label: string, any: string, choices: Option[]];

/** The filters most people need. Wide screens show them in a row, and the rest behind a button. */
const BAR_LABELS: Partial<Record<keyof Filters, string>> = {
  age: "Age",
  school: "High school",
  trade: "Career field",
  cost: "Cost",
  county: "County",
  deadline: "Applications",
};

function filterRows(options: FilterOptions): Row[] {
  const list = (labels: Record<string, string>) =>
    Object.entries(labels).map(([value, label]) => ({ value, label }));
  return [
    ["age", "Your age", "Any age", AGES.map((age) => ({ value: `${age}`, label: `Age ${age}` }))],
    ["school", "Are you in high school?", "Show all", list(SCHOOL)],
    ["trade", "Career field", "Any field", options.trade],
    ["cost", "Cost", "Any cost", options.cost],
    ["county", "County", "Any county", options.county],
    ["deadline", "Applications", "Any time", list(DEADLINES)],
    ["path", "Type of program", "Any type", options.path],
    ["format", "Online or in person", "Either one", options.format],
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
  const change = (changes: Partial<Filters>, nextSort = sort) =>
    onChange?.({ ...filters, ...changes, q: searchBox.current?.value.trim() ?? "" }, nextSort);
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
      onChange={(event) => change({}, readSort(event.target.value))}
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
      onClick={() => change(NO_FILTERS)}
      className={`${linkClass} min-h-11`}
    >
      Clear filters
    </button>
  );
  const activeOutsideBar = rows.filter(([name]) => !(name in BAR_LABELS) && filters[name] !== "").length;
  const quick = QUICK.filter(
    ({ name, value }) => name === "deadline" || options[name].some((option) => option.value === value),
  );
  // A quick filter already shows whether it's on.
  const chosen = rows.flatMap(([name, label, , choices]) => {
    if (quick.some((q) => q.name === name && q.value === filters[name])) return [];
    const choice = choices.find(({ value }) => value === filters[name]);
    return choice ? [{ name, text: choice.label, label }] : [];
  });

  return (
    <>
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <form
          role="search"
          action="/explore"
          onSubmit={(event) => {
            event.preventDefault();
            change({});
          }}
          className="flex w-full min-w-0 gap-2 lg:mr-[20%] lg:mb-1"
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
        <div className="hidden min-w-[46rem] flex-1 gap-2 lg:flex">
          {rows.filter(([name]) => name in BAR_LABELS).map((row) => field(row, true))}
        </div>
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => sheet.current?.showModal()}
          className={buttonClass("secondary")}
        >
          <SlidersHorizontal aria-hidden="true" className="size-5" />
          <span className="lg:hidden">Filters{active > 0 && ` (${active})`}</span>
          <span className="max-lg:hidden">
            More filters{activeOutsideBar > 0 && ` (${activeOutsideBar})`}
          </span>
        </button>
        <div className="max-lg:hidden">{clear}</div>
        <div className="max-lg:flex-1 lg:hidden">{sortBox}</div>
      </div>

      <fieldset className="mt-3 flex min-w-0 flex-wrap items-center gap-2 lg:hidden">
        <legend className="sr-only">Quick filters and your choices</legend>
        {quick.map(({ label, name, value }) => (
          <Chip
            key={value}
            type="checkbox"
            checked={filters[name] === value}
            onChange={(event) => change({ [name]: event.target.checked ? value : "" })}
          >
            <span className="whitespace-nowrap">{label}</span>
          </Chip>
        ))}
        {chosen.map(({ name, text, label }) => (
          <button
            key={name}
            type="button"
            aria-label={`Remove filter: ${label}, ${text}`}
            onClick={() => change({ [name]: "" })}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-control bg-primary px-2.5 text-left text-sm font-medium text-on-primary hover:bg-primary-hover sm:px-3.5"
          >
            {text}
            <X aria-hidden="true" className="size-4 shrink-0" />
          </button>
        ))}
        {clear}
      </fieldset>

      {/* As wide as the page, with the list and the program side by side. */}
      <div
        className={`mt-4 lg:border-t lg:border-line ${count === 0 ? "" : "lg:grid lg:grid-cols-[27rem_minmax(0,1fr)]"}`}
      >
        <div className={`relative lg:pt-4 ${count === 0 ? "max-w-2xl" : "lg:border-r lg:border-line"}`}>
          {/* On the same line as the list's heading. */}
          <div className={`absolute top-4 right-6 hidden w-48 ${count === 0 ? "" : "lg:block"}`}>
            {sortBox}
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
        <div className="space-y-4 overflow-y-auto px-5 py-4">
          {rows.map((row) => (
            // Wide screens already show these in the row above the results.
            <div key={row[0]} className={row[0] in BAR_LABELS ? "lg:hidden" : ""}>
              {field(row)}
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between gap-4 border-t border-line px-5 py-3">
          {clear}
          <button
            type="button"
            onClick={() => sheet.current?.close()}
            className={`${buttonClass()} ml-auto`}
          >
            Show programs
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
      </option>
    );
  };
  const headings = [...new Set(choices.map(({ under }) => under))];
  return (
    <label className={inBar ? "block min-w-0 flex-1" : "block"}>
      <span className={inBar ? "sr-only" : "text-sm font-medium"}>{label}</span>
      <select
        value={value}
        onChange={(event) => change({ [name]: event.target.value })}
        className={
          inBar
            ? `block min-h-12 w-full truncate rounded-control border px-2.5 text-sm font-medium xl:px-3 xl:text-base ${value ? "border-primary bg-sunken text-primary" : "border-edge bg-surface"}`
            : `${fieldClass} mt-1`
        }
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
