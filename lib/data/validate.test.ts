import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { addDays } from "./dates";
import { readAid } from "./reference";
import { createRepository, shouldShowExamples } from "./repository";
import { validateData } from "./validate";

const EXAMPLES = path.join(__dirname, "../../data/_examples");
const TODAY = "2026-12-26";
const PUBLISHED = "programs/nj/example-electrical-pre-apprenticeship.json";
const CLOSED = "programs/nj/example-summer-college-program.json";
const DRAFT = "programs/nj/example-welding-program.json";
const PROVIDER = "providers/nj/example-trades-center.json";

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "listings-"));
  cpSync(EXAMPLES, dir, { recursive: true });
});
afterEach(() => rmSync(dir, { recursive: true }));

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- tests write invalid data on purpose
function edit(file: string, change: (record: any) => void) {
  const record = JSON.parse(readFileSync(path.join(dir, file), "utf8"));
  change(record);
  writeFileSync(path.join(dir, file), JSON.stringify(record));
}

describe("validateData", () => {
  it("accepts the example listings", () => {
    expect(validateData(dir, TODAY)).toEqual({
      programs: 3,
      providers: 1,
      errors: [],
      warnings: [],
      overdue: [],
    });
  });

  it("accepts a data folder with no listings yet", () => {
    expect(validateData(path.join(dir, "missing"), TODAY).errors).toEqual([]);
  });

  it.each<[string, string, Parameters<typeof edit>[1], string]>([
    ["a fact with no source", PUBLISHED, (p) => (p.eligibility.gradeLevels = [12]), "eligibility.gradeLevels has no source"],
    ["an unsourced offering date", CLOSED, (p) => (p.offerings[0].startDate = "2026-07-01"), "offerings.summer-2026.startDate has no source"],
    ["a source for an empty field", PUBLISHED, (p) => (p.cost.tuitionUsd = null), 'supports "cost.tuitionUsd"'],
    ["an unsourced provider fact", PROVIDER, (p) => (p.sources = []), "name has no source"],
    ["a missing required field", PUBLISHED, (p) => (p.summary = null), "summary is required"],
    ["a missing format nobody explained", PUBLISHED, (p) => Object.assign(p, { verificationNotes: null, location: { ...p.location, format: null } }), "location.format is required"],
    ["a missing cost", PUBLISHED, (p) => Object.assign(p, { verificationNotes: "The page doesn't give the cost.", cost: { ...p.cost, type: null } }), "cost.type is required"],
    ["a vocational high school whose missing cost nobody explained", PUBLISHED, (p) => Object.assign(p, { category: "vocational_high_school", verificationNotes: "No deadline posted.", cost: { ...p.cost, type: null } }), "cost.type is required"],
    ["a vocational high school that doesn't say who applies", PUBLISHED, (p) => (p.category = "vocational_high_school"), "whoApplies is required"],
    ["a closed program missing one too", CLOSED, (p) => (p.lastVerified = null), "lastVerified is required"],
    ["a provider that doesn't exist", PUBLISHED, (p) => (p.providerSlug = "nobody"), 'provider "nobody" doesn\'t exist'],
    ["a slug that doesn't match its file", PUBLISHED, (p) => (p.slug = "other"), "must match the file name"],
    ["a program in the wrong state folder", PUBLISHED, (p) => (p.location.state = "NY"), "location.state is NY"],
    ["a repeated offering id", CLOSED, (p) => p.offerings.push(p.offerings[0]), "used more than once"],
    ["a published program with only closed offerings", CLOSED, (p) => (p.status = "published"), "every offering is closed"],
    ["low cost over the limit", CLOSED, (p) => Object.assign(p.cost, { type: "low_cost", tuitionUsd: 501 }), "over the $500 limit"],
    ["low cost over the limit per course", CLOSED, (p) => Object.assign(p.cost, { type: "low_cost", tuitionUsd: null, perCreditUsd: 170 }), "it costs $510"],
    ["low cost with no price", CLOSED, (p) => Object.assign(p.cost, { type: "low_cost", tuitionUsd: null }), "needs cost.tuitionUsd or cost.perCreditUsd"],
    ["a cheap program marked as costing money", CLOSED, (p) => (p.cost.type = "paid"), "should be low_cost"],
    ["open with nothing that says so", PUBLISHED, (p) => Object.assign(p.offerings[0], { status: "open", applicationOpens: null }), "offerings.summer-2027.status has no source"],
    ["a date when details aren't posted", PUBLISHED, (p) => (p.offerings[0].detailsNotPostedFor = 2027), "Leave out every date"],
    ["both an exact and a rough deadline", PUBLISHED, (p) => (p.offerings[0].applicationDeadlineApprox = "mid-May"), "not both"],
    ["a summer job with no pay details", PUBLISHED, (p) => (p.category = "summer_job"), "Every summer_job needs a job"],
    ["job details on another type", PUBLISHED, (p) => (p.job = {}), "nothing else can have one"],
    ["pay that isn't hourly or a stipend", PUBLISHED, (p) => Object.assign(p, { category: "summer_job", job: { payUsd: 15 } }), "hourly or a stipend"],
    ["an unsourced pay rate", PUBLISHED, (p) => Object.assign(p, { category: "summer_job", job: { payType: "hourly", payUsd: 15 } }), "job.payUsd has no source"],
    ["a summer job that isn't paid", PUBLISHED, (p) => Object.assign(p, { category: "summer_job", job: {}, cost: { ...p.cost, type: "free" } }), "has to be paid"],
    ["a summer job only for adults", PUBLISHED, (p) => Object.assign(p, { category: "summer_job", job: {}, eligibility: { ...p.eligibility, minAge: 19 } }), "under 18"],
    ["a schema error", PUBLISHED, (p) => (p.cost.type = "cheap"), "cost.type"],
  ])("rejects %s", (_name, file, change, message) => {
    edit(file, change);
    const { errors } = validateData(dir, TODAY);
    expect(errors.join("\n")).toContain(message);
    expect(errors.every((error) => error.startsWith(file))).toBe(true);
  });

  it("reports broken JSON instead of crashing", () => {
    writeFileSync(path.join(dir, PUBLISHED), "{");
    expect(validateData(dir, TODAY).errors[0]).toContain("not valid JSON");
  });

  it("rejects the same slug in two states", () => {
    mkdirSync(path.join(dir, "programs/ny"));
    cpSync(path.join(dir, PUBLISHED), path.join(dir, PUBLISHED.replace("/nj/", "/ny/")));
    expect(validateData(dir, TODAY).errors.join()).toContain("used more than once");
  });

  it("rejects a trade that isn't on the list", () => {
    edit(PUBLISHED, (p) => (p.trades = ["plumbing", "juggling"]));
    expect(validateData(dir, TODAY).errors).toEqual([
      `${PUBLISHED}: trade "juggling" isn't in reference/trades.json`,
    ]);
  });

  it("rejects a trade that's on hold", () => {
    const reference = path.join(dir, "reference");
    cpSync(path.join(__dirname, "../../data/reference"), reference, { recursive: true });
    edit("reference/trades.json", ({ trades }) => (trades.cna.onHold = true));
    edit(PUBLISHED, (p) => (p.trades = ["cna"]));
    expect(validateData(dir, TODAY, reference).errors).toEqual([`${PUBLISHED}: trade "cna" is on hold`]);
  });

  it("reports missing reference files", () => {
    expect(validateData(dir, TODAY, path.join(dir, "missing")).errors).toEqual([
      "reference/trades.json: file is missing",
      "reference/occupations.json: file is missing",
      "reference/aid.json: file is missing",
      "reference/apprenticeships.json: file is missing",
      "reference/working-under-18.json: file is missing",
      "reference/licenses.json: file is missing",
    ]);
  });

  it("accepts low cost up to the limit", () => {
    for (const cost of [{ tuitionUsd: 500 }, { tuitionUsd: null, perCreditUsd: 166 }]) {
      edit(CLOSED, (p) => Object.assign(p.cost, { type: "low_cost", ...cost }));
      expect(validateData(dir, TODAY).errors.join()).not.toMatch(/low_cost/);
    }
  });

  it("lets a program stay paid when only its first course is cheap", () => {
    edit(CLOSED, (p) => Object.assign(p.cost, { type: "paid", tuitionUsd: 425, hasHigherPrices: true }));
    expect(validateData(dir, TODAY).errors.join()).not.toMatch(/low_cost/);
  });

  it("reminds us of forced checks on the day they're due", () => {
    mkdirSync(path.join(dir, "state"));
    const save = (program: string, checkBy: string | null) =>
      writeFileSync(
        path.join(dir, "state/force-check.json"),
        JSON.stringify([{ program, checkBy, reason: "Deadline not posted" }]),
      );
    const slug = "example-electrical-pre-apprenticeship";
    save(slug, "2026-12-27");
    expect(validateData(dir, TODAY).overdue).toEqual([]);
    expect(validateData(dir, "2026-12-27").overdue.join()).toContain(`re-check ${slug}`);
    save(slug, null);
    expect(validateData(dir, TODAY).overdue).toHaveLength(1);
    save("nobody", null);
    expect(validateData(dir, TODAY).errors.join()).toContain('program "nobody" doesn\'t exist');
  });

  it("reminds us to re-check aid when a run was missed", () => {
    mkdirSync(path.join(dir, "state"));
    const save = (aid: string) =>
      writeFileSync(path.join(dir, "state/force-check.json"), JSON.stringify([{ aid, reason: "x" }]));
    const { lastVerified } = readAid().find(({ id }) => id === "fafsa")!;
    save("fafsa");
    expect(validateData(dir, addDays(lastVerified, 3)).overdue.join()).not.toContain("fafsa");
    expect(validateData(dir, addDays(lastVerified, 4)).overdue.join()).toContain("re-check fafsa");
    save("nothing");
    expect(validateData(dir, TODAY).errors.join()).toContain('aid "nothing" doesn\'t exist');
  });

  it("reports a passed deadline as overdue, not as an error", () => {
    edit(PUBLISHED, (p) => (p.lastVerified = "2027-05-15"));
    expect(validateData(dir, "2027-05-15").overdue).toEqual([]);
    const { errors, overdue } = validateData(dir, "2027-05-16");
    expect(errors).toEqual([]);
    expect(overdue.join()).toContain("has passed");
  });

  it.each([
    ["2027-01-25", 0, 0, 0], // 30 days
    ["2027-01-26", 0, 3, 0], // 31 days: warns for every verified record
    ["2027-02-24", 0, 3, 0], // 60 days
    ["2027-02-25", 0, 2, 1], // 61 days: overdue for the published program only
    ["2026-12-25", 3, 0, 0], // verified in the future
  ])("on %s gives %i errors, %i warnings, %i overdue", (today, errors, warnings, overdue) => {
    const result = validateData(dir, today);
    expect(result.errors).toHaveLength(errors);
    expect(result.warnings).toHaveLength(warnings);
    expect(result.overdue).toHaveLength(overdue);
  });
});

describe("written answers from a program", () => {
  const addAnswer = (file: string, confirmedOn: string) =>
    edit(file, (record) => {
      record.lastVerified = null;
      record.sources.push({
        sourceType: "provider_confirmation",
        confirmedOn,
        answeredBy: "Director, Example Trades Center",
        supports: record.sources[0].supports,
        quote: "Yes, that is all correct.",
      });
    });
  const about = (list: string[]) => list.filter((m) => m.includes("Director, Example"));

  it("need confirming again after 6 months", () => {
    addAnswer(PUBLISHED, "2026-08-31");
    addAnswer(DRAFT, "2026-08-31");
    // August 31 plus 6 months is the last day of February.
    const lastDay = validateData(dir, "2027-02-28");
    expect(about([...lastDay.warnings, ...lastDay.overdue])).toEqual([]);
    const after = validateData(dir, "2027-03-01");
    expect(about(after.overdue)).toHaveLength(1);
    expect(about(after.overdue)[0]).toContain(PUBLISHED);
    expect(about(after.warnings)[0]).toContain(DRAFT);
  });

  it("can't be from the future", () => {
    addAnswer(PUBLISHED, "2026-12-27");
    expect(validateData(dir, TODAY).errors.join()).toContain("confirmedOn (2026-12-27) is in the future");
  });
});

describe("createRepository", () => {
  it("returns published and closed programs but never drafts or archived ones", async () => {
    const repository = createRepository(dir, TODAY);
    expect((await repository.listPrograms()).map((p) => p.slug)).toEqual([
      "example-electrical-pre-apprenticeship",
      "example-summer-college-program",
    ]);
    expect(await repository.getProgram("example-welding-program")).toBeNull();

    edit(CLOSED, (p) => Object.assign(p, { status: "archived", archivedReason: "Ended" }));
    expect(await repository.getProgram("example-summer-college-program")).toBeNull();
  });

  it("closes a listing the day after its deadline, even if the file is stale", async () => {
    const slug = "example-electrical-pre-apprenticeship";
    const on = (today: string) => createRepository(dir, today).getProgram(slug);
    expect((await on("2027-05-15"))?.offerings[0].status).toBe("open");
    const after = await on("2027-05-16");
    expect(after?.offerings[0].status).toBe("closed");
    expect(after?.status).toBe("closed");
  });

  it("finds one program or provider by slug", async () => {
    const repository = createRepository(dir, TODAY);
    const program = await repository.getProgram("example-electrical-pre-apprenticeship");
    const provider = await repository.getProvider(program!.providerSlug);
    expect(provider?.name).toBe("Example Trades Center (fake)");
    expect(await repository.getProgram("nope")).toBeNull();
  });
});

describe("shouldShowExamples", () => {
  const empty = () => path.join(dir, "missing");

  it.each([
    [{ VERCEL_ENV: "preview", NODE_ENV: "production" }, true],
    [{ NODE_ENV: "development" }, true],
    [{ VERCEL_ENV: "production", NODE_ENV: "production" }, false],
    [{ NODE_ENV: "production" }, false],
  ])("with no real programs, %o gives %s", (env, expected) => {
    expect(shouldShowExamples(empty(), env)).toBe(expected);
  });

  it("stops once there are real programs", () => {
    expect(shouldShowExamples(dir, { VERCEL_ENV: "preview" })).toBe(false);
  });
});
