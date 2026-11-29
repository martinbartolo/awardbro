import { db } from "~/server/db";
import { previewCard } from "~/server/preview-card";
import { findShowByUrl } from "~/server/shows";

// Show names don't change, but a deleted show's code can be given to a new one
const CACHE =
  "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800";

/**
 * A shared show link's preview: the show's name over the line for its page. A link to a show
 * that isn't there gets the page's general headline.
 */
export async function showPreview(
  code: string,
  { line, fallbackTitle }: { line: string; fallbackTitle: string },
) {
  const show = await findShowByUrl(db, code);
  return previewCard(show?.name ?? fallbackTitle, line, {
    "Cache-Control": CACHE,
  });
}
