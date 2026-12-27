import { repository } from "@/lib/data/repository";

/** Every career field, for the pages under /career-training/[field]. */
export async function fieldParams() {
  return Object.keys(await repository.getTrades()).map((field) => ({ field }));
}

/** Null when there's no such field. */
export async function findField(key: string) {
  const fields = await repository.getTrades();
  return Object.hasOwn(fields, key) ? fields[key] : null;
}
