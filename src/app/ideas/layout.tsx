import { PageColumn } from "~/app/components/page-column";

export default function IdeasLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <PageColumn wide>{children}</PageColumn>;
}
