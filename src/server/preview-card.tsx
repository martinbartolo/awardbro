import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { THEME_BACKGROUND } from "~/lib/theme-background";

/**
 * A link preview (OpenGraph image, 1200 x 630) in the Podium style: a headline (a show's name, or
 * the homepage's line) over a line saying what the link is for, beside the podium. Drawn per show
 * for the vote page and the big screen, and once at build time for the homepage.
 */

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const font = (weight: 400 | 700) =>
  readFile(join(process.cwd(), `assets/fonts/Fredoka-${weight}.ttf`));
// Read once, when the first image is drawn (so a missing file fails that image, not the server)
let fonts: Promise<[Buffer, Buffer]> | undefined;

export async function previewCard(
  title: string,
  line: string,
  headers?: Record<string, string>,
) {
  const [regular, bold] = await (fonts ??= Promise.all([font(400), font(700)]));
  return new ImageResponse(<Card title={title} line={line} />, {
    ...size,
    fonts: [
      { name: "Fredoka", data: regular, weight: 400, style: "normal" },
      { name: "Fredoka", data: bold, weight: 700, style: "normal" },
    ],
    headers,
  });
}

/** Long names step down, so the longest a show can have (100 characters) fits beside the podium */
const titleSize = (title: string) =>
  title.length > 60 ? 54 : title.length > 30 ? 66 : 84;

function Card({ title, line }: { title: string; line: string }) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        position: "relative",
        background: THEME_BACKGROUND.dark,
        color: "#ffffff",
        fontFamily: "Fredoka",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 72,
          top: 56,
          fontSize: 34,
          fontWeight: 700,
        }}
      >
        AwardBro
      </div>
      <div
        style={{
          position: "absolute",
          left: 72,
          top: 150,
          width: 600,
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div
          style={{
            fontSize: titleSize(title),
            lineHeight: 1.02,
            fontWeight: 700,
            letterSpacing: "-0.02em",
            // A long word (a name without spaces) wraps rather than running over the podium
            wordBreak: "break-word",
          }}
        >
          {title}
        </div>
        <div
          style={{
            marginTop: 26,
            fontSize: 30,
            lineHeight: 1.25,
            color: "#bab8e6",
          }}
        >
          {line}
        </div>
      </div>
      <svg
        style={{ position: "absolute", right: 420, top: 110 }}
        width="26"
        height="26"
        viewBox="0 0 24 24"
      >
        <circle cx="12" cy="12" r="11" fill="#ff7a5c" />
      </svg>
      <svg
        style={{ position: "absolute", right: 120, top: 90 }}
        width="30"
        height="28"
        viewBox="0 0 26 24"
      >
        <path d="M13 1 25 23H1Z" fill="#7c8cff" />
      </svg>
      <svg
        style={{ position: "absolute", right: 300, top: 170 }}
        width="56"
        height="23"
        viewBox="0 0 44 18"
      >
        <path
          d="M3 9q6-8 12 0t12 0t12 0"
          fill="none"
          stroke="#2ec4a6"
          strokeWidth="5"
          strokeLinecap="round"
        />
      </svg>
      <div
        style={{
          position: "absolute",
          right: 64,
          bottom: 0,
          display: "flex",
          alignItems: "flex-end",
          gap: 14,
        }}
      >
        <Column height={210} colour="#2ec4a6" />
        <Column height={290} colour="#ff8fc6" />
        <Column height={380} colour="#ffc93c" crown />
      </div>
    </div>
  );
}

function Column({
  height,
  colour,
  crown,
}: {
  height: number;
  colour: string;
  crown?: boolean;
}) {
  return (
    <div
      style={{
        width: 118,
        height,
        background: colour,
        borderRadius: "22px 22px 0 0",
        display: "flex",
        justifyContent: "center",
        position: "relative",
      }}
    >
      {crown && (
        <svg
          style={{ position: "absolute", top: -74 }}
          width="84"
          height="58"
          viewBox="0 0 64 44"
        >
          <path
            d="M6 38 L2 10 L18 22 L32 4 L46 22 L62 10 L58 38 Z"
            fill={colour}
          />
        </svg>
      )}
    </div>
  );
}
