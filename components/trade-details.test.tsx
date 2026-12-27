import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { repository } from "@/lib/data/repository";
import { wagesFor } from "@/lib/wages";
import { TradeDetails } from "./trade-details";

async function render(key: string, change: object = {}) {
  const trade = (await repository.getTrades())[key];
  const occupations = await repository.getOccupations();
  return renderToStaticMarkup(
    <TradeDetails
      tradeKey={key}
      trade={trade}
      wages={{ ...wagesFor(trade, occupations)!, ...change }}
      wageYear={occupations.year}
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
    expect(html).toContain("This isn&#x27;t starting pay.");
    expect(html).toContain("bls.gov");
  });

  it("shows the license steps with their sources", async () => {
    const html = await render("plumbing");
    expect(html).toContain("Steps to a master plumber license");
    expect(html).toContain("Used for: License rules, Steps to a license");
  });

  it("leaves out license rules we couldn't confirm, and says when a wage is missing", async () => {
    const html = await render("welding", { annual10th: null });
    expect(html).not.toContain("License rules");
    expect(html).toMatch(/Lower pay<\/dt><dd[^>]*>Not confirmed yet/);
  });
});
