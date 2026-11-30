"use client";

import { useEffect, useId } from "react";

import { useSearchParams } from "next/navigation";
import { useFormContext } from "react-hook-form";

import { RadioCard } from "~/components/ui/radio-card";
import { type SessionFormValues } from "~/lib/schemas";
import { findTemplate, TEMPLATES, type TemplateSlug } from "~/lib/templates";

/**
 * What a new show starts with: the host's own categories (nothing), or one of the templates. The
 * picked template's categories are listed under the cards.
 */
export function TemplateChoice({
  name,
  value,
  onChange,
}: {
  name: string;
  value: TemplateSlug | undefined;
  onChange: (value: TemplateSlug | undefined) => void;
}) {
  const picked = findTemplate(value);
  const listId = useId();
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">Start with</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        <RadioCard
          name={name}
          title="My own categories"
          description="Add them once the show is made"
          checked={!value}
          onChange={() => onChange(undefined)}
        />
        {TEMPLATES.map(template => (
          <RadioCard
            key={template.slug}
            name={name}
            title={template.title}
            description={template.summary}
            checked={value === template.slug}
            onChange={() => onChange(template.slug)}
            describedBy={value === template.slug ? listId : undefined}
          />
        ))}
      </div>
      {picked && (
        <p
          id={listId}
          className="text-muted-foreground mt-3 text-sm leading-snug"
        >
          Starts with {picked.categories.map(c => c.name).join(", ")}. You can
          change, remove or add to them after.
        </p>
      )}
    </fieldset>
  );
}

/**
 * Picks the template a link names (`/create?template=office`, from an ideas page) once the page
 * has loaded, and none when a link names none or an unknown one. Kept apart, inside a Suspense
 * boundary, so the create page stays static.
 */
export function TemplateFromLink() {
  const slug = useSearchParams().get("template");
  const { setValue } = useFormContext<SessionFormValues>();
  useEffect(() => {
    setValue("template", findTemplate(slug)?.slug);
  }, [slug, setValue]);
  return null;
}
