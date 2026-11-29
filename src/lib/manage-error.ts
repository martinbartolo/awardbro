import { type TRPCClientErrorLike } from "@trpc/client";

import { type AppRouter } from "~/server/api/root";

export type ManageError = TRPCClientErrorLike<AppRouter>;

const GENERIC_MESSAGE = "Something went wrong. Try again.";
const OFFLINE_MESSAGE =
  "Couldn't reach AwardBro. Check your connection and try again.";

/** Errors whose message the server writes for the host: why the action was refused */
const EXPLAINED = new Set([
  "BAD_REQUEST",
  "CONFLICT",
  "NOT_FOUND",
  "TOO_MANY_REQUESTS",
]);

/**
 * What to tell someone whose action failed. A refusal the server explains (a duplicate name, a
 * category that moved on, voting that has closed) shows its own message; anything else shows
 * `fallback` ("Couldn't …"), and an error that never reached the server says so. Never the raw
 * error ("Failed to fetch", a validation dump).
 */
/** A failed request's error: a tRPC error has `data`, one that never reached the server none */
type FailedRequest = {
  message: string;
  data?: { code?: string; zodError?: unknown } | null;
};

export function describeError(error: FailedRequest, fallback?: string) {
  const { data } = error;
  if (!data) return OFFLINE_MESSAGE;
  const explained =
    data.code && EXPLAINED.has(data.code) && !data.zodError && error.message;
  return explained ? error.message : (fallback ?? GENERIC_MESSAGE);
}

/**
 * What the manage page shows for a failed action (see describeError). `accessLost` means the
 * host's manage access is gone (the cookie expired while the page was open), so the page should
 * show the password form again, with the server's message.
 */
export const describeManageError = (error: ManageError, fallback?: string) =>
  error.data?.code === "UNAUTHORIZED"
    ? { accessLost: true, message: error.message || GENERIC_MESSAGE }
    : { accessLost: false, message: describeError(error, fallback) };
