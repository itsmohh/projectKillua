import Link from "next/link";
import { linkClass } from "@/components/ui/styles";
import { PageTitle } from "@/components/ui/section";

export default function TradeNotFound() {
  return (
    <>
      <PageTitle>We don&apos;t have that field</PageTitle>
      <p className="mt-4">
        <Link
          href="/career-training"
          className={linkClass}
        >
          See all career training
        </Link>
      </p>
    </>
  );
}
