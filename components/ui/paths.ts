import {
  Banknote,
  BriefcaseBusiness,
  Gift,
  GraduationCap,
  PiggyBank,
  type LucideIcon,
} from "lucide-react";
import type { Program } from "@/lib/data/schema";

type Look = { label: string; icon: LucideIcon; color: string };

/** One color and icon for each path, wherever it shows up. */
export const PATHS = {
  trades: { label: "Career training", icon: BriefcaseBusiness, color: "bg-trades" },
  college: { label: "Pre-college", icon: GraduationCap, color: "bg-college" },
  free: { label: "Free", icon: Gift, color: "bg-free" },
  earn: { label: "Get paid to learn", icon: Banknote, color: "bg-earn" },
  aid: { label: "Paying for it", icon: PiggyBank, color: "bg-aid" },
} satisfies Record<string, Look>;

export type Path = keyof typeof PATHS;

export function categoryPath(category: NonNullable<Program["category"]>): Path {
  return category === "pre_college" ? "college" : "trades";
}

/** Null for programs that charge, which have no path of their own. */
export function costPath(cost: Program["cost"]["type"]): Path | null {
  if (cost === "free") return "free";
  return cost === "paid_to_learn" ? "earn" : null;
}
