import { ArrowRightIcon } from "@phosphor-icons/react/dist/ssr";
import { type Metadata } from "next";
import Link from "next/link";

import { DeviceTheme } from "~/app/components/device-theme";
import { LandingHeader } from "~/app/components/landing-header";
import { CategoryKinds, RunDemo } from "~/app/components/landing-parts";
import { RoomCodeForm } from "~/app/components/room-code-form";
import { ShapeMark, ShapeMarks } from "~/app/components/shape-marks";
import { ShowDemo } from "~/app/components/show-demo";
import { Button } from "~/components/ui/button";
import { SITE_DESCRIPTION, SITE_TITLE } from "~/lib/site";

import ogImage from "./opengraph-image.png";

// Next.js replaces the layout's openGraph rather than merging it, so it's whole here
export const metadata: Metadata = {
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: "AwardBro",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    url: "/",
    images: [
      {
        url: ogImage.src,
        width: ogImage.width,
        height: ogImage.height,
      },
    ],
  },
};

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

export default function Page() {
  return (
    <>
      <DeviceTheme />
      <div className="bg-background text-foreground min-h-screen overflow-x-clip">
        <LandingHeader />

        <main>
          {/* The offer beside the show itself */}
          <section className="mx-auto grid w-full max-w-7xl items-center gap-12 px-5 pt-6 pb-20 sm:px-8 lg:min-h-[calc(100svh-4.5rem)] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-10 lg:pt-0">
            <div className="flex flex-col">
              <h1 className="text-5xl leading-[1.02] font-bold tracking-[-0.02em] text-balance sm:text-6xl xl:text-7xl">
                Your group&apos;s awards night, sorted.
              </h1>
              <p className="text-muted-foreground mt-6 max-w-md text-xl leading-snug">
                Make up the categories, everyone votes on their phone, and the
                winners are revealed one by one on the big screen.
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
              {/* Old /join links land here (next.config.js) */}
              <div id="join" className="mt-12 max-w-md scroll-mt-6">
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
            <div className="mx-auto grid w-full max-w-7xl items-center gap-10 px-5 py-20 sm:px-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:py-28">
              <div>
                <h2 className="text-4xl leading-tight font-bold text-balance sm:text-5xl">
                  Your jokes, your awards.
                </h2>
                <p className="text-muted-foreground mt-5 max-w-md text-lg leading-snug">
                  Every category is one you make up, for the people in the room.
                  Pick one, pick a picture, rank a top 3, or add up the others
                  into a grand prize.
                </p>
              </div>
              <CategoryKinds />
            </div>
          </section>

          {/* How the night runs */}
          <section className="mx-auto grid w-full max-w-7xl items-center gap-10 px-5 py-20 sm:px-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:py-28">
            <div>
              <h2 className="text-4xl leading-tight font-bold text-balance sm:text-5xl">
                Just press next. The room does the rest.
              </h2>
              <p className="text-muted-foreground mt-5 max-w-md text-lg leading-snug">
                Set it up beforehand, then run it from your laptop or phone, one
                award at a time. Guests join by scanning the QR code on the big
                screen. At each reveal, show every count, hide the numbers, or
                crown only the winner.
              </p>
            </div>
            <RunDemo />
          </section>

          {/* Any size of crowd, and the way in */}
          <section className="bg-muted">
            <div className="mx-auto flex w-full max-w-3xl flex-col items-center px-5 py-20 text-center sm:px-8 lg:py-28">
              <ShapeMarks />
              <h2 className="mt-6 text-4xl leading-tight font-bold text-balance sm:text-5xl">
                Room for everyone.
              </h2>
              <p className="text-muted-foreground mt-5 max-w-xl text-lg leading-snug text-balance">
                From a dinner party to a whole company, everyone joins with the
                room code and votes at once. Free, and nobody signs up.
              </p>
              <div className="mt-10">
                <CreateShowButton />
              </div>
            </div>
          </section>
        </main>

        {/* One quiet row: the name, then the links, brighter on hover */}
        <footer className="text-muted-foreground mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-x-8 gap-y-3 px-5 py-10 text-sm sm:px-8">
          <span className="text-foreground font-bold">AwardBro</span>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2">
            <a
              href="https://ko-fi.com/1martin"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-foreground -my-3 inline-block py-3"
            >
              Support
            </a>
            <a
              href="https://github.com/martinbartolo/awardbro/issues"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-foreground -my-3 inline-block py-3"
            >
              Report a bug
            </a>
            <a
              href="https://martinbartolo.com"
              className="hover:text-foreground -my-3 inline-block py-3"
            >
              Made by Martin Bartolo
            </a>
          </nav>
        </footer>
      </div>
    </>
  );
}
