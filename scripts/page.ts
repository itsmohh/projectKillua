import { run } from "../lib/ingest/run";
import { createCrawler } from "../lib/verify/crawler";

// npm run page -- https://example.com/program
// Prints a page the way the verifier reads it, so excerpts can be copied as is.
run("Reading the page", async () => {
  const address = process.argv[2];
  if (!address || !URL.canParse(address)) throw new Error("Give it a full web address");

  const result = await createCrawler()(address);
  if (!result.ok) throw new Error(result.reason);
  console.log(`${result.page.url}\n\n${result.page.text}\n\nLinks:\n${result.page.links.join("\n")}`);
});
