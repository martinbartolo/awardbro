"use client";

import { useEffect } from "react";

import {
  hashKey,
  type QueryKey,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import { useShowEvents } from "~/lib/hooks/useShowEvents";
import { type RouterOutputs, useTRPC } from "~/trpc/react";

type Session = RouterOutputs["award"]["getSession"];

/**
 * The show as a host page (the manage page, the run view) has it: rendered on the server, then
 * kept up to date from its live events (`liveCounts` for a page with live vote counts), and, on a
 * page without them (the manage page), when the tab regains focus, for its scores. If the
 * host loses access meanwhile (their manage cookie expires), the show comes back with only public
 * scores, so the page reloads, which shows the password form.
 */
export function useHostShow(
  code: string,
  initialSession: Session,
  { liveCounts }: { liveCounts: boolean },
) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const router = useRouter();
  useShowEvents(code, { liveCounts });
  const { data: session } = useQuery(
    trpc.award.getSession.queryOptions(
      { code },
      {
        initialData: initialSession,
        // The manage page's scores change with votes, which it gets no events for (and which don't
        // change the show's version), so it fetches them again when the host comes back to it.
        // Not while one of the host's actions on the show is on its way: the fetch could bring
        // back the show from before it (the action fetches it as it settles).
        refetchOnWindowFocus: query =>
          !liveCounts &&
          !queryClient
            .getMutationCache()
            .findAll({ status: "pending" })
            .some(
              mutation =>
                !!mutation.options.meta?.holds &&
                hashKey(mutation.options.meta.holds as QueryKey) ===
                  query.queryHash,
            ),
      },
    ),
  );

  const lostAccess = !session.canManage;
  useEffect(() => {
    if (lostAccess) router.refresh();
  }, [lostAccess, router]);

  return session;
}
