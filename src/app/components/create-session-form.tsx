"use client";

import { Suspense } from "react";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRightIcon, LockSimpleIcon } from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";

import { ShowUsername } from "~/app/components/password-verification";
import {
  TemplateChoice,
  TemplateFromLink,
} from "~/app/components/template-choice";
import { Button } from "~/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "~/components/ui/form";
import { Input, pillInput } from "~/components/ui/input";
import { PasswordInput } from "~/components/ui/password-input";
import { describeError } from "~/lib/manage-error";
import { sessionFormSchema, type SessionFormValues } from "~/lib/schemas";
import { useTRPC } from "~/trpc/react";

export function CreateSessionForm() {
  const router = useRouter();
  const form = useForm<SessionFormValues>({
    resolver: zodResolver(sessionFormSchema),
    defaultValues: {
      name: "",
      password: "",
    },
  });

  // Saved by password managers as the password's username, as on the manage page's password form
  const name = useWatch({ control: form.control, name: "name" });

  const trpc = useTRPC();
  const createSession = useMutation(
    trpc.award.createSession.mutationOptions({
      onSuccess: data => {
        router.push(`/manage/${data.code}`);
      },
      onError: error => {
        toast.error(
          describeError(error, "Couldn't create your show. Try again."),
        );
      },
    }),
  );

  const onSubmit = (values: SessionFormValues) => {
    createSession.mutate(values);
  };

  return (
    <div className="bg-card shadow-soft rounded-panel p-5 sm:p-8">
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Name</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    // Said as an example, so it doesn't read as a name already filled in
                    placeholder="e.g. The Office Awards 2026"
                    className={pillInput}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="template"
            render={({ field }) => (
              <TemplateChoice
                name={field.name}
                value={field.value}
                onChange={field.onChange}
              />
            )}
          />
          <Suspense>
            <TemplateFromLink />
          </Suspense>

          <ShowUsername value={name} />
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Password</FormLabel>
                <FormControl>
                  <PasswordInput
                    {...field}
                    placeholder="At least 4 characters"
                    autoCapitalize="off"
                    autoComplete="new-password"
                    className={pillInput}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <p className="text-muted-foreground flex items-start gap-2 leading-snug">
            <LockSimpleIcon className="mt-1 size-4 shrink-0" />
            <span>
              Only people with this password can change your show. There&apos;s
              no way to reset it, so pick one you&apos;ll remember, or let your
              password manager save it.
            </span>
          </p>

          <Button
            type="submit"
            size="pillLg"
            className="shadow-lift group w-full"
            disabled={createSession.isPending}
          >
            {createSession.isPending ? "Creating..." : "Create the show"}
            {!createSession.isPending && (
              <ArrowRightIcon
                weight="bold"
                className="transition-transform duration-200 group-hover:translate-x-1"
              />
            )}
          </Button>
        </form>
      </Form>
    </div>
  );
}
