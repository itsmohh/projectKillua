import { run } from "../lib/ingest/run";
import { createCrawler } from "../lib/verify/crawler";

// npm run page -- https://example.com/program [more addresses]
// Prints pages the way the verifier reads them, so excerpts can be copied as is.
run("Reading pages", async () => {
  const addresses = process.argv.slice(2);
  if (addresses.length === 0 || !addresses.every((a) => URL.canParse(a))) {
    throw new Error("Give it one or more full web addresses");
  }

  // Different sites are read at the same time. Each site gets one request a second.
  const getPage = createCrawler();
  const results = await Promise.all(addresses.map(getPage));
  results.forEach((result, i) => {
    console.log(`===== ${addresses[i]}`);
    if (result.ok) {
      const { url, text, links } = result.page;
      console.log(`${url}\n\n${text}\n\nLinks:\n${links.join("\n")}\n`);
    } else {
      process.exitCode = 1;
      console.log(`Couldn't read it: ${result.reason}\n`);
    }
  });
});
