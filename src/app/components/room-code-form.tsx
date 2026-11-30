"use client";

import { useId, useState, useTransition } from "react";

import { CircleNotchIcon } from "@phosphor-icons/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { TRPCClientError } from "@trpc/client";
import { useRouter } from "next/navigation";

import { Button } from "~/components/ui/button";
import { Input, pillInput } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { EXAMPLE_CODE, normalizeRoomCode, ROOM_CODE } from "~/lib/join";
import { cn } from "~/lib/utils";
import { type AppRouter } from "~/server/api/root";
import { useTRPC } from "~/trpc/react";

const BUTTON_LABELS = { vote: "Join", manage: "Manage" };
/** What to try after a code that finds no show: where the right one is */
const MISS_HINTS = {
  vote: "Check the code on the big screen, or ask the host to spell it out.",
  manage: "Check the code on your show's big screen.",
};

/**
 * Someone enters a show's room code and goes to its vote page (voters, with the code from the big
 * screen) or its manage page (hosts, who find their show by its code).
 */
export function RoomCodeForm({
  page,
  label,
  placeholder = `Room code, e.g. ${EXAMPLE_CODE}`,
}: {
  page: "vote" | "manage";
  /** Read out by screen readers; the form shows only the placeholder */
  label: string;
  placeholder?: string;
}) {
  const router = useRouter();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const id = useId();
  const [code, setCode] = useState("");
  const [isOpening, startOpening] = useTransition();
  const buttonLabel = BUTTON_LABELS[page];

  const findShow = useMutation({
    mutationFn: (code: string) =>
      queryClient.fetchQuery(
        trpc.award.findShow.queryOptions({ code }, { retry: false }),
      ),
    onSuccess: show => startOpening(() => router.push(`/${page}/${show.code}`)),
  });
  // Also while the page opens, so the button can't be pressed twice
  const isBusy = findShow.isPending || isOpening;
  const canSubmit = code.trim() !== "" && !isBusy;
  // "No show has that code"; anything else (a network error, or input the server refused) gets a
  // general message instead of the raw error
  const notFound =
    findShow.error instanceof TRPCClientError &&
    (findShow.error as TRPCClientError<AppRouter>).data?.code === "NOT_FOUND";
  // A miss says what to try: something that isn't a room code is mistyped, else it's the wrong one
  const tried = findShow.variables ? normalizeRoomCode(findShow.variables) : "";
  const error = !findShow.error
    ? null
    : notFound
      ? tried === EXAMPLE_CODE
        ? "That's the example. Enter the code on the big screen."
        : ROOM_CODE.test(tried)
          ? `No show has the code ${tried}. ${MISS_HINTS[page]}`
          : "Room codes are 4 letters and numbers, never 0, 1, I, L, O or U."
      : "Couldn't look up that show. Try again.";
  const errorId = `${id}-error`;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (canSubmit) findShow.mutate(code);
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2">
      <Label htmlFor={id} className="sr-only">
        {label}
      </Label>
      <div className="flex gap-2">
        <Input
          id={id}
          value={code}
          onChange={e => {
            setCode(e.target.value);
            // Not while looking up, which would let the old lookup open its show later
            if (!isBusy) findShow.reset();
          }}
          placeholder={placeholder}
          maxLength={200}
          className={cn(
            pillInput,
            "aria-invalid:border-destructive aria-invalid:ring-destructive/25 min-w-0 flex-1 font-semibold tracking-[0.08em] uppercase placeholder:font-normal placeholder:tracking-normal placeholder:normal-case aria-invalid:ring-2",
          )}
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          aria-invalid={!!error}
          aria-describedby={error ? errorId : undefined}
        />
        <Button
          type="submit"
          disabled={!canSubmit}
          // Quiet beside the page's one main action (Create a show)
          variant="quiet"
          size="pill"
          // Narrower on the narrowest phones, so the field beside it keeps its placeholder
          className="max-[359px]:px-4"
        >
          {isBusy && <CircleNotchIcon className="animate-spin" />}
          {buttonLabel}
        </Button>
      </div>
      {error && (
        <p id={errorId} role="alert" className="text-destructive px-4 text-sm">
          {error}
        </p>
      )}
    </form>
  );
}
