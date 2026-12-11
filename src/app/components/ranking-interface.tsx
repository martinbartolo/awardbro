"use client";

import { useState } from "react";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { describeError } from "~/lib/manage-error";
import { optimistic } from "~/lib/optimistic";
import { rankingPlaces } from "~/lib/scoring";
import { cn, getOrdinal } from "~/lib/utils";
import { useTRPC } from "~/trpc/react";

import {
  type MyVotes,
  type MyVotesProps,
  type Nomination,
  PinnedAction,
  PlacePill,
  QuietButton,
  Tick,
  tileClass,
  TileText,
  VoteStages,
} from "./vote-parts";

type Ranking = {
  nominationId: string;
  rank: number;
};

/**
 * Ranking the top N: the voter taps nominations in order, each tapped tile showing its place,
 * and taps one again to take it out. The pinned button sends the ranking once it's complete.
 */
export function RankingInterface({
  nominations,
  categoryId,
  rankingTop,
  myVotes,
  myVotesKey,
  closed,
  revealed,
}: {
  nominations: Nomination[];
  categoryId: string;
  rankingTop: number;
  /** Voting has closed: show the voter's ranking without the form */
  closed: boolean;
  /** The results are on the big screen */
  revealed: boolean;
} & MyVotesProps) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  // The ranking that counts, best first, each with its place as it was sent (a nomination the
  // host has deleted since is gone from it, and the others keep their places)
  const ranked = (myVotes ?? [])
    .filter((v): v is Ranking => v.rank !== null)
    .sort((a, b) => a.rank - b.rank);
  const placed = ranked.flatMap(({ nominationId, rank }) => {
    const nomination = nominations.find(n => n.id === nominationId);
    return nomination ? [{ nomination, rank }] : [];
  });
  // As it counts: a pick the host has deleted since is out of it, so a change starts without it
  const saved = placed.map(p => p.nomination.id);

  // The ranking being made, before it's sent: null when the voter isn't making one (the ranking
  // in shows instead). A change starts from the ranking in, so swapping two places is two taps
  // out and two in, not the whole ranking again.
  const [order, setOrder] = useState<string[] | null>(null);
  // Once voting closes, drop anything unsent: the voter sees what was counted
  if (closed && order) setOrder(null);
  const changing = !!order && saved.length > 0;

  // The ranking shows as in straight away. If saving fails, the voter is back on their
  // ranking, so they can try again.
  const submitRanking = useMutation(
    trpc.award.submitRanking.mutationOptions(
      optimistic<{ rankings: Ranking[] }, MyVotes, { message: string }>({
        queryClient,
        queryKey: myVotesKey,
        change: (_before, { rankings }) =>
          [...rankings].sort((a, b) => a.rank - b.rank),
        // The ranking replaces the voter's whole ranking, so the server has exactly this
        refetch: false,
        onError: (error, { rankings }) => {
          // Unless they've started a new ranking meanwhile: that one stays
          setOrder(
            current =>
              current ??
              [...rankings]
                .sort((a, b) => a.rank - b.rank)
                .map(r => r.nominationId),
          );
          toast.error(
            describeError(error, "Your ranking didn't go in. Try again."),
          );
        },
      }),
    ),
  );

  // Without any the host has deleted since: they have no tile to tap out
  const current = (order ?? []).filter(id =>
    nominations.some(n => n.id === id),
  );
  // Every nomination, when there are fewer than the places
  const places = rankingPlaces(rankingTop, nominations.length);
  const complete = places > 0 && current.length === places;
  // The same ranking as the one in changes nothing, unless a deleted pick left a gap in its
  // places: sending it again closes the gap
  const unchanged =
    current.join() === saved.join() && placed.every((p, i) => p.rank === i + 1);
  const toggle = (id: string) => {
    if (!current.includes(id) && complete) {
      // Said rather than ignored: the tile still answers the tap
      toast(`Your top ${places} is full. Tap a placed one to take it out.`, {
        id: "ranking-full",
      });
      return;
    }
    setOrder(
      current.includes(id)
        ? current.filter(other => other !== id)
        : [...current, id],
    );
  };
  // One ranking on its way at a time, so the last one sent is the one that counts
  const sending = submitRanking.isPending;
  const send = () => {
    if (!complete || unchanged || sending) return;
    setOrder(null);
    submitRanking.mutate({
      categoryId,
      rankings: current.map((nominationId, i) => ({
        nominationId,
        rank: i + 1,
      })),
    });
  };
  const label = () => {
    if (sending) return "Saving your last ranking...";
    if (places === 0) return "Nothing to rank yet";
    if (!complete) return `Pick ${places - current.length} more`;
    return unchanged
      ? "That's your ranking already"
      : `Submit my top ${places}`;
  };

  return (
    <VoteStages
      noun="ranking"
      summary={
        placed.length > 0 && (
          // The ranking as it counts: small tiles with their places, as on the ranking screen
          <ol className="w-full space-y-2 text-left">
            {placed.map(({ nomination, rank }) => (
              <li
                key={nomination.id}
                className="bg-card text-card-foreground shadow-soft flex items-center gap-3 rounded-[16px] px-3 py-2.5"
              >
                <PlacePill place={rank} />
                <span className="min-w-0 font-semibold break-words">
                  {nomination.name}
                </span>
              </li>
            ))}
          </ol>
        )
      }
      loaded={!!myVotes}
      closed={closed}
      revealed={revealed}
      editing={!!order}
      onChange={() => setOrder(saved)}
    >
      <p className="text-muted-foreground mb-5 text-lg leading-snug">
        {places === 0
          ? "The nominations aren't in yet."
          : `Tap your top ${places} in order. ${getOrdinal(1)} place gets ${rankingTop} points.`}
        {changing &&
          " Tap a place to take it out. Your ranking stays until you send a new one."}
      </p>
      <div className="grid gap-3">
        {nominations.map(nomination => {
          const place = current.indexOf(nomination.id) + 1;
          return (
            <button
              key={nomination.id}
              type="button"
              aria-pressed={place > 0}
              onClick={() => toggle(nomination.id)}
              className={cn(
                tileClass(place > 0),
                "flex min-h-16 items-center gap-4 px-[18px] py-3",
              )}
            >
              <TileText nomination={nomination} picked={place > 0} />
              {place ? (
                // One width for every place, so the badges line up
                <span className="bg-primary-foreground text-primary grid h-9 w-13 shrink-0 place-items-center rounded-full text-base font-bold">
                  {getOrdinal(place)}
                </span>
              ) : (
                // Not placed yet: the same ring as a single pick's tiles
                <Tick checked={false} />
              )}
            </button>
          );
        })}
      </div>
      <PinnedAction
        disabled={!complete || unchanged || sending}
        onClick={send}
        below={
          (current.length > 0 || changing) && (
            <div className="flex flex-wrap justify-center gap-x-6">
              {current.length > 0 && (
                <QuietButton onClick={() => setOrder([])}>
                  Start again
                </QuietButton>
              )}
              {changing && (
                <QuietButton onClick={() => setOrder(null)}>
                  Keep my ranking
                </QuietButton>
              )}
            </div>
          )
        }
      >
        {label()}
      </PinnedAction>
    </VoteStages>
  );
}
