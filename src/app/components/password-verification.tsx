"use client";

import { useEffect, useState, useTransition } from "react";

import { LockSimpleIcon } from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { BackHome } from "~/app/components/back-home";
import { ShapeMarks } from "~/app/components/shape-marks";
import { ThemeToggle } from "~/app/components/theme-toggle";
import { Button } from "~/components/ui/button";
import { pillInput } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { PasswordInput } from "~/components/ui/password-input";
import { describeError } from "~/lib/manage-error";
import { cn } from "~/lib/utils";
import { useTRPC } from "~/trpc/react";

type PasswordVerificationProps = {
  code: string;
  /** The show's name: the username its password is saved under */
  name: string;
  /** Which host page it opens: the setup, or running the show */
  page: "manage" | "run";
};

/**
 * Shown on the manage page when the visitor has no manage-access cookie for this show.
 * A correct password makes the server set the cookie; refreshing then renders the manage UI.
 */
export function PasswordVerification({
  code,
  name,
  page,
}: PasswordVerificationProps) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  // Next to the field it's about, not in a toast that goes; the password stays to correct
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, startRefresh] = useTransition();

  const trpc = useTRPC();
  const verifyAccess = useMutation(
    trpc.award.verifyManageAccess.mutationOptions({
      onSuccess: () => {
        startRefresh(() => router.refresh());
      },
      onError: error => {
        setError(describeError(error, "Couldn't open the show. Try again."));
      },
    }),
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    verifyAccess.mutate({ code, password });
  };

  // Stay in the "verifying" state through the refresh so the form doesn't flash back
  const isVerifying = verifyAccess.isPending || isRefreshing;

  // The password was right, but the refreshed page still shows this form: the browser didn't
  // keep the access cookie. Say so, and make the form usable again (the password stays, so
  // the host can retry once cookies are allowed).
  const { isSuccess, reset } = verifyAccess;
  useEffect(() => {
    if (isSuccess && !isRefreshing) {
      toast.error(
        "Couldn't sign you in. Allow cookies for this site and try again.",
      );
      reset();
    }
  }, [isSuccess, isRefreshing, reset]);

  return (
    <div className="mx-auto w-full max-w-lg">
      <ShapeMarks className="mt-6" />
      <h1 className="mt-5 text-4xl leading-tight font-bold text-balance">
        {name}
      </h1>
      <p className="text-muted-foreground mt-2 font-medium">
        Room{" "}
        <span className="text-foreground font-bold tracking-wide">{code}</span>
      </p>

      <form
        onSubmit={handleSubmit}
        className="bg-card shadow-soft rounded-panel mt-8 space-y-5 p-6 sm:p-8"
      >
        <ShowUsername value={name} />
        <div className="space-y-2">
          <Label htmlFor="password" className="text-base">
            {page === "run"
              ? "Enter the show's password to run it"
              : "Enter the show's password to set it up"}
          </Label>
          <PasswordInput
            id="password"
            name="password"
            autoComplete="current-password"
            value={password}
            onChange={e => {
              setPassword(e.target.value);
              setError(null);
            }}
            required
            aria-invalid={!!error}
            aria-describedby={error ? "password-error" : undefined}
            className={cn("aria-invalid:border-destructive", pillInput)}
          />
          {error && (
            <p
              id="password-error"
              role="alert"
              className="text-destructive px-4 text-sm font-medium"
            >
              {error}
            </p>
          )}
        </div>
        <Button
          type="submit"
          size="pillLg"
          className="shadow-lift w-full"
          disabled={isVerifying}
        >
          {isVerifying ? "Opening..." : "Open the show"}
        </Button>
        <p className="text-muted-foreground flex items-start gap-2 text-sm leading-snug">
          <LockSimpleIcon className="mt-0.5 size-4 shrink-0" />
          The password was set when the show was created. Without it, the show
          can&apos;t be changed.
        </p>
      </form>
    </div>
  );
}

/**
 * The username that goes with a show's password, for password managers: the show's name, the one
 * thing both the create form and the password form know (the room code doesn't exist until the
 * show is created). Without it, Safari and iCloud Passwords guess the username from the nearest
 * text field, and then offer saved passwords in every text field. Hidden from everyone else:
 * hosts never type it.
 */
export function ShowUsername({ value }: { value: string }) {
  return (
    <input
      type="text"
      name="username"
      autoComplete="username"
      value={value}
      readOnly
      tabIndex={-1}
      aria-hidden
      className="sr-only"
    />
  );
}

/** A host page (manage or run) for a visitor without access to the show: only the password form */
export function PasswordPage({
  code,
  name,
  page,
}: {
  code: string;
  name: string;
  page: "manage" | "run";
}) {
  return (
    <main className="bg-background text-foreground min-h-dvh px-5 py-6 sm:py-10">
      <div className="mx-auto flex w-full max-w-lg justify-between">
        <BackHome />
        <ThemeToggle />
      </div>
      <PasswordVerification code={code} name={name} page={page} />
    </main>
  );
}
