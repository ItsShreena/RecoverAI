export type ClassValue = string | number | false | null | undefined;

/**
 * Joins truthy class name fragments with a single space.
 * Deliberately minimal — no dependency, no conflict resolution.
 * Keep conditional Tailwind classes non-overlapping at the call site.
 */
export function cn(...values: ClassValue[]): string {
  return values.filter(Boolean).join(' ');
}
