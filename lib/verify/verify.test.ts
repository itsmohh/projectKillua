import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { Candidate } from "../data/candidates";
import { programSchema, providerSchema, type Program } from "../data/schema";
import { CRAWLER_NAME, CRAWLER_PAGE } from "../site";
import { CRAWLER_USER_AGENT, createCrawler, type PageResult } from "./crawler";
import {
  hasAmount,
  hasDate,
  hasExcerpt,
  hasGrades,
  hasNumber,
  missingNumbers,
  sameMonths,
  saysOpen,
} from "./match";
import { readPage } from "./page";
import { isAllowed, parseRobots } from "./robots";
import { applyVerification, verifyRecord } from "./verify";

const TODAY = "2027-01-15";

describe("hasExcerpt", () => {
  const page = "Our program\nTuition is $500 – “all  included”.\nApply by May 1.";

  it("ignores spacing and the style of quotes and dashes", () => {
    expect(hasExcerpt(page, 'Tuition is $500 - "all included".')).toBe(true);
    expect(hasExcerpt(page, "included”. Apply by May 1")).toBe(true);
  });

  it("fails on a made-up or reworded excerpt", () => {
    expect(hasExcerpt(page, "Tuition is free")).toBe(false);
    expect(hasExcerpt(page, "Tuition costs $500")).toBe(false);
  });

  it("fails on part of a word or number", () => {
    expect(hasExcerpt(page, "Tuition is $50")).toBe(false);
    expect(hasExcerpt("Pay $1,500 now", "500 now")).toBe(false);
    expect(hasExcerpt("Pay $50,000", "Pay $50")).toBe(false);
    expect(hasExcerpt("Pay $50. Then pay $50.25", "Pay $50")).toBe(true);
  });

  it("needs at least two words", () => {
    expect(hasExcerpt(page, "program")).toBe(false);
  });
});

describe("values", () => {
  it.each(["May 1, 2027", "1 May 2027", "5/1/2027", "05/01/27", "2027-05-01", "Summer 2027: apply by May 1st"])(
    "finds the date in %s",
    (text) => expect(hasDate(text, "2027-05-01")).toBe(true),
  );
  it.each(["May 1", "May 1, 2026", "May 10, 2027", "June 1, 2027", "Class of 2026, apply by May 1"])(
    "doesn't find it in %s",
    (text) => expect(hasDate(text, "2027-05-01")).toBe(false),
  );

  it("only takes clear words that applications are open", () => {
    for (const yes of ["SUMMER 2027 APPLICATIONS NOW OPEN!", "Applications for Summer 2027 open now!", "Spring 2027: Apply Now!", "Registration is open", "Online Applications for the school year 2027 - 2028 are available now!", "may be submitted at any time before the application deadline"]) {
      expect(saysOpen(yes), yes).toBe(true);
    }
    for (const no of ["Spend Summer 2027 with us", "Applications open March 1", "The application will open on Monday", "Reviewed on a rolling basis", "Applications are not yet open", "Applications are available from the office"]) {
      expect(saysOpen(no), no).toBe(false);
    }
  });

  it("matches rough deadlines by month and part of the month", () => {
    const page = "Mid-November to mid-January: applications are submitted";
    expect(sameMonths(page, "mid-January (exact date not posted)")).toBe(true);
    expect(sameMonths(page, "late January")).toBe(false);
    expect(sameMonths(page, "mid-February")).toBe(false);
    expect(sameMonths(page, "soon")).toBe(false);
  });

  it("reads both ends of a date range", () => {
    const range = "Program dates are July 6 – 16, 2027.";
    expect(hasDate(range, "2027-07-06")).toBe(true);
    expect(hasDate(range, "2027-07-16")).toBe(true);
    expect(hasDate(range, "2027-07-10")).toBe(false);
    expect(hasDate(range, "2026-07-16")).toBe(false);
  });

  it("reads numbers as digits or words, but not from dates", () => {
    expect(hasNumber("Ages 16-21", 21)).toBe(true);
    expect(hasNumber("at least sixteen", 16)).toBe(true);
    expect(hasNumber("Starts March 16, 2027", 16)).toBe(false);
  });

  it("reads tuition only as money", () => {
    expect(hasAmount("Tuition: $1,500.00", 1500)).toBe(true);
    expect(hasAmount("1500 dollars", 1500)).toBe(true);
    expect(hasAmount("a 15 week course", 15)).toBe(false);
    expect(hasAmount("no cost to students", 0)).toBe(true);
    expect(hasAmount("It costs NOTHING! Books are included.", 0)).toBe(true);
    expect(hasAmount("Feel free to call", 0)).toBe(false);
  });

  it("reads grades", () => {
    expect(hasGrades("grades 9-12", [9, 10, 11, 12])).toBe(true);
    expect(hasGrades("10th through 12th graders", [10, 11, 12])).toBe(true);
    expect(hasGrades("juniors and seniors", [11, 12])).toBe(true);
    expect(hasGrades("a ninth or tenth grader", [9, 10])).toBe(true);
    expect(hasGrades("a ninth or tenth grader", [9, 11])).toBe(false);
    expect(hasGrades("juniors and seniors", [10, 11, 12])).toBe(false);
  });

  it("finds numbers in our wording that the source doesn't give", () => {
    expect(missingNumbers("12 weeks, $20 an hour", "12 weeks at $20 per hour")).toEqual([]);
    expect(missingNumbers("12 weeks", "14 weeks from May 1, 2027")).toEqual(["14", "5/1/2027"]);
  });
});

describe("readPage", () => {
  it("keeps visible text and links", () => {
    const page = readPage(
      `<title>T</title><script>var a = "<p>no</p>"</script><style>b{}</style>
       <p>Cost: <b>$</b>500 &amp; up<br>Ages 16&ndash;21</p><a href="/apply?a=1&amp;b=2">Apply</a>
       <a href="mailto:x@example.com">Mail</a>`,
      "https://example.com/p/",
    );
    expect(page.text).toBe("T\nCost: $500 & up\nAges 16–21\nApply\nMail");
    expect(page.links).toEqual(["https://example.com/apply?a=1&b=2"]);
  });
});

describe("robots.txt", () => {
  const allowed = (text: string, address: string) =>
    isAllowed(parseRobots(text, CRAWLER_NAME), new URL(address, "https://example.com"));

  it("uses our own group if there is one, or else everyone's", () => {
    const text = `User-agent: *\nDisallow: /\n\nUser-agent: other\nUser-agent: ${CRAWLER_NAME.toUpperCase()}\nDisallow: /private`;
    expect(allowed(text, "/page")).toBe(true);
    expect(allowed(text, "/private/a")).toBe(false);
    expect(allowed("User-agent: *\nDisallow: /", "/page")).toBe(false);
    expect(allowed("User-agent: other\nDisallow: /", "/page")).toBe(true);
    expect(allowed("User-agent: *\nDisallow:", "/page")).toBe(true);
  });

  it("follows the longest rule, wildcards and end marks", () => {
    const text = "User-agent: *\nDisallow: /a\nAllow: /a/open\nDisallow: /*.php$\nDisallow: /*?print=";
    expect(allowed(text, "/a/x")).toBe(false);
    expect(allowed(text, "/a/open/x")).toBe(true);
    expect(allowed(text, "/x.php")).toBe(false);
    expect(allowed(text, "/x.php5")).toBe(true);
    expect(allowed(text, "/x?print=1")).toBe(false);
  });

  it("reads the crawl delay", () => {
    expect(parseRobots("User-agent: *\nCrawl-delay: 5", CRAWLER_NAME).crawlDelay).toBe(5);
  });
});

describe("crawler", () => {
  type Reply = { status?: number; body?: string; type?: string; location?: string };

  function crawl(site: Record<string, Reply>, about: Reply = { body: CRAWLER_NAME }) {
    let time = 0;
    const calls: { url: string; at: number; agent: string }[] = [];
    const getPage = createCrawler({
      now: () => time,
      wait: async (ms) => void (time += ms),
      fetch: (async (input: URL, init: RequestInit) => {
        const url = input.href;
        calls.push({ url, at: time, agent: new Headers(init.headers).get("user-agent")! });
        const reply = url === CRAWLER_PAGE ? about : site[url];
        if (!reply) return new Response("", { status: 404 });
        const headers = new Headers({ "content-type": reply.type ?? "text/html" });
        if (reply.location) headers.set("location", reply.location);
        return new Response(reply.body ?? "", { status: reply.status ?? 200, headers });
      }) as typeof fetch,
    });
    return { getPage, calls };
  }

  it("visits nobody until our own page explains the crawler", async () => {
    const { getPage, calls } = crawl({}, { status: 404 });
    await expect(getPage("https://a.example/")).rejects.toThrow("has to be live");
    expect(calls).toHaveLength(1);
  });

  it("says who it is, waits a second between requests and reads a page once", async () => {
    const { getPage, calls } = crawl({
      "https://a.example/1": { body: "<p>One" },
      "https://a.example/2": { body: "<p>Two" },
    });
    await getPage("https://a.example/1");
    await getPage("https://a.example/1#part");
    await getPage("https://a.example/2");
    expect(calls.slice(1).map((c) => [c.url, c.at])).toEqual([
      ["https://a.example/robots.txt", 0],
      ["https://a.example/1", 1000],
      ["https://a.example/2", 2000],
    ]);
    expect(calls.every((c) => c.agent === CRAWLER_USER_AGENT)).toBe(true);
  });

  it("waits longer if the site asks", async () => {
    const { getPage, calls } = crawl({
      "https://a.example/robots.txt": { body: "User-agent: *\nCrawl-delay: 5" },
    });
    await getPage("https://a.example/1");
    await getPage("https://a.example/2");
    expect(calls.at(-1)!.at - calls.at(-2)!.at).toBe(5000);
  });

  it("doesn't fetch what robots.txt rules out, even after a redirect", async () => {
    const { getPage, calls } = crawl({
      "https://a.example/": { status: 301, location: "https://b.example/x" },
      "https://b.example/robots.txt": { body: "User-agent: *\nDisallow: /" },
    });
    expect(await getPage("https://a.example/")).toMatchObject({ ok: false, gone: true });
    expect(calls.map((c) => c.url)).not.toContain("https://b.example/x");
  });

  it("tells a missing page from a passing problem", async () => {
    const { getPage } = crawl({
      "https://a.example/down": { status: 503 },
      "https://a.example/file": { type: "application/zip" },
      "https://b.example/robots.txt": { status: 500 },
    });
    const gone = async (url: string) => ((await getPage(url)) as { gone: boolean }).gone;
    expect(await gone("https://a.example/missing")).toBe(true);
    expect(await gone("https://a.example/file")).toBe(true);
    expect(await gone("https://a.example/down")).toBe(false);
    expect(await gone("https://b.example/")).toBe(false);
  });

  it("reads the words and links in a PDF", async () => {
    const page = "BT /F1 12 Tf 10 50 Td (Apply by January 29, 2027) Tj ET";
    const link = "<</Type/Annot/Subtype/Link/Rect[0 0 9 9]/A<</S/URI/URI(https://a.example/apply)>>>>";
    const objects = [
      "<</Type/Catalog/Pages 2 0 R>>",
      "<</Type/Pages/Kids[3 0 R]/Count 1>>",
      `<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 100]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>/Annots[${link}]>>`,
      `<</Length ${page.length}>>stream\n${page}\nendstream`,
      "<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>",
    ];
    const body = `%PDF-1.4\n${objects.map((o, i) => `${i + 1} 0 obj${o} endobj\n`).join("")}trailer<</Size 6/Root 1 0 R>>\n%%EOF`;
    const { getPage } = crawl({
      "https://a.example/book.pdf": { type: "application/pdf", body },
      "https://a.example/broken.pdf": { type: "application/pdf", body: "oops" },
    });
    expect(await getPage("https://a.example/book.pdf")).toMatchObject({
      ok: true,
      page: { text: "Apply by January 29, 2027", links: ["https://a.example/apply"] },
    });
    expect(await getPage("https://a.example/broken.pdf")).toMatchObject({ ok: false, gone: true });
  });

  it("asks only for what changed since last time", async () => {
    const sent: (string | null)[] = [];
    const saved = { etag: '"v1"', lastModified: null };
    const getPage = createCrawler({
      wait: async () => {},
      known: (url) => (url.endsWith("/seen") ? saved : undefined),
      fetch: (async (input: URL, init: RequestInit) => {
        const etag = new Headers(init.headers).get("if-none-match");
        if (input.pathname.startsWith("/p/")) sent.push(etag);
        if (etag) return new Response(null, { status: 304 });
        const headers = { "content-type": "text/html", etag: '"v2"' };
        return new Response(CRAWLER_NAME, { headers });
      }) as typeof fetch,
    });
    expect(await getPage("https://example.com/p/seen")).toMatchObject({ ok: false, gone: false, status: 304 });
    expect(await getPage("https://example.com/p/new")).toMatchObject({ ok: true, validators: { etag: '"v2"' } });
    expect(sent).toEqual(['"v1"', null]);
  });
});

describe("verifyRecord", () => {
  const json = JSON.parse(
    readFileSync(
      path.join(process.cwd(), "data/_examples/programs/nj/example-electrical-pre-apprenticeship.json"),
      "utf8",
    ),
  );
  const PAGES: Record<string, string> = {
    "https://example.com/electrical": `
      <p>Example Electrical Pre-Apprenticeship: in person in Newark, Essex County, NJ. Earn the Example Safety Card.
      <p>NJ residents ages 17 to 21. No diploma needed. Tuition is $0 and you earn $15 per hour.
      <p>The 8 weeks run July 6, 2027 to August 27, 2027.`,
    "https://example.com/electrical/apply": `
      <p>Summer 2027: apply February 1, 2027 to May 15, 2027. Fill out the online form, then come to an interview.`,
  };
  const reader =
    (changes: Record<string, string | PageResult> = {}) =>
    async (url: string): Promise<PageResult> => {
      const page = changes[url] ?? PAGES[url];
      return typeof page === "string" ? { ok: true, page: readPage(page, url), validators: { etag: null, lastModified: null } } : page;
    };
  const edit = (change: (program: Program) => void) => {
    const program = programSchema.parse(json);
    change(program);
    return program;
  };
  const facts = (problems: { fact: string }[]) => problems.map((p) => p.fact);

  it("passes when every excerpt and value is there", async () => {
    const result = await verifyRecord(edit(() => {}), reader(), [], TODAY);
    expect(result).toEqual({ failed: [], unchecked: [], badSources: [] });

    const next = applyVerification(json, result, TODAY);
    expect(next.lastVerified).toBe(TODAY);
    expect(next.status).toBe("published");
  });

  it("fails every fact that rests on a made-up excerpt", async () => {
    const program = edit((p) => {
      Object.assign(p.sources[1], {
        excerpt: "Free for ages 17 to 21 and you earn $15 per hour.",
      });
    });
    const result = await verifyRecord(program, reader(), [], TODAY);
    expect(facts(result.failed)).toEqual([
      "eligibility.minAge",
      "eligibility.maxAge",
      "eligibility.diplomaOrGedRequired",
      "eligibility.residencyRequired",
      "cost.type",
      "cost.tuitionUsd",
      "cost.stipendOrWage",
    ]);
  });

  it("fails values the excerpt doesn't give", async () => {
    const program = edit((p) => {
      p.eligibility.minAge = 16;
      p.cost.tuitionUsd = 15.5;
      p.cost.stipendOrWage = "$18 per hour";
      p.offerings[0].applicationDeadline = "2027-05-16";
      p.offerings[0].duration = "9 weeks";
      p.howToApply.url = "https://example.com/other";
      p.summary = "Pays $25 an hour.";
    });
    const result = await verifyRecord(program, reader(), [], TODAY);
    expect(facts(result.failed).toSorted()).toEqual(
      [
        "cost.stipendOrWage",
        "cost.tuitionUsd",
        "eligibility.minAge",
        "howToApply.url",
        "offerings.summer-2027.applicationDeadline",
        "offerings.summer-2027.duration",
        "summary",
      ].toSorted(),
    );
  });

  it("checks a job's pay, and blanks all of it if one part fails", async () => {
    const jobJson = structuredClone(json);
    Object.assign(jobJson, { category: "summer_job", job: { payType: "hourly", payUsd: 15, payMaxUsd: 18 } });
    jobJson.cost.stipendOrWage = null;
    for (const source of jobJson.sources) {
      const at = source.supports.indexOf("cost.stipendOrWage");
      if (at !== -1) source.supports.splice(at, 1, "job.payType", "job.payUsd", "job.payMaxUsd");
    }
    const result = await verifyRecord(programSchema.parse(jobJson), reader(), [], TODAY);
    expect(facts(result.failed)).toEqual(["job.payMaxUsd"]);
    const next = programSchema.parse(applyVerification(jobJson, result, TODAY));
    expect(next.job).toMatchObject({ payType: null, payUsd: null, payMaxUsd: null });
    expect(next.sources.flatMap(({ supports }) => supports).join()).not.toContain("job.");
  });

  it("blanks failures and moves the program back to draft if it needed them", async () => {
    const changed = { "https://example.com/electrical/apply": "<p>Applications are closed" };
    const result = await verifyRecord(edit(() => {}), reader(changed), [], TODAY);
    const next = programSchema.parse(applyVerification(json, result, TODAY));

    expect(next.status).toBe("draft");
    expect(next.howToApply.url).toBeNull();
    expect(next.offerings[0].applicationDeadline).toBeNull();
    // Still on the other page, so it stays.
    expect(next.offerings[0].startDate).toBe("2027-07-06");
    expect(next.eligibility.minAge).toBe(17);
    expect(next.verificationNotes).toContain("couldn't confirm howToApply.url");
    // The term can't be blank, so a person has to look before this counts as verified.
    expect(next.lastVerified).toBe(json.lastVerified);
  });

  it("stops saying open when the site stops saying it", async () => {
    const program = edit((p) => {
      Object.assign(p.offerings[0], { status: "open", applicationOpens: null });
      p.sources[2].supports.push("offerings.summer-2027.status");
      p.sources[2].supports = p.sources[2].supports.filter((f) => !f.endsWith("applicationOpens"));
    });
    const result = await verifyRecord(program, reader(), [], TODAY);
    expect(facts(result.failed)).toEqual(["offerings.summer-2027.status"]);
    const next = programSchema.parse(applyVerification(program, result, TODAY));
    expect(next.offerings[0].status).toBe("unknown");
    expect(next.status).toBe("published");
  });

  it("changes nothing when a site is only down", async () => {
    const down: PageResult = { ok: false, gone: false, reason: "HTTP 503", status: 503 };
    const result = await verifyRecord(
      edit(() => {}),
      reader({ "https://example.com/electrical": down, "https://example.com/electrical/apply": down }),
      [],
      TODAY,
    );
    expect(result.failed).toEqual([]);
    expect(result.unchecked.length).toBeGreaterThan(10);
    expect(applyVerification(json, result, TODAY)).toEqual(json);
  });

  describe("a written answer from the program", () => {
    // Replaces the web page that gave the cost and age facts.
    const answered = (quote: string, confirmedOn = "2027-01-10") =>
      edit((p) => {
        const supports = p.sources[1].supports;
        p.sources[1] = {
          sourceType: "provider_confirmation",
          confirmedOn,
          answeredBy: "Training coordinator, Example Trades Center",
          supports,
          quote,
        };
      });
    const QUOTE = "We take NJ residents ages 17 to 21, tuition is $0 and we pay $15 per hour.";
    const check = (program: Program, today = TODAY) =>
      verifyRecord(program, reader(), [], today);

    it("backs up facts, but not numbers it doesn't give", async () => {
      expect(await check(answered(QUOTE))).toEqual({ failed: [], unchecked: [], badSources: [] });
      const { failed } = await check(answered("Yes, it's free and we pay $18 per hour."));
      expect(facts(failed)).toEqual(["eligibility.minAge", "eligibility.maxAge", "cost.stipendOrWage"]);
    });

    it("keeps the day they answered when the listing is verified again", async () => {
      const program = answered(QUOTE);
      const next = programSchema.parse(applyVerification(program, await check(program), TODAY));
      expect(next.lastVerified).toBe(TODAY);
      expect(next.sources[1]).toEqual(program.sources[1]);
    });

    it("stops counting after 6 months, without blanking anything", async () => {
      const program = answered(QUOTE);
      expect((await check(program, "2027-07-10")).unchecked).toEqual([]);
      const late = await check(program, "2027-07-11");
      expect(late.failed).toEqual([]);
      expect(facts(late.unchecked)).toContain("cost.type");
      expect(applyVerification(program, late, "2027-07-11")).toEqual(program);
    });

    it("backs up a link only if the quote has it", async () => {
      const withLink = (quote: string) =>
        edit((p) => {
          p.howToApply.url = "https://example.com/join";
          p.sources.push({
            sourceType: "provider_confirmation",
            confirmedOn: "2027-01-10",
            answeredBy: "Training coordinator, Example Trades Center",
            supports: ["howToApply.url"],
            quote,
          });
        });
      expect((await check(withLink("Apply at www.example.com/join."))).failed).toEqual([]);
      expect(facts((await check(withLink("Apply on our website."))).failed)).toEqual(["howToApply.url"]);
    });
  });

  it("checks official records against the saved candidate", async () => {
    const provider = providerSchema.parse({
      slug: "test-tech",
      name: "Test Tech",
      type: "private_school",
      state: "NJ",
      city: "Newark",
      website: "https://testtech.example/",
      sources: [
        {
          url: "https://api.example/schools",
          sourceType: "api",
          apiRecordId: "1-4805-1",
          retrievedAt: "2026-12-26",
          supports: ["name", "state", "city", "website"],
        },
      ],
    });
    const candidate = {
      id: "1-4805-1", source: "scorecard", discoveryOnly: false, title: "Welding",
      trades: { welding: ["cip"] }, codes: { cip: [], cipFamily: [], soc: [] },
      credential: null, recentAwards: null,
      provider: { name: "Test Tech", city: "Newark", state: "NJ", zip: null, website: "https://testtech.example/", ipedsUnitId: "1" },
      record: { url: "https://api.example/schools", sourceType: "api", recordId: "1-4805-1", retrievedAt: "2026-12-26" },
    } satisfies Candidate;
    const check = async (candidates: Candidate[], city = "Newark") =>
      facts((await verifyRecord({ ...provider, city }, reader(), candidates, TODAY)).failed);

    expect(await check([candidate])).toEqual([]);
    expect(await check([candidate], "Trenton")).toEqual(["city"]);
    expect(await check([])).toHaveLength(4);
    expect(await check([{ ...candidate, discoveryOnly: true }])).toHaveLength(4);
  });
});
