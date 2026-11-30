"use client";

import { CaretDownIcon, HeartIcon } from "@phosphor-icons/react";
import Link from "next/link";

import { RoomCodeForm } from "~/app/components/room-code-form";
import { ThemeToggle } from "~/app/components/theme-toggle";
import { Button } from "~/components/ui/button";

/**
 * Puts the Manage panel under its button, lined up with its right edge. On a phone, where the
 * button is mid-header, it spans the screen between the margins instead (max-sm:inset-x-5;
 * 40rem is Tailwind's sm). Again on every resize while it's open, so turning a phone moves it too.
 */
function placeManagePanel() {
  const panel = document.getElementById("manage-show");
  const button = document
    .querySelector('[popovertarget="manage-show"]')
    ?.getBoundingClientRect();
  if (!panel || !button) return;
  panel.style.top = `${button.bottom + 8}px`;
  panel.style.right = matchMedia("(min-width: 40rem)").matches
    ? `${Math.max(20, document.documentElement.clientWidth - button.right)}px`
    : "";
}

/** On a resize: straight away, then again once the header's buttons have eased into place */
const placeManagePanelSoon = () => {
  placeManagePanel();
  setTimeout(placeManagePanel, 200);
};

/**
 * The homepage's header: the name, and the way back in for hosts (their room code opens the
 * manage page) beside the Support link and the light or dark toggle. The room-code card is a native popover, so Escape and a
 * click outside close it.
 */
export function LandingHeader() {
  return (
    <header className="mx-auto flex h-18 w-full max-w-7xl items-center justify-between px-5 sm:px-8">
      <Link
        href="/"
        className="focus-visible:ring-ring rounded-md text-xl font-bold focus-visible:ring-2 focus-visible:outline-none"
      >
        AwardBro
      </Link>
      <nav aria-label="Main" className="flex items-center gap-1">
        <Button variant="ghost" size="sm" popoverTarget="manage-show">
          {/* Shorter on a narrow phone, so the header fits beside the name */}
          <span className="hidden min-[400px]:inline">Manage your show</span>
          <span className="min-[400px]:hidden">Manage</span>
          <CaretDownIcon />
        </Button>
        <Button asChild variant="ghost" size="sm">
          <a
            href="https://ko-fi.com/1martin"
            target="_blank"
            rel="noopener noreferrer"
          >
            <HeartIcon />
            {/* Only the heart on a phone, so the header fits on the narrowest */}
            <span className="max-sm:sr-only">Support</span>
          </a>
        </Button>
        <ThemeToggle />
      </nav>

      <div
        id="manage-show"
        popover="auto"
        // Placed under its button while open, and straight to the room code as it opens
        onToggle={event => {
          if (event.newState !== "open") {
            window.removeEventListener("resize", placeManagePanelSoon);
            return;
          }
          placeManagePanel();
          window.addEventListener("resize", placeManagePanelSoon);
          event.currentTarget.querySelector("input")?.focus();
        }}
        className="bg-card text-card-foreground shadow-lift rounded-panel inset-auto top-18 right-5 m-0 w-[min(26rem,calc(100vw-2.5rem))] border-0 p-5 max-[359px]:p-4 max-sm:inset-x-5 max-sm:w-auto"
      >
        <p className="mb-3 font-semibold">
          Enter your show&apos;s room code to manage it
        </p>
        <RoomCodeForm
          page="manage"
          label="Your show's room code"
          placeholder="Room code"
        />
      </div>
    </header>
  );
}
