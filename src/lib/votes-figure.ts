/**
 * The homepage's usage figure from the number of votes cast: rounded down to the thousand, and
 * "over" only when there are more than that. Nothing below a thousand, which wouldn't impress.
 */
export function votesFigure(
  votes: number,
): { thousands: number; over: boolean } | null {
  if (votes < 1000) return null;
  const thousands = Math.floor(votes / 1000) * 1000;
  return { thousands, over: votes > thousands };
}
