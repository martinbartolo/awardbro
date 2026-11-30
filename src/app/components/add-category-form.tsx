"use client";

import { useState } from "react";

import { zodResolver } from "@hookform/resolvers/zod";
import { PlusIcon } from "@phosphor-icons/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type Control, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";

import {
  CategoryFields,
  type CategoryFieldValues,
} from "~/app/components/category-fields";
import { CATEGORY_TYPES } from "~/app/components/category-type";
import { InlineEditForm } from "~/app/components/inline-edit-form";
import { Button } from "~/components/ui/button";
import { FormField } from "~/components/ui/form";
import { RadioCard } from "~/components/ui/radio-card";
import { type CategoryType } from "~/generated/prisma/enums";
import { useManageErrorHandler } from "~/lib/hooks/useManageErrorHandler";
import { useShowCode } from "~/lib/hooks/useShowChange";
import { categoryFormSchema, type CategoryFormValues } from "~/lib/schemas";
import { useTRPC } from "~/trpc/react";

type SourceOptions = { id: string; name: string }[];

/**
 * Adding a category on the manage page: an "Add category" button that opens the form in place. A
 * new category goes to the end of the running order, just above the button.
 */
export function AddCategory({
  sessionId,
  sourceOptions,
}: {
  sessionId: string;
  /** The categories an aggregate can add up: the show's non-aggregate categories */
  sourceOptions: SourceOptions;
}) {
  // Closed, open, or closed again after being open (focus goes back to the button)
  const [state, setState] = useState<"closed" | "open" | "returned">("closed");

  if (state !== "open") {
    return (
      <Button
        variant="quiet"
        className="hover:border-input rounded-inner h-12 w-full border-dashed"
        onClick={() => setState("open")}
        // eslint-disable-next-line jsx-a11y/no-autofocus -- only when the host closes the form
        autoFocus={state === "returned"}
      >
        <PlusIcon />
        Add category
      </Button>
    );
  }
  return (
    <section
      aria-labelledby="add-category"
      className="bg-card rounded-xl border p-4 sm:p-6"
    >
      <h3 id="add-category" className="mb-4 text-lg font-semibold">
        Add category
      </h3>
      <AddCategoryForm
        sessionId={sessionId}
        sourceOptions={sourceOptions}
        onDone={() => setState("returned")}
      />
    </section>
  );
}

function AddCategoryForm({
  sessionId,
  sourceOptions,
  onDone,
}: {
  sessionId: string;
  sourceOptions: SourceOptions;
  onDone: () => void;
}) {
  const form = useForm<CategoryFormValues>({
    resolver: zodResolver(categoryFormSchema),
    defaultValues: {
      sessionId,
      name: "",
      description: "",
      type: "NORMAL",
      sourceCategories: [],
      rankingTop: 3,
    },
  });
  const type = useWatch({ control: form.control, name: "type" });
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const code = useShowCode();
  const onManageError = useManageErrorHandler();
  // Not shown before the server answers: an aggregate's nominations are copied on the server. The
  // form closes once the show has the new category, so it never looks like it's gone.
  const addCategory = useMutation(
    trpc.award.addCategory.mutationOptions({
      onSuccess: async () => {
        try {
          await queryClient.refetchQueries(
            trpc.award.getSession.queryFilter({ code }),
            { throwOnError: true },
          );
        } catch {
          // Saved, but not loaded: adding it again would make a second one
          toast.error("Category added. Reload the page if it doesn't appear.");
        }
        onDone();
      },
      onError: onManageError(),
    }),
  );

  const onSubmit = (values: CategoryFormValues) =>
    addCategory.mutate({
      ...values,
      // Only the chosen type's own field is sent
      sourceCategories:
        values.type === "AGGREGATE" ? values.sourceCategories : [],
      rankingTop: values.type === "RANKING" ? values.rankingTop : undefined,
    });

  return (
    <InlineEditForm
      form={form}
      onSubmit={onSubmit}
      onCancel={onDone}
      isSaving={addCategory.isPending}
      submitLabel="Add category"
      savingLabel="Adding..."
    >
      <FormField
        control={form.control}
        name="type"
        render={({ field }) => (
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Type</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {(Object.keys(CATEGORY_TYPES) as CategoryType[]).map(option => (
                <TypeChoice
                  key={option}
                  type={option}
                  name={field.name}
                  checked={field.value === option}
                  onChange={() => {
                    field.onChange(option);
                    // Hidden for other types, so a bad value mustn't block them
                    if (option !== "RANKING") form.resetField("rankingTop");
                  }}
                  // An aggregate needs other categories to add up
                  unavailable={
                    option === "AGGREGATE" && sourceOptions.length === 0
                  }
                />
              ))}
            </div>
          </fieldset>
        )}
      />
      <CategoryFields
        control={form.control as unknown as Control<CategoryFieldValues>}
        type={type as CategoryType}
        sourceOptions={sourceOptions}
      />
    </InlineEditForm>
  );
}

/** One category type as a card to pick, with what the type does as its description */
function TypeChoice({
  type,
  name,
  checked,
  onChange,
  unavailable,
}: {
  type: CategoryType;
  name: string;
  checked: boolean;
  onChange: () => void;
  unavailable: boolean;
}) {
  const { label, description, icon } = CATEGORY_TYPES[type];
  return (
    <RadioCard
      name={name}
      title={label}
      description={
        unavailable ? "Add the categories it adds up first." : description
      }
      icon={icon}
      checked={checked}
      onChange={onChange}
      disabled={unavailable}
    />
  );
}
