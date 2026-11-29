"use client";

import { ArrowCounterClockwiseIcon, TrashIcon } from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";

import { ConfirmButton } from "~/app/components/confirm-button";
import { TooltipButton } from "~/components/ui/tooltip-button";
import { useShowChange } from "~/lib/hooks/useShowChange";
import {
  updateCategory,
  withoutCategory,
  withoutVotes,
} from "~/lib/show-changes";
import { useTRPC } from "~/trpc/react";

/** Removes every vote in a category, after the host confirms */
export function ResetCategoryVotesButton({
  categoryId,
}: {
  categoryId: string;
}) {
  const trpc = useTRPC();
  const showChange = useShowChange();
  // Its scores go to 0 straight away (an aggregate's follow once the server has answered)
  const resetCategoryVotes = useMutation(
    trpc.award.resetCategoryVotes.mutationOptions({
      ...showChange(
        (categories, { categoryId: id }: { categoryId: string }) =>
          updateCategory(categories, id, withoutVotes),
        "Couldn't reset this category's votes. Try again.",
      ),
      onSuccess: () => {
        toast.success("Votes reset for this category");
      },
    }),
  );

  return (
    <ConfirmButton
      title="Reset category votes?"
      description="This removes every vote in this category. It can't be undone."
      confirmLabel="Reset Votes"
      onConfirm={() => resetCategoryVotes.mutate({ categoryId })}
    >
      <TooltipButton
        variant="ghost"
        size="iconSm"
        tooltip="Reset category votes"
        aria-label="Reset category votes"
      >
        <ArrowCounterClockwiseIcon />
      </TooltipButton>
    </ConfirmButton>
  );
}

/** Deletes a category with its nominations and votes, after the host confirms */
export function DeleteCategoryButton({ categoryId }: { categoryId: string }) {
  const trpc = useTRPC();
  const showChange = useShowChange();
  // Gone straight away, from its aggregates' sources too (their copies follow once the server
  // has answered)
  const deleteCategory = useMutation(
    trpc.award.deleteCategory.mutationOptions(
      showChange(
        (categories, { id }: { id: string }) => withoutCategory(categories, id),
        "Couldn't delete the category. Try again.",
      ),
    ),
  );

  return (
    <ConfirmButton
      title="Delete category?"
      description="This deletes the category and its votes. It can't be undone."
      confirmLabel="Delete Category"
      onConfirm={() => deleteCategory.mutate({ id: categoryId })}
    >
      <TooltipButton
        variant="ghost"
        size="iconSm"
        tooltip="Delete category"
        aria-label="Delete category"
        className="hover:text-destructive"
      >
        <TrashIcon />
      </TooltipButton>
    </ConfirmButton>
  );
}
