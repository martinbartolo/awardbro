import { HOME_HEADLINE, HOME_IMAGE, HOME_LINE } from "~/lib/site";
import { previewCard } from "~/server/preview-card";

export { contentType, size } from "~/server/preview-card";
export const alt = HOME_IMAGE.alt;

/** The homepage's preview, and every page's without one of its own. Drawn at build time. */
export default function Image() {
  return previewCard(HOME_HEADLINE, HOME_LINE);
}
