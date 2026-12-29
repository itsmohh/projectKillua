import { z } from "zod";

// "Unknown means null" (CLAUDE.md): a fact we couldn't confirm may be null or
// left out of the file. Either way it's null once parsed. For lists, null means
// unknown and [] means a source confirms there are none.
const unknownable = <T extends z.ZodType>(schema: T) =>
  schema.nullable().default(null);

const text = z.string().trim().min(1);
const date = z.iso.date();
const url = z.url({ protocol: /^https?$/ });
const slug = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase words joined by hyphens");
const state = z.string().regex(/^[A-Z]{2}$/, "Use a two-letter code like NJ");
const age = z.int().min(0).max(120);

function wordCount(value: string) {
  return value.trim().split(/\s+/).length;
}

/** Sites we may not use as a source. See the accuracy rules in CLAUDE.md. */
const NOT_A_SOURCE = /(^|\.)(trainingproviderresults\.gov|careeronestop\.org)$/;

const publicSourceSchema = z
  .strictObject({
    url: url.refine((value) => !NOT_A_SOURCE.test(new URL(value).hostname), {
      message: "This site can't be a listing's source",
    }),
    sourceType: z.enum(["api", "dataset", "webpage"]),
    retrievedAt: date,
    /** Field paths this source backs up, e.g. "cost.tuitionUsd". See facts.ts. */
    supports: z.array(text).min(1),
    excerpt: unknownable(
      text.refine((value) => wordCount(value) < 25, "Must be under 25 words"),
    ),
    apiRecordId: unknownable(text),
  })
  .refine((source) => source.sourceType !== "webpage" || source.excerpt, {
    path: ["excerpt"],
    message: "Webpage sources need an excerpt",
  })
  .refine(
    (source) =>
      source.sourceType !== "api" || source.apiRecordId || source.excerpt,
    {
      path: ["apiRecordId"],
      message: "API sources need a record ID or an excerpt",
    },
  );

// The repo and the site are public, so replies are saved without contact details.
const withoutEmail = text.refine((value) => !/\S@\S/.test(value), {
  message: "Leave out email addresses",
});

/**
 * A written answer (an email) from the program itself. The script can't check
 * it, so it runs out: see confirmationExpires in dates.ts.
 */
const confirmationSchema = z.strictObject({
  sourceType: z.literal("provider_confirmation"),
  /** The day they answered. */
  confirmedOn: date,
  /** Job title and organization, like "Training coordinator, Example Local 1". */
  answeredBy: withoutEmail,
  supports: z.array(text).min(1),
  /** The exact sentence from their answer. */
  quote: withoutEmail.refine((value) => wordCount(value) <= 60, {
    message: "Must be 60 words or fewer. Quote one sentence",
  }),
});

export const sourceSchema = z.discriminatedUnion("sourceType", [
  publicSourceSchema,
  confirmationSchema,
]);

export const providerSchema = z.strictObject({
  slug,
  name: text,
  type: z.enum([
    "union",
    "employer",
    "community_college",
    "vocational_school",
    "private_school",
    "university",
    "nonprofit",
    "government",
  ]),
  website: unknownable(url),
  state,
  county: unknownable(text),
  city: unknownable(text),
  externalIds: z
    .strictObject({
      careerOneStopId: text.optional(),
      ipedsUnitId: text.optional(),
      etplProviderId: text.optional(),
    })
    .default({}),
  sources: z.array(sourceSchema),
  lastVerified: unknownable(date),
});

function inOrder(first: string | null, second: string | null) {
  // ISO dates sort correctly as plain strings.
  return !first || !second || first <= second;
}

export const offeringSchema = z
  .strictObject({
    id: slug,
    term: text,
    applicationOpens: unknownable(date),
    applicationDeadline: unknownable(date),
    /** When the source gives no exact day, like "mid-January (exact date not posted)". */
    applicationDeadlineApprox: unknownable(text),
    /**
     * The year the program hasn't posted details for yet, like 2027. Use it when
     * the page is out of date or gives dates with no year. It shows as "2027
     * details not posted yet", and the offering can't have any dates.
     */
    detailsNotPostedFor: unknownable(z.int().min(2026).max(2100)),
    rollingAdmission: unknownable(z.boolean()),
    startDate: unknownable(date),
    endDate: unknownable(date),
    duration: unknownable(text),
    schedule: unknownable(text),
    /**
     * As last seen on the source. Pages show the status from status.ts. Use
     * "unknown" unless the source clearly says. "open" needs a source, see facts.ts.
     */
    status: z.enum(["upcoming", "open", "closed", "unknown"]),
  })
  .refine((o) => !o.applicationDeadline || !o.applicationDeadlineApprox, {
    path: ["applicationDeadlineApprox"],
    message: "Use either an exact or an approximate deadline, not both",
  })
  .refine(
    (o) =>
      !o.detailsNotPostedFor ||
      (o.status === "unknown" &&
        !o.applicationOpens &&
        !o.applicationDeadline &&
        !o.applicationDeadlineApprox &&
        !o.startDate &&
        !o.endDate),
    {
      path: ["detailsNotPostedFor"],
      message: "Leave out every date, and use the status \"unknown\", until the details are posted",
    },
  )
  .refine((o) => inOrder(o.applicationOpens, o.applicationDeadline), {
    path: ["applicationDeadline"],
    message: "Deadline is before applications open",
  })
  .refine((o) => inOrder(o.startDate, o.endDate), {
    path: ["endDate"],
    message: "End date is before the start date",
  });

/** What a summer job or paid internship pays and asks for. */
export const jobSchema = z
  .strictObject({
    /** Hourly pay, or one amount for the whole program. */
    payType: unknownable(z.enum(["hourly", "stipend"])),
    /** The lowest pay, if it depends. In dollars an hour, or for the whole program. */
    payUsd: unknownable(z.number().positive()),
    /** The highest, if the page gives a range. */
    payMaxUsd: unknownable(z.number().positive()),
    /** The year the pay is from, if this year's isn't posted yet. */
    payYear: unknownable(z.int().min(2020).max(2100)),
    /** Like "25 hours a week" or "Up to 200 hours in total". */
    hours: unknownable(text),
    /** The program's own page asks for them. New Jersey's rule for minors is in reference/working-under-18.json. */
    workingPapers: unknownable(z.boolean()),
  })
  .refine((j) => j.payUsd === null || j.payType !== null, {
    path: ["payType"],
    message: "Say if the pay is hourly or a stipend",
  })
  .refine((j) => j.payMaxUsd === null || (j.payUsd !== null && j.payMaxUsd > j.payUsd), {
    path: ["payMaxUsd"],
    message: "Needs a lower payUsd",
  })
  .refine((j) => j.payYear === null || j.payUsd !== null, {
    path: ["payYear"],
    message: "There's no pay for this year to describe",
  });

export const programSchema = z
  .strictObject({
    slug,
    status: z.enum(["published", "draft", "closed", "archived"]),
    archivedReason: unknownable(text),
    // Sponsored listings aren't in v1. Allow true only once pages label them.
    sponsored: z.literal(false),
    title: text,
    providerSlug: slug,
    category: unknownable(
      z.enum([
        "pre_college",
        "trade_school",
        "vocational_high_school",
        "pre_apprenticeship",
        "apprenticeship",
        "summer_trade_camp",
        "youth_program",
        "summer_job",
      ]),
    ),
    /**
     * College classes you take during the school year, while you're still in high
     * school. Summer programs don't count, even if they give credit.
     */
    dualEnrollment: z.boolean().default(false),
    trades: z.array(slug).default([]),
    codes: z
      .strictObject({
        cip: z.array(text).optional(),
        soc: z.array(text).optional(),
        rapidsOccupation: z.array(text).optional(),
      })
      .default({}),
    externalIds: z
      .strictObject({
        careerOneStopProgramId: text.optional(),
        etplProgramId: text.optional(),
        apprenticeshipGovId: text.optional(),
      })
      .default({}),
    summary: unknownable(text),
    description: unknownable(text),
    location: z.strictObject({
      format: unknownable(z.enum(["in_person", "online", "hybrid"])),
      city: unknownable(text),
      county: unknownable(text),
      state: unknownable(state),
      zip: unknownable(z.string().regex(/^\d{5}(-\d{4})?$/)),
    }),
    eligibility: z
      .strictObject({
        /**
         * Who applies, in one line, when an age or grade alone would mislead.
         * Always set for vocational high schools.
         */
        whoApplies: unknownable(text),
        minAge: unknownable(age),
        maxAge: unknownable(age),
        gradeLevels: unknownable(z.array(z.int().min(1).max(12))),
        diplomaOrGedRequired: unknownable(z.boolean()),
        residencyRequired: unknownable(z.boolean()),
        otherRequirements: unknownable(z.array(text)),
      })
      .refine(
        (e) => e.minAge === null || e.maxAge === null || e.minAge <= e.maxAge,
        { path: ["maxAge"], message: "maxAge is lower than minAge" },
      ),
    cost: z
      .strictObject({
        type: unknownable(
          z.enum(["paid_to_learn", "free", "low_cost", "paid"]),
        ),
        /** For the whole program. */
        tuitionUsd: unknownable(z.number().nonnegative()),
        /** For programs priced by the college credit. */
        perCreditUsd: unknownable(z.number().positive()),
        /** True if other options cost more, so the price is a starting price. */
        hasHigherPrices: unknownable(z.boolean()),
        stipendOrWage: unknownable(text),
        financialAid: unknownable(z.array(text)),
        costNotes: unknownable(text),
      })
      .refine((c) => c.type !== "free" || !c.tuitionUsd, {
        path: ["tuitionUsd"],
        message: "A free program can't charge tuition",
      }),
    /** Only for summer_job, which always has it. */
    job: unknownable(jobSchema),
    credentialEarned: unknownable(text),
    outcomes: unknownable(text),
    howToApply: z.strictObject({
      url: unknownable(url),
      steps: unknownable(z.array(text)),
    }),
    offerings: z.array(offeringSchema).default([]),
    sources: z.array(sourceSchema),
    lastVerified: unknownable(date),
    verificationNotes: unknownable(text),
    freshness: unknownable(
      z.strictObject({
        tier: z.enum(["hot", "warm", "cold"]),
        nextCheckDue: date,
      }),
    ),
  })
  .refine((p) => p.status !== "archived" || p.archivedReason, {
    path: ["archivedReason"],
    message: "Archived programs need a reason",
  })
  .refine((p) => !p.dualEnrollment || p.category === "pre_college", {
    path: ["dualEnrollment"],
    message: "Only a pre_college program can be dual enrollment",
  })
  .refine((p) => (p.category === "summer_job") === (p.job !== null), {
    path: ["job"],
    message: "Every summer_job needs a job, and nothing else can have one",
  });

/** data/state/force-check.json: what to re-check, whatever the schedule says. */
export const forceCheckSchema = z.array(
  z.union([
    z.strictObject({
      program: slug,
      /** The last day to do it. Null means on the next run. */
      checkBy: unknownable(date),
      reason: text,
    }),
    /** An id in data/reference/aid.json, re-checked every run until this is removed. */
    z.strictObject({ aid: slug, reason: text }),
  ]),
);

export type Source = z.infer<typeof sourceSchema>;
export type Provider = z.infer<typeof providerSchema>;
export type Offering = z.infer<typeof offeringSchema>;
export type Job = z.infer<typeof jobSchema>;
export type Program = z.infer<typeof programSchema>;
