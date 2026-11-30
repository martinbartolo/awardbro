import { type Metadata } from "next";

import { ManageShow } from "~/app/components/manage-show";
import { PasswordPage } from "~/app/components/password-verification";
import { ShowCodeProvider } from "~/lib/hooks/useShowChange";
import { hasManageAccess } from "~/server/auth/manage";
import { showPage } from "~/server/shows";
import { api } from "~/trpc/server";

export const metadata: Metadata = {
  title: "Manage your show",
  description:
    "Add the categories and nominations, put them in order, and get the big screen ready.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
    },
  },
};

export default async function ManagePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code, name } = await showPage("manage", (await params).code);

  const session = await api.award.getSession({
    code,
  });

  if (!(await hasManageAccess(code))) {
    return <PasswordPage code={code} name={name} page="manage" />;
  }

  return (
    <ShowCodeProvider value={code}>
      <ManageShow code={code} initialSession={session} />
    </ShowCodeProvider>
  );
}
