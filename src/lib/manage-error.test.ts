import { describe, expect, it } from "vitest";

import {
  describeError,
  describeManageError,
  type ManageError,
} from "./manage-error";

const error = (message: string, code?: string, zodError?: object) =>
  ({
    message,
    data: code ? { code, zodError: zodError ?? null } : undefined,
  }) as ManageError;

describe("describeManageError", () => {
  it("reports lost access with the server's message, ignoring the fallback", () => {
    expect(
      describeManageError(
        error(
          "Enter the show's password again to make changes.",
          "UNAUTHORIZED",
        ),
        "Couldn't delete the category. Try again.",
      ),
    ).toEqual({
      accessLost: true,
      message: "Enter the show's password again to make changes.",
    });
  });

  it("shows a refusal the server explains, over the fallback", () => {
    expect(
      describeManageError(
        error('"Dune" is already in this category', "BAD_REQUEST"),
        "Couldn't add the nomination. Try again.",
      ),
    ).toEqual({
      accessLost: false,
      message: '"Dune" is already in this category',
    });
  });

  it("never shows an empty message (lost access)", () => {
    expect(describeManageError(error("", "UNAUTHORIZED")).message).toBe(
      "Something went wrong. Try again.",
    );
  });
});

describe("describeError", () => {
  it("shows the fallback for a server failure", () => {
    expect(
      describeError(
        error(
          "Couldn't save the nomination. Try again.",
          "INTERNAL_SERVER_ERROR",
        ),
        "Couldn't delete the category. Try again.",
      ),
    ).toBe("Couldn't delete the category. Try again.");
  });

  it("shows the fallback, not a validation dump, for input the server refused", () => {
    expect(
      describeError(
        error('[{"code":"too_big"}]', "BAD_REQUEST", { fieldErrors: {} }),
        "Couldn't add the category. Try again.",
      ),
    ).toBe("Couldn't add the category. Try again.");
  });

  it("says when the request never reached the server, which has no tRPC data", () => {
    expect(describeError(error("Failed to fetch"), "Couldn't save.")).toBe(
      "Couldn't reach AwardBro. Check your connection and try again.",
    );
  });

  it("never shows an empty message", () => {
    expect(describeError(error("", "BAD_REQUEST"))).toBe(
      "Something went wrong. Try again.",
    );
  });
});
