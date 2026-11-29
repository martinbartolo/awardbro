import { describe, expect, it } from "vitest";

import { EXAMPLE_CODE, normalizeRoomCode, ROOM_CODE } from "./join";

describe("normalizeRoomCode", () => {
  it("ignores case and spaces", () => {
    expect(normalizeRoomCode(" g3 4r ")).toBe("G34R");
  });

  it.each([
    "awardbro.com/vote/g34r",
    "https://awardbro.com/vote/G34R/",
    "https://awardbro.com/vote/G34R?x=1#top",
    "https://www.awardbro.com/vote/G34R",
  ])("reads the code from the link %s", link => {
    expect(normalizeRoomCode(link)).toBe("G34R");
  });
});

describe("EXAMPLE_CODE", () => {
  it("can never be a real show's code", () => {
    expect(EXAMPLE_CODE).not.toMatch(ROOM_CODE);
  });
});
