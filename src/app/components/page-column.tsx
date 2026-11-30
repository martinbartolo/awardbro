import { BackHome } from "~/app/components/back-home";
import { DeviceTheme } from "~/app/components/device-theme";
import { ShapeMarks } from "~/app/components/shape-marks";
import { ThemeToggle } from "~/app/components/theme-toggle";
import { cn } from "~/lib/utils";

/**
 * A page of its own in one column (create, the award ideas): the way home and the theme toggle at
 * the top, then the show's shapes over the page's content
 */
export function PageColumn({
  wide = false,
  children,
}: {
  /** For a page with a list to read, rather than a form */
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <>
      <DeviceTheme />
      <main className="bg-background text-foreground flex min-h-screen w-full flex-col items-center px-5 py-8 sm:py-14">
        <div className={cn("w-full", wide ? "max-w-2xl" : "max-w-lg")}>
          <div className="flex items-center justify-between">
            <BackHome />
            <ThemeToggle />
          </div>
          <ShapeMarks className="mt-10" />
          {children}
        </div>
      </main>
    </>
  );
}
