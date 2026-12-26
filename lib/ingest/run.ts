export const USER_AGENT = "nj-program-listings-bot/1.0";

/** Runs a script's main function and reports any failure in one line. */
export function run(name: string, main: () => Promise<void>) {
  main().catch((error: Error) => {
    console.error(`${name} failed: ${error.message}`, error.cause ?? "");
    process.exitCode = 1;
  });
}
