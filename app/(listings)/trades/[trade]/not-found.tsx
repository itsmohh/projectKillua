import Link from "next/link";
import { linkClass } from "@/components/ui/styles";
import { PageTitle } from "@/components/ui/section";

export default function TradeNotFound() {
  return (
    <>
      <PageTitle>We don&apos;t have that trade</PageTitle>
      <p className="mt-4">
        <Link
          href="/trades"
          className={linkClass}
        >
          See all trades
        </Link>
      </p>
    </>
  );
}
