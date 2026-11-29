import { ArrowLeftIcon } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";

import { DeviceTheme } from "~/app/components/device-theme";
import { ShapeMarks } from "~/app/components/shape-marks";
import { Button } from "~/components/ui/button";

import { CreateSessionForm } from "../components/create-session-form";

/** Creating a show: its name and its password, then straight to setting it up */
export function CreatePageContent() {
  return (
    <>
      <DeviceTheme />
      <main className="bg-background text-foreground flex min-h-screen w-full flex-col items-center px-5 py-8 sm:py-14">
        <div className="w-full max-w-lg">
          <Button variant="ghost" size="sm" asChild className="-ml-3">
            <Link href="/">
              <ArrowLeftIcon />
              AwardBro
            </Link>
          </Button>

          <ShapeMarks className="mt-10" />
          <h1 className="mt-5 text-4xl leading-tight font-bold text-balance sm:text-5xl">
            Name your show
          </h1>
          <p className="text-muted-foreground mt-3 mb-8 text-lg leading-snug">
            It gets a room code for your guests. Next, you add the categories.
          </p>

          <CreateSessionForm />
        </div>
      </main>
    </>
  );
}
