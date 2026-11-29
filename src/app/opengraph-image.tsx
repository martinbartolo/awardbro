import { HOME_IMAGE } from "~/lib/site";
import { previewCard } from "~/server/preview-card";

export { contentType, size } from "~/server/preview-card";
export const alt = HOME_IMAGE.alt;

/** The homepage's preview, and every page's without one of its own. Drawn at build time. */
export default function Image() {
  return previewCard(
    "Hand out the awards your group argues about anyway.",
    "Make the categories, everyone votes on their phone, and the winners rise on the big screen.",
  );
}
