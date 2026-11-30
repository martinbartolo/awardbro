import { describe, expect, it } from "vitest";

import { withoutRoomCode } from "~/lib/analytics";

describe("withoutRoomCode", () => {
  it("replaces a show page's room code", () => {
    expect(withoutRoomCode("https://www.awardbro.com/vote/K7QF")).toBe(
      "https://www.awardbro.com/vote/[code]",
    );
    expect(withoutRoomCode("https://www.awardbro.com/present/K7QF")).toBe(
      "https://www.awardbro.com/present/[code]",
    );
    expect(withoutRoomCode("https://www.awardbro.com/manage/K7QF/run")).toBe(
      "https://www.awardbro.com/manage/[code]/run",
    );
    expect(withoutRoomCode("https://www.awardbro.com/Vote/K7QF")).toBe(
      "https://www.awardbro.com/vote/[code]",
    );
  });

  it("leaves other pages as they are", () => {
    for (const url of [
      "https://www.awardbro.com/",
      "https://www.awardbro.com/create",
      "https://www.awardbro.com/voters",
    ]) {
      expect(withoutRoomCode(url)).toBe(url);
    }
  });
});
