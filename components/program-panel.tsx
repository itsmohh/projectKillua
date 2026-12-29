"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { linkClass } from "@/components/ui/styles";
import type { Program, Provider } from "@/lib/data/schema";
import { similarPrograms, type ProgramSummary } from "@/lib/search";
import { ProgramDetails } from "./program-details";

/** What /programs/<slug>/details.json holds. */
export type ProgramFile = { program: Program; provider: Provider | null; workingPapersRule: string | null };

type Loaded = { slug: string; file: ProgramFile | null };

/** Programs already opened, so going back to one is instant. */
const opened = new Map<string, ProgramFile>();

/** The chosen program, beside the list on wide screens. */
export function ProgramPanel({
  chosen,
  programs,
  today,
}: {
  chosen: ProgramSummary;
  programs: ProgramSummary[];
  today: string;
}) {
  const { slug, title } = chosen;
  const box = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const file = opened.get(slug) ?? (loaded?.slug === slug ? loaded.file : undefined);

  useEffect(() => {
    box.current?.scrollTo({ top: 0 });
    if (opened.has(slug)) return;
    const controller = new AbortController();
    fetch(`/programs/${slug}/details.json`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
      })
      .then((file: ProgramFile) => {
        opened.set(slug, file);
        setLoaded({ slug, file });
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoaded({ slug, file: null });
      });
    return () => controller.abort();
  }, [slug]);

  return (
    <div
      ref={box}
      id={PANEL_ID}
      role="region"
      aria-label={title}
      // It scrolls by itself, so keyboards need to be able to reach it.
      tabIndex={0}
      className="sticky top-0 h-dvh overflow-y-auto px-10 pt-6 pb-16 focus-visible:-outline-offset-2 xl:px-14"
    >
      {file ? (
        <ProgramDetails
          panel
          program={file.program}
          provider={file.provider}
          similar={similarPrograms(programs, slug)}
          workingPapersRule={file.workingPapersRule}
          today={today}
        />
      ) : file === undefined ? (
        <p role="status" className="text-muted">
          Loading {title}…
        </p>
      ) : (
        <p role="alert">
          This program couldn&apos;t be loaded here.{" "}
          <Link href={`/programs/${slug}`} className={linkClass}>
            Open its page
          </Link>
        </p>
      )}
    </div>
  );
}

export const PANEL_ID = "program-panel";
