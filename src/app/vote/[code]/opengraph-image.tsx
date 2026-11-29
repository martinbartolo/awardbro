import { showPreview } from "~/server/show-preview";

export { contentType, size } from "~/server/preview-card";
export const alt = "A show to vote in on AwardBro";

export default async function Image({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  return showPreview((await params).code, {
    line: "Vote from your phone.",
    fallbackTitle: "Your vote is wanted.",
  });
}
