import { describe, expect, it } from "vitest";

import { cn, getOrdinal } from "./utils";

describe("getOrdinal", () => {
  it.each([
    [1, "1st"],
    [2, "2nd"],
    [3, "3rd"],
    [4, "4th"],
    [10, "10th"],
    [11, "11th"],
    [12, "12th"],
    [13, "13th"],
    [21, "21st"],
    [22, "22nd"],
    [23, "23rd"],
    [101, "101st"],
    [111, "111th"],
    [112, "112th"],
  ])("writes %i as %s", (n, ordinal) => {
    expect(getOrdinal(n)).toBe(ordinal);
  });
});

describe("cn", () => {
  it("keeps a big-screen text size beside a text colour", () => {
    expect(cn("text-stage-lead", "text-muted-foreground")).toBe(
      "text-stage-lead text-muted-foreground",
    );
  });

  it("lets a later text size replace an earlier one", () => {
    expect(cn("text-stage-body", "text-stage-small")).toBe("text-stage-small");
  });
});
