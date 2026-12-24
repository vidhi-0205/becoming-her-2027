/**
 * Joins conditional class names cleanly without external dependencies.
 */
export function cn(
  ...classes: Array<string | undefined | null | false>
): string {
  return classes.filter(Boolean).join(" ");
}
