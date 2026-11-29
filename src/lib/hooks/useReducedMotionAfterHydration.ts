import { useSyncExternalStore } from "react";

import { useReducedMotion } from "motion/react";

const noSubscription = () => () => undefined;

/**
 * Whether the device asks for reduced motion, but false until the page has hydrated: the server
 * can't know, so the first render must match what it sent (motion's useReducedMotion reads the
 * device's setting straight away, which would make the first render differ). For pages that the
 * server renders with motion in mind, such as the homepage's demos.
 */
export function useReducedMotionAfterHydration() {
  const reduceMotion = useReducedMotion();
  const hydrated = useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );
  return hydrated && reduceMotion === true;
}
