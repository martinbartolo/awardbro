import { PageColumn } from "~/app/components/page-column";

import { CreateSessionForm } from "../components/create-session-form";

/** Creating a show: its name and its password, then straight to setting it up */
export function CreatePageContent() {
  return (
    <PageColumn>
      <h1 className="mt-5 text-4xl leading-tight font-bold text-balance sm:text-5xl">
        Name your show
      </h1>
      <p className="text-muted-foreground mt-3 mb-8 text-lg leading-snug">
        It gets a room code for your guests. Start from a set of categories, or
        make your own.
      </p>

      <CreateSessionForm />
    </PageColumn>
  );
}
