import { ArrowLeftIcon } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";

import { Button } from "~/components/ui/button";

/** The way back to the homepage at the top of a page of its own: create, not found, password */
export function BackHome() {
  return (
    <Button variant="ghost" size="sm" asChild className="-ml-3">
      <Link href="/">
        <ArrowLeftIcon />
        AwardBro
      </Link>
    </Button>
  );
}
