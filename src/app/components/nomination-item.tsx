"use client";

import { useState } from "react";

import { zodResolver } from "@hookform/resolvers/zod";
import { PencilSimpleIcon } from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { InlineEditForm } from "~/app/components/inline-edit-form";
import { NominationActions } from "~/app/components/nomination-actions";
import { NominationDescription } from "~/app/components/nomination-description";
import {
  NominationFields,
  usePicture,
} from "~/app/components/nomination-fields";
import { TooltipButton } from "~/components/ui/tooltip-button";
import { type CategoryType } from "~/generated/prisma/enums";
import { useShowChange } from "~/lib/hooks/useShowChange";
import {
  nominationFieldsSchema,
  type NominationFieldValues,
} from "~/lib/schemas";
import { isAdding, updateNomination } from "~/lib/show-changes";
import { cn, listFormat } from "~/lib/utils";
import { useTRPC } from "~/trpc/react";

type Nomination = { id: string; name: string; description: string | null };

/**
 * A nomination on the manage page, as a row of its category's list: its name, description (a
 * thumbnail for a picture) and score, with buttons to edit it in place or delete it. Nominations
 * of an aggregate are copies of its sources', so they can't be edited there.
 */
export function NominationItem({
  nomination,
  categoryType,
  isImage,
  score,
}: {
  nomination: Nomination;
  categoryType: CategoryType;
  /** Whether its category shows pictures (see showsPictures) */
  isImage: boolean;
  /** Its score with its unit, such as "3 votes" */
  score: string;
}) {
  const [editing, setEditing] = useState(false);
  // Shown straight away while the server adds it (AddNomination)
  const adding = isAdding(nomination);

  return (
    <li className="px-4 py-2 sm:px-5">
      {editing ? (
        <EditNominationForm
          nomination={nomination}
          categoryType={categoryType}
          onDone={() => setEditing(false)}
        />
      ) : (
        // A picture's row is one line, centred on the picture; otherwise the first line (the name,
        // its score and the actions) lines up, with any description under it
        <div
          className={cn("flex gap-3", isImage ? "items-center" : "items-start")}
        >
          {isImage && (
            <NominationDescription
              description={nomination.description}
              isImage
              thumbnail
              // Big enough to tell the photos apart: the whole photo, in a square
              imageClassName="size-16 shrink-0 [&_img]:rounded-sm"
            />
          )}
          <div className="min-w-0 flex-1">
            {/* The name and its score on one baseline, as tall as the action buttons */}
            <div className="flex items-baseline gap-3 py-1">
              <div className="min-w-0 flex-1 font-medium break-words">
                {nomination.name}
              </div>
              <span className="text-muted-foreground text-xs whitespace-nowrap">
                {adding ? "Adding..." : score}
              </span>
            </div>
            {!isImage && (
              <NominationDescription
                description={nomination.description}
                thumbnail
                className="text-muted-foreground line-clamp-1 text-xs"
                imageClassName="mt-1 h-10 w-14"
              />
            )}
          </div>
          {/* Nothing to edit or delete until the server has it */}
          <div
            className={cn("flex shrink-0 gap-1", adding && "invisible")}
            aria-hidden={adding || undefined}
          >
            {categoryType === "AGGREGATE" ? (
              // No editing an aggregate's copy, but the same columns as the other categories
              <span className="size-11 sm:size-8" />
            ) : (
              <TooltipButton
                variant="ghost"
                size="iconSm"
                tooltip="Edit nomination"
                aria-label={`Edit ${nomination.name}`}
                onClick={() => setEditing(true)}
              >
                <PencilSimpleIcon />
              </TooltipButton>
            )}
            <NominationActions
              nominationId={nomination.id}
              nominationName={nomination.name}
              nominationDescription={nomination.description}
              isImage={isImage}
            />
          </div>
        </div>
      )}
    </li>
  );
}

function EditNominationForm({
  nomination,
  categoryType,
  onDone,
}: {
  nomination: Nomination;
  categoryType: CategoryType;
  onDone: () => void;
}) {
  const isImageCategory = categoryType === "IMAGE";
  const form = useForm<NominationFieldValues>({
    resolver: zodResolver(nominationFieldsSchema),
    defaultValues: {
      name: nomination.name,
      description: nomination.description ?? "",
    },
  });
  const trpc = useTRPC();
  const showChange = useShowChange();
  // The nomination shows its new name and description straight away (an image link as typed,
  // until the server has turned it into the picture's address). The form stays open until the
  // server has saved them, so a refused change keeps what was typed.
  const update = useMutation(
    trpc.award.updateNomination.mutationOptions({
      ...showChange(
        (
          categories,
          values: { id: string; name: string; description?: string },
        ) =>
          updateNomination(categories, values.id, n => ({
            ...n,
            name: values.name,
            description: values.description ?? n.description,
          })),
      ),
      onSuccess: ({ nomination: saved, mergedIn }) => {
        if (mergedIn.length) {
          toast.info(
            `"${saved.name}" now counts together with the other "${saved.name}" in ${listFormat.format(mergedIn)}`,
          );
        } else {
          toast.success("Nomination updated");
        }
        onDone();
      },
    }),
  );

  const { picture, canSave } = usePicture(
    form,
    isImageCategory,
    nomination.description,
  );

  const onSubmit = (values: NominationFieldValues) => {
    if (!canSave()) return;
    update.mutate({ ...values, id: nomination.id });
  };

  return (
    <InlineEditForm
      form={form}
      onSubmit={onSubmit}
      onCancel={onDone}
      isSaving={update.isPending}
    >
      <NominationFields control={form.control} picture={picture} />
      <p className="text-muted-foreground text-sm">
        Votes for this nomination are kept.
      </p>
    </InlineEditForm>
  );
}
