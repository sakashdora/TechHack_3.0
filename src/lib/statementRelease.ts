/**
 * The brochure releases the full problem statements at the pre-event workshop on 29 January 2027.
 * It gives no time, so 10:00 AM IST is a placeholder: set PROBLEM_STATEMENTS_RELEASE_AT on the server to change it.
 */
export const STATEMENT_RELEASE_AT = '2027-01-29T10:00:00+05:30';
export const STATEMENT_RELEASE_LABEL = '29 January 2027';

/** Server and build only. An unreadable override keeps the statements hidden. */
export function statementsReleased(now = Date.now()): boolean {
  return now >= Date.parse(process.env.PROBLEM_STATEMENTS_RELEASE_AT || STATEMENT_RELEASE_AT);
}
