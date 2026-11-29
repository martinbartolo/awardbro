import { describe, expect, it } from "vitest";

import { votesFigure } from "./votes-figure";

describe("votesFigure", () => {
  it("says nothing below a thousand", () => {
    expect(votesFigure(0)).toBeNull();
    expect(votesFigure(999)).toBeNull();
  });

  it("rounds down to the thousand, and says over only when there are more", () => {
    expect(votesFigure(7674)).toEqual({ thousands: 7000, over: true });
    expect(votesFigure(7000)).toEqual({ thousands: 7000, over: false });
    expect(votesFigure(12001)).toEqual({ thousands: 12000, over: true });
  });
});
