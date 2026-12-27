import Link from "next/link";

export default function TradeNotFound() {
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">We don&apos;t have that trade</h1>
      <p className="mt-4">
        <Link
          href="/trades"
          className="text-blue-700 underline underline-offset-4 dark:text-blue-400"
        >
          See all trades
        </Link>
      </p>
    </>
  );
}
