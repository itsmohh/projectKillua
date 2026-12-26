import Link from "next/link";

export default function ProgramNotFound() {
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">
        We can&apos;t find that program
      </h1>
      <p className="mt-2">
        The link may be wrong, or the program may no longer be listed.
      </p>
      <p className="mt-4">
        <Link href="/explore" className="underline underline-offset-4">
          Explore programs
        </Link>
      </p>
    </>
  );
}
