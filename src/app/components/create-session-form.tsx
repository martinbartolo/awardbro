"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRightIcon, LockSimpleIcon } from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";

import { ShowUsername } from "~/app/components/password-verification";
import { Button } from "~/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "~/components/ui/form";
import { Input } from "~/components/ui/input";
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
    <div className="bg-card shadow-soft rounded-panel p-6 sm:p-8">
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
                    placeholder="The Office Awards 2026"
                    className="h-12 rounded-full px-5 text-lg"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <ShowUsername value={name} />
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Password</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    type="password"
                    placeholder="At least 4 characters"
                    autoCapitalize="off"
                    autoComplete="new-password"
                    className="h-12 rounded-full px-5 text-lg"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <p className="text-muted-foreground flex items-center gap-2">
            <LockSimpleIcon className="size-4 shrink-0" />
            Only people with this password can change your show.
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
