import { ArrowRightIcon } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";

import { Button } from "~/components/ui/button";

/** The big button to the create page: the homepage's, and an ideas page's with its template */
export function CreateShowButton({
  href = "/create",
  children = "Create a show",
}: {
  href?: string;
  children?: React.ReactNode;
}) {
  return (
    <Button asChild size="pillLg" className="group shadow-lift w-fit">
      <Link href={href}>
        {children}
        <ArrowRightIcon
          weight="bold"
          className="transition-transform duration-200 group-hover:translate-x-1"
        />
      </Link>
    </Button>
  );
}
