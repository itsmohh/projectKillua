"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { recordPageView, startAnalytics } from "@/lib/analytics";

/** Counts page views, without cookies. See lib/analytics.ts. */
export function Analytics() {
  const path = usePathname();
  useEffect(startAnalytics, []);
  useEffect(() => recordPageView(path), [path]);
  return null;
}
