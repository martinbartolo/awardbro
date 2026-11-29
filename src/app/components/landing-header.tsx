"use client";

import { useState } from "react";

import { CaretDownIcon, HeartIcon } from "@phosphor-icons/react";
import Link from "next/link";

import { RoomCodeForm } from "~/app/components/room-code-form";
import { Button } from "~/components/ui/button";
import { cn } from "~/lib/utils";

/**
 * The homepage's header: the name, and the way back in for hosts (their room code opens the
 * manage page) beside the Support link
 */
export function LandingHeader() {
  const [managing, setManaging] = useState(false);

  return (
    <header className="relative mx-auto flex h-18 w-full max-w-7xl items-center justify-between px-5 sm:px-8">
      <Link
        href="/"
        className="focus-visible:ring-ring rounded-md text-xl font-bold focus-visible:ring-2 focus-visible:outline-none"
      >
        AwardBro
      </Link>
      <nav className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="sm"
          aria-expanded={managing}
          aria-controls="manage-show"
          onClick={() => setManaging(open => !open)}
        >
          Manage your show
          <CaretDownIcon
            className={cn("transition-transform", managing && "rotate-180")}
          />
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
      </nav>

      {managing && (
        <div
          id="manage-show"
          onKeyDown={event => event.key === "Escape" && setManaging(false)}
          className="bg-card shadow-lift rounded-panel absolute top-16 right-5 z-20 w-[min(26rem,calc(100vw-2.5rem))] p-5 sm:right-8"
        >
          <p className="mb-3 font-semibold">
            Enter your show&apos;s room code to manage it
          </p>
          <RoomCodeForm
            page="manage"
            label="Your show's room code"
            focusOnMount
          />
        </div>
      )}
    </header>
  );
}
