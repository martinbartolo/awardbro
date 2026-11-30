import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

export const env = createEnv({
  /**
   * Specify your server-side environment variables schema here. This way you can ensure the app
   * isn't built with invalid env vars.
   */
  server: {
    DATABASE_URL: z.url(),
    // Direct (unpooled) connection: migrations, and listening for live events (event-hub.ts)
    DATABASE_DIRECT_URL: z.url(),
    // "pg" for a plain Postgres server (the end-to-end tests); Neon's serverless driver otherwise
    DATABASE_DRIVER: z.literal("pg").optional(),
    // Signs manage-access cookies. Generate with: openssl rand -base64 32
    AUTH_SECRET: z.string().min(32),
    // Set by Vercel on its builds: turns on Web Analytics and Speed Insights (site-analytics.tsx)
    VERCEL: z.literal("1").optional(),
  },

  /**
   * Specify your client-side environment variables schema here. This way you can ensure the app
   * isn't built with invalid env vars. To expose them to the client, prefix them with
   * `NEXT_PUBLIC_`.
   */
  client: {
    // NEXT_PUBLIC_CLIENTVAR: z.string(),
  },

  /**
   * You can't destruct `process.env` as a regular object in the Next.js edge runtimes (e.g.
   * middlewares) or client-side so we need to destruct manually.
   */
  runtimeEnv: {
    DATABASE_URL: process.env.DATABASE_URL,
    DATABASE_DIRECT_URL: process.env.DATABASE_DIRECT_URL,
    DATABASE_DRIVER: process.env.DATABASE_DRIVER,
    AUTH_SECRET: process.env.AUTH_SECRET,
    VERCEL: process.env.VERCEL,
  },
  /**
   * Run `build` or `dev` with `SKIP_ENV_VALIDATION` to skip env validation. This is especially
   * useful for Docker builds.
   */
  skipValidation: !!process.env.SKIP_ENV_VALIDATION,
  /**
   * Makes it so that empty strings are treated as undefined. `SOME_VAR: z.string()` and
   * `SOME_VAR=''` will throw an error.
   */
  emptyStringAsUndefined: true,
});
