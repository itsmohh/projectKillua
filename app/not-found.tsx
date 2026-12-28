import type { Metadata } from "next";
import Link from "next/link";
import { PageTitle } from "@/components/ui/section";
import { buttonClass } from "@/components/ui/styles";
import ListingsLayout from "./(listings)/layout";

export const metadata: Metadata = { title: "Page not found" };

/** For an address that matches no page. It keeps the menu, so nobody gets stuck. */
export default function NotFound() {
  return (
    <ListingsLayout>
      <PageTitle>We can&apos;t find that page</PageTitle>
      <p className="mt-2">The link may be wrong, or the page may have moved.</p>
      <p className="mt-6">
        <Link href="/explore" className={buttonClass()}>
          Explore programs
        </Link>
      </p>
    </ListingsLayout>
  );
}
