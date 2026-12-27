import { PATHS, type Path } from "./paths";

/** A small label. With a path, it gets that path's color and icon. */
export function Tag({ path, children }: { path?: Path | null; children: React.ReactNode }) {
  const look = path ? PATHS[path] : null;
  const Icon = look?.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold ${look ? `${look.color} text-ink` : "bg-sunken"}`}
    >
      {Icon && <Icon aria-hidden="true" className="size-4 shrink-0" />}
      {children}
    </span>
  );
}

/** A path's icon on its color. */
export function PathIcon({ path }: { path: Path }) {
  const { icon: Icon, color } = PATHS[path];
  return (
    <span
      aria-hidden="true"
      className={`inline-flex size-11 shrink-0 items-center justify-center rounded-control text-ink ${color}`}
    >
      <Icon className="size-6" />
    </span>
  );
}
