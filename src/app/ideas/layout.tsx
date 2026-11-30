import { BackHome } from "~/app/components/back-home";
import { DeviceTheme } from "~/app/components/device-theme";
import { ShapeMarks } from "~/app/components/shape-marks";
import { ThemeToggle } from "~/app/components/theme-toggle";

/** The award ideas pages: a column like the create page's, with the way home and the theme */
export default function IdeasLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <DeviceTheme />
      <main className="bg-background text-foreground flex min-h-screen w-full flex-col items-center px-5 py-8 sm:py-14">
        <div className="w-full max-w-2xl">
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
