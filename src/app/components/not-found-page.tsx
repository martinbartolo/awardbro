import { ArrowLeftIcon } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";

import { DeviceTheme } from "~/app/components/device-theme";
import { RoomCodeForm } from "~/app/components/room-code-form";
import { ShapeMarks } from "~/app/components/shape-marks";
import { Button } from "~/components/ui/button";

/**
 * A page that isn't there: an old QR code, a deleted show or a mistyped link. Says so plainly, and
 * offers the way on: the room-code box, straight away, for a guest with the right code.
 */
export function NotFoundPage({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <>
      <DeviceTheme />
      <main className="bg-background text-foreground flex min-h-dvh w-full flex-col items-center px-5 py-8 sm:py-14">
        <div className="w-full max-w-lg">
          <Button variant="ghost" size="sm" asChild className="-ml-3 h-11">
            <Link href="/">
              <ArrowLeftIcon />
              AwardBro
            </Link>
          </Button>

          <ShapeMarks className="mt-10" />
          <h1 className="mt-5 text-4xl leading-tight font-bold text-balance">
            {title}
          </h1>
          <p className="text-muted-foreground mt-3 mb-8 text-lg leading-snug">
            {children}
          </p>
          <RoomCodeForm page="vote" label="The show's room code" />
        </div>
      </main>
    </>
  );
}
