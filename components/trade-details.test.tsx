import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { repository } from "@/lib/data/repository";
import { wagesFor } from "@/lib/wages";
import { TradeDetails } from "./trade-details";

const SHORT = "A short course alone usually isn&#x27;t enough";

async function render(key: string, change: object = {}) {
  const trade = (await repository.getTrades())[key];
  const occupations = await repository.getOccupations();
  return renderToStaticMarkup(
    <TradeDetails
      tradeKey={key}
      trade={trade}
      wages={wagesFor(trade, occupations).map((job) => ({ ...job, ...change }))}
      wageYear={occupations.year}
      educationSource={{ url: occupations.educationSourceUrl, year: occupations.educationYear }}
      license={(await repository.getLicenses())[key]}
      programs={[]}
      today="2026-12-27"
    />,
  );
}

describe("TradeDetails", () => {
  it("says the pay isn't starting pay, and links where it came from", async () => {
    const html = await render("electrical");
    expect(html).toMatch(/\$[\d,]+ a year/);
    expect(html).toContain("This is not starting pay.");
    expect(html).toContain("bls.gov");
  });

  it("shows the usual education next to the pay, on every field", async () => {
    for (const key of Object.keys(await repository.getTrades())) {
      const html = await render(key);
      expect(html).toContain("Education and training to start");
      expect(html).toContain("education-and-training-by-occupation.htm");
    }
  });

  it("shows every job's own pay, with its name", async () => {
    const trades = await repository.getTrades();
    const occupations = await repository.getOccupations();
    for (const [key, trade] of Object.entries(trades)) {
      const jobs = wagesFor(trade, occupations);
      expect(jobs).toHaveLength(Object.keys(trade.soc).length);
      if (jobs.length === 1) continue;
      const html = await render(key);
      for (const { name, annualMedian } of jobs) {
        expect(html).toContain(`>${name}</h3>`);
        if (annualMedian !== null) expect(html).toContain(`$${annualMedian.toLocaleString("en-US")} a year`);
      }
    }
  });

  it("says so when a short course usually isn't enough", async () => {
    expect(await render("software")).toContain(SHORT);
    expect(await render("electrical")).toContain(SHORT);
    expect(await render("dental-assistant")).not.toContain(SHORT);
  });

  it("shows the license steps and links to the law", async () => {
    const html = await render("plumbing");
    expect(html).toContain("Steps to a master plumber license");
    expect(html).toMatch(/<a href="https:[^>]*>state law<\/a>/);
  });

  it("leaves out license rules we couldn't confirm, and says when a wage is missing", async () => {
    const html = await render("welding", { annual10th: null });
    expect(html).not.toContain("License requirements");
    expect(html).toMatch(/Lower pay<\/dt><dd[^>]*>Not confirmed/);
  });
});
