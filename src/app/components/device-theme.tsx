"use client";

import { useSyncExternalStore } from "react";

import { FollowDeviceTheme } from "~/app/components/theme-toggle";
import { DEVICE_THEME_SCRIPT } from "~/lib/device-theme-script";

const noSubscription = () => () => undefined;

/**
 * Gives a page on the visitor's own device (the vote page, and the host views through their
 * layout) the device's light or dark theme. Every screen under it follows, the password form
 * included.
 *
 * On a full load, the inline script sets it before the first paint, so a light device never
 * flashes dark; it's fixed text, with nothing from a visitor in it. On a client navigation the
 * script isn't rendered (React won't run a script it creates, and warns about it):
 * FollowDeviceTheme sets the theme before that paint instead, keeps it in step, and takes it off
 * when the page closes.
 */
export function DeviceTheme() {
  // False on the server and while hydrating its HTML, true when mounted by a client navigation
  const mountedOnClient = useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );
  return (
    <>
      {!mountedOnClient && (
        <script dangerouslySetInnerHTML={{ __html: DEVICE_THEME_SCRIPT }} />
      )}
      <FollowDeviceTheme />
    </>
  );
}
