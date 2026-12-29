/**
 * The brochure releases the full problem statements at the pre-event workshop on 29 January 2027.
 * It gives no time, so 10:00 AM IST is a placeholder: set PROBLEM_STATEMENTS_RELEASE_AT on the server to change it.
 */
export const STATEMENT_RELEASE_AT = '2027-01-29T10:00:00+05:30';
export const STATEMENT_RELEASE_LABEL = '29 January 2027';

/** auto: by date. released: opened early by an organiser. locked: kept hidden whatever the date. */
export const STATEMENT_MODES = ['auto', 'released', 'locked'] as const;
export type StatementMode = (typeof STATEMENT_MODES)[number];

/** Server and build only. An unreadable override keeps the statements hidden. */
export function statementsReleased(now = Date.now(), mode: StatementMode = 'auto'): boolean {
  if (mode !== 'auto') return mode === 'released';
  return now >= Date.parse(process.env.PROBLEM_STATEMENTS_RELEASE_AT || STATEMENT_RELEASE_AT);
}
