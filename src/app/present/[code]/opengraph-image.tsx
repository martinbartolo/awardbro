import { SCREEN_LINE } from "~/lib/site";
import { showPreview } from "~/server/show-preview";

export { contentType, size } from "~/server/preview-card";
export const alt = "A show on the big screen, on AwardBro";

export default async function Image({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  return showPreview((await params).code, {
    line: SCREEN_LINE,
    fallbackTitle: "The big screen.",
  });
}
