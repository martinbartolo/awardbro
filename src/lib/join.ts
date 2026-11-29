/** Each page of a show, by its room code */
export const showPaths = {
  vote: (code: string) => `/vote/${code}`,
  manage: (code: string) => `/manage/${code}`,
  run: (code: string) => `/manage/${code}/run`,
  present: (code: string) => `/present/${code}`,
};

/**
 * What a room code looks like: 4 of the characters generate_room_code() draws from, without the
 * easily confused 0/O, 1/I/L and U (checked against the database by shows.integration.test.ts)
 */
export const ROOM_CODE = /^[2-9A-HJKMNP-TV-Z]{4}$/;

/**
 * The room code in examples: the homepage's demo and the room-code box's placeholder. It looks
 * like any code but has an L, which real codes never do, so nobody who types it lands in a
 * stranger's show.
 */
export const EXAMPLE_CODE = "K7LQ";

/** A show's vote page, where voters join it */
export const voteUrl = (origin: string, code: string) =>
  `${origin}${showPaths.vote(code)}`;

/**
 * A room code as stored, from what someone typed: without spaces and in capitals. A pasted vote
 * link works too, such as www.awardbro.com/vote/K7QF.
 */
export const normalizeRoomCode = (input: string) =>
  (input.split(/[?#]/)[0]!.split("/").filter(Boolean).at(-1) ?? "")
    .replace(/\s+/g, "")
    .toUpperCase();
