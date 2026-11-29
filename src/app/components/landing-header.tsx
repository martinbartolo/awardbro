"use client";

import { CaretDownIcon, HeartIcon } from "@phosphor-icons/react";
import Link from "next/link";

import { RoomCodeForm } from "~/app/components/room-code-form";
import { ThemeToggle } from "~/app/components/theme-toggle";
import { Button } from "~/components/ui/button";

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
            Support
          </a>
        </Button>
        <ThemeToggle />
      </nav>

      <div
        id="manage-show"
        popover="auto"
        // Under its button, lined up with its right edge, and straight to the room code as it opens
        onToggle={event => {
          if (event.newState !== "open") return;
          const panel = event.currentTarget;
          const button = document
            .querySelector('[popovertarget="manage-show"]')
            ?.getBoundingClientRect();
          if (button) {
            panel.style.top = `${button.bottom + 8}px`;
            panel.style.right = `${Math.max(20, window.innerWidth - button.right)}px`;
          }
          panel.querySelector("input")?.focus();
        }}
        className="bg-card text-card-foreground shadow-lift rounded-panel inset-auto top-16 right-5 m-0 w-[min(26rem,calc(100vw-2.5rem))] border-0 p-5"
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
