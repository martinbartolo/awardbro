import { showPreview } from "~/server/show-preview";

export { contentType, size } from "~/server/preview-card";
export const alt = "A show on the big screen, on AwardBro";

export default async function Image({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  return showPreview((await params).code, {
    line: "Put it on the TV. The live count and the reveal play here.",
    fallbackTitle: "The big screen.",
  });
}
