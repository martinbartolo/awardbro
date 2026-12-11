import { QueryClient } from "@tanstack/react-query";

export const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        // Pages pass server-rendered data as initialData, so don't refetch it immediately
        staleTime: 30 * 1000,
        // A show's pages are kept up to date by its live events, which say whether the page
        // missed anything when a tab comes back (show-events.ts), so a tab regaining focus
        // doesn't fetch everything again
        refetchOnWindowFocus: false,
      },
    },
  });
