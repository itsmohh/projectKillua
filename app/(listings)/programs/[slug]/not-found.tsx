import Link from "next/link";
import { linkClass } from "@/components/ui/styles";
import { PageTitle } from "@/components/ui/section";

export default function ProgramNotFound() {
  return (
    <>
      <PageTitle>
        We can&apos;t find that program
      </PageTitle>
      <p className="mt-2">
        The link may be wrong, or the program may no longer be listed.
      </p>
      <p className="mt-4">
        <Link href="/explore" className={linkClass}>
          Explore programs
        </Link>
      </p>
    </>
  );
}
