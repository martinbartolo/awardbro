import { ArrowRightIcon } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";

import { DeviceTheme } from "~/app/components/device-theme";
import { LandingHeader } from "~/app/components/landing-header";
import { RoomCodeForm } from "~/app/components/room-code-form";
import { ShapeMark } from "~/app/components/shape-marks";
import { ShowDemo } from "~/app/components/show-demo";
import { Button } from "~/components/ui/button";
import { db } from "~/server/db";

// The vote count below is counted again at most once a day
export const revalidate = 86400;

/**
 * How many votes have been cast, rounded down to the thousand ("Over 7,000"), or nothing while
 * there are fewer than a thousand or the database can't be reached (the page still renders)
 */
async function votesCast() {
  try {
    const votes = await db.vote.count();
    return votes >= 1000 ? Math.floor(votes / 1000) * 1000 : null;
  } catch {
    return null;
  }
}

/** The kinds of category, each as an example award */
const AWARDS = [
  { name: "Best Dance Move", how: "Everyone picks one." },
  { name: "Best Team Photo", how: "Everyone picks a picture." },
  { name: "Best Office Snack", how: "Everyone ranks their top 3." },
  {
    name: "Champion of Champions",
    how: "Adds up the others: no voting, just the reveal.",
  },
];

/** The host's one button, step by step */
const STEPS = ["Open voting", "Close voting", "Reveal the winner", "Next"];

function CreateShowButton() {
  return (
    <Button asChild size="pillLg" className="group shadow-lift w-fit">
      <Link href="/create">
        Create a show
        <ArrowRightIcon
          weight="bold"
          className="transition-transform duration-200 group-hover:translate-x-1"
        />
      </Link>
    </Button>
  );
}

export default async function Page() {
  const votes = await votesCast();

  return (
    <>
      <DeviceTheme />
      <div className="bg-background text-foreground min-h-screen overflow-x-clip">
        <LandingHeader />

        <main>
          {/* The offer beside the show itself */}
          <section
            id="start"
            className="mx-auto grid w-full max-w-7xl items-center gap-12 px-5 pt-6 pb-20 sm:px-8 lg:min-h-[calc(100svh-4.5rem)] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-10 lg:pt-0"
          >
            <div className="flex flex-col">
              <h1 className="text-[2.75rem] leading-[1.02] font-bold tracking-[-0.02em] text-balance sm:text-6xl xl:text-7xl">
                Hand out the awards your group argues about anyway.
              </h1>
              <p className="text-muted-foreground mt-6 max-w-md text-xl leading-snug">
                Make the categories, everyone votes on their phone, and the
                winners rise on the big screen.
              </p>
              <div className="mt-9">
                <CreateShowButton />
              </div>
              <ul className="text-muted-foreground mt-5 flex flex-wrap gap-x-5 gap-y-1">
                {["Free", "No accounts", "Nothing to install"].map(
                  (fact, index) => (
                    <li key={fact} className="flex items-center gap-2">
                      <ShapeMark index={index} className="size-3" />
                      {fact}
                    </li>
                  ),
                )}
              </ul>
              <div className="mt-12 max-w-md">
                <p className="mb-3 font-semibold">
                  At a show? Enter the room code from the big screen
                </p>
                <RoomCodeForm
                  page="vote"
                  label="Room code from the big screen"
                />
              </div>
            </div>
            <ShowDemo />
          </section>

          {/* What a show is made of */}
          <section className="bg-muted">
            <div className="mx-auto grid w-full max-w-7xl gap-10 px-5 py-20 sm:px-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:py-28">
              <div>
                <h2 className="text-4xl leading-tight font-bold text-balance sm:text-5xl">
                  Your jokes, your awards.
                </h2>
                <p className="text-muted-foreground mt-5 max-w-md text-lg leading-snug">
                  Every category is one you make up, for the people in the room.
                  Add the nominations, put them in order, and the show is ready.
                </p>
              </div>
              <ol className="space-y-3">
                {AWARDS.map((award, index) => (
                  <li
                    key={award.name}
                    className="bg-card shadow-soft rounded-panel flex items-baseline gap-4 px-6 py-5 sm:px-7"
                  >
                    <span className="flex h-8 shrink-0 items-center self-start">
                      <ShapeMark index={index} className="size-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-2xl font-bold">
                        {award.name}
                      </span>
                      <span className="text-muted-foreground text-lg">
                        {award.how}
                      </span>
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          </section>

          {/* How the night runs */}
          <section className="mx-auto w-full max-w-7xl px-5 py-20 sm:px-8 lg:py-28">
            <h2 className="max-w-2xl text-4xl leading-tight font-bold text-balance sm:text-5xl">
              One button runs the night.
            </h2>
            <p className="text-muted-foreground mt-5 max-w-xl text-lg leading-snug">
              Run it from your laptop or your phone, one award at a time. Guests
              join by scanning the QR code on the big screen, and the reveal
              does the rest.
            </p>
            <ol className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((step, index) => (
                <li
                  key={step}
                  className={
                    index === 2
                      ? "bg-primary/15 text-primary ring-primary/50 rounded-inner px-5 py-5 text-xl font-bold ring-2 ring-inset"
                      : "bg-muted rounded-inner px-5 py-5 text-xl font-bold"
                  }
                >
                  {step}
                </li>
              ))}
            </ol>
            <dl className="mt-16 grid gap-10 sm:grid-cols-3">
              <div>
                <dt className="text-xl font-bold">Set it up beforehand</dt>
                <dd className="text-muted-foreground mt-2 text-lg leading-snug">
                  Add categories and nominations whenever suits, then press Run
                  the Show on the night.
                </dd>
              </div>
              <div>
                <dt className="text-xl font-bold">Guests join in seconds</dt>
                <dd className="text-muted-foreground mt-2 text-lg leading-snug">
                  They scan the code or type it in. No app, no account, and they
                  stay anonymous.
                </dd>
              </div>
              <div>
                <dt className="text-xl font-bold">You choose the reveal</dt>
                <dd className="text-muted-foreground mt-2 text-lg leading-snug">
                  Show every count, hide the numbers, or crown only the winner.
                </dd>
              </div>
            </dl>
          </section>

          {/* Proof it holds up, and the way in */}
          <section className="bg-muted">
            <div className="mx-auto flex w-full max-w-7xl flex-col items-start px-5 py-20 sm:px-8 lg:py-28">
              <h2 className="max-w-3xl text-4xl leading-tight font-bold text-balance sm:text-5xl">
                Built for a whole room.
              </h2>
              <p className="text-muted-foreground mt-5 max-w-xl text-lg leading-snug">
                Tested with 300 phones voting at once.
                {votes !== null &&
                  ` Over ${votes.toLocaleString("en")} votes cast so far.`}{" "}
                Free, with no accounts, and nothing to hand over: AwardBro keeps
                no personal data and no pictures.
              </p>
              <div className="mt-10">
                <CreateShowButton />
              </div>
            </div>
          </section>
        </main>

        <footer className="text-muted-foreground mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-10 text-sm sm:px-8">
          <span>
            <b className="text-foreground">AwardBro</b> · Made by{" "}
            <a
              href="https://martinbartolo.com"
              className="hover:text-foreground underline underline-offset-4"
            >
              Martin Bartolo
            </a>
          </span>
          <nav className="flex gap-5">
            <a
              href="https://ko-fi.com/1martin"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-foreground"
            >
              Support
            </a>
            <a
              href="https://github.com/martinbartolo/awardbro/issues"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-foreground"
            >
              Report a bug
            </a>
          </nav>
        </footer>
      </div>
    </>
  );
}
