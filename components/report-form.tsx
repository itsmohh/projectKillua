"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useActionState, useEffect, useRef, useState } from "react";
import { sendReport, type ReportState } from "@/app/(listings)/report/actions";
import { MAX_MESSAGE_LENGTH, TRAP_FIELD } from "@/lib/reports";

type Option = { slug: string; label: string };

const fieldClass =
  "mt-1 block w-full rounded-lg border border-zinc-500 bg-background px-3 py-2.5 text-base";
const linkClass =
  "text-blue-700 underline underline-offset-4 dark:text-blue-400";

export function ReportForm({ options }: { options: Option[] }) {
  const [program, setProgram] = useState("");
  const [round, setRound] = useState(0);

  return (
    <>
      {/* Only the browser knows the URL. The form stays outside, so it also
          works without JavaScript. */}
      <Suspense fallback={null}>
        <ProgramFromUrl onChange={setProgram} />
      </Suspense>
      {/* A new key starts a fresh form. */}
      <Form
        key={`${program} ${round}`}
        options={options}
        program={options.some(({ slug }) => slug === program) ? program : ""}
        onAnother={() => setRound(round + 1)}
      />
    </>
  );
}

/** Program pages link here as /report?program=… */
function ProgramFromUrl({ onChange }: { onChange: (program: string) => void }) {
  const program = useSearchParams().get("program") ?? "";
  useEffect(() => onChange(program), [program, onChange]);
  return null;
}

function Form({
  options,
  program,
  onAnother,
}: {
  options: Option[];
  program: string;
  onAnother: () => void;
}) {
  const [state, action, isSending] = useActionState<ReportState, FormData>(
    sendReport,
    { status: "empty" },
  );
  const failed = state.status === "failed" ? state : null;
  const thanks = useRef<HTMLDivElement>(null);
  const messageBox = useRef<HTMLTextAreaElement>(null);

  // The form is gone or has an error, so move keyboard and screen reader users there.
  useEffect(() => {
    if (state.status === "sent") thanks.current?.focus();
    if (state.status === "failed") messageBox.current?.focus();
  }, [state]);

  if (state.status === "sent") {
    return (
      <div ref={thanks} tabIndex={-1} className="mt-6 rounded-lg bg-zinc-100 p-4 dark:bg-zinc-900">
        <h2 className="text-xl font-semibold">Thank you!</h2>
        <p className="mt-2">
          We got your report, and we&apos;ll check it. You&apos;re helping other
          people get the right facts.
        </p>
        <p className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
          {state.program ? (
            <Link href={`/programs/${state.program}`} className={linkClass}>
              Back to the program
            </Link>
          ) : (
            <Link href="/explore" className={linkClass}>
              Explore programs
            </Link>
          )}
          <button type="button" onClick={onAnother} className={linkClass}>
            Report something else
          </button>
        </p>
      </div>
    );
  }

  return (
    <form action={action} className="mt-6 space-y-5">
      <div>
        <label htmlFor="program" className="font-medium">
          Which program is it about?
        </label>
        <select
          // A new default only applies when the field is new.
          key={failed?.program ?? program}
          id="program"
          name="program"
          defaultValue={failed?.program ?? program}
          className={fieldClass}
        >
          <option value="">Something else on the site</option>
          {options.map(({ slug, label }) => (
            <option key={slug} value={slug}>
              {label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="message" className="font-medium">
          What&apos;s wrong?
        </label>
        <p id="message-help" className="text-sm">
          If you can, tell us where you saw the right information. Please
          don&apos;t include your name, email, phone number or anything else
          about you.
        </p>
        <textarea
          ref={messageBox}
          id="message"
          name="message"
          required
          rows={6}
          maxLength={MAX_MESSAGE_LENGTH}
          defaultValue={failed?.message}
          aria-describedby={failed ? "message-error message-help" : "message-help"}
          aria-invalid={failed ? true : undefined}
          className={fieldClass}
        />
        {failed && (
          <p id="message-error" className="mt-2 font-medium text-red-700 dark:text-red-400">
            {failed.error}
          </p>
        )}
      </div>

      {/* A trap for spam bots. See lib/reports.ts. */}
      <div aria-hidden="true" className="absolute -left-[9999px]">
        <label htmlFor={TRAP_FIELD}>Leave this empty</label>
        <input id={TRAP_FIELD} name={TRAP_FIELD} type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <button
        type="submit"
        disabled={isSending}
        className="w-full rounded-lg bg-blue-700 px-6 py-3 font-semibold text-white hover:bg-blue-800 disabled:opacity-70 sm:w-auto"
      >
        {isSending ? "Sending…" : "Send report"}
      </button>
      <p className="text-sm">
        We save only your message, the program you picked and the time you sent
        it.{" "}
        <Link href="/privacy" className={linkClass}>
          Read about privacy
        </Link>
      </p>
    </form>
  );
}
