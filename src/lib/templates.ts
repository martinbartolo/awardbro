import { type CategoryType } from "~/generated/prisma/enums";

/** A category a template starts a show with. Nominations are left to the host: they're the group's own. */
type TemplateCategory = {
  name: string;
  /** Aggregates need other categories by id, so templates leave them out */
  type: Exclude<CategoryType, "AGGREGATE">;
  /** Ranking categories only */
  rankingTop?: number;
  /** What it's for, in a line, on the template's ideas page */
  line?: string;
};

export type Template = {
  /** In `/create?template=<slug>` */
  slug: string;
  title: string;
  /** One line under the title, on the create page */
  summary: string;
  /** Its ideas page, `/ideas/<page.slug>` */
  page: {
    slug: string;
    heading: string;
    /** Under the heading, and the page's description for search and link previews */
    intro: string;
  };
  categories: readonly TemplateCategory[];
};

const award = (name: string, line?: string): TemplateCategory => ({
  name,
  type: "NORMAL",
  line,
});
const photo = (
  name: string,
  line = "Add the year's best photos and everyone picks one.",
): TemplateCategory => ({
  name,
  type: "IMAGE",
  line,
});
const top3 = (name: string): TemplateCategory => ({
  name,
  type: "RANKING",
  rankingTop: 3,
  line: "Everyone ranks their favourite three.",
});

/** Ready sets of categories a show can start with, in the order the create page offers them */
export const TEMPLATES = [
  {
    slug: "office",
    title: "Office party",
    summary: "End-of-year awards for your team",
    page: {
      slug: "office-awards",
      heading: "Office award ideas",
      intro:
        "Awards for your team's end-of-year party, from the quiet heroes to the reply-all crowd. Open them as a show, change anything you like, and everyone votes on their phone.",
    },
    categories: [
      award("Unsung Hero", "The one who quietly kept everything running."),
      award("Best Newcomer", "The best thing to join the team this year."),
      award("Team Player of the Year", "Always the first to lend a hand."),
      award("Most Helpful", "The person everyone asks first."),
      award("Funniest Person", "Made the long days shorter."),
      award("Moment of the Year", "The day everyone still talks about."),
      award("Most Likely to Reply All", "Every inbox has felt it."),
      photo("Photo of the Year"),
      top3("Top 3 Moments of the Year"),
    ],
  },
  {
    slug: "friends",
    title: "Friends",
    summary: "Your group's year in review",
    page: {
      slug: "friends-awards",
      heading: "Award ideas for friends",
      intro:
        "Awards for your group's year in review, from the best night out to the one who's always late. Open them as a show, change anything you like, and everyone votes on their phone.",
    },
    categories: [
      award("Friend of the Year", "The one who showed up for everyone."),
      award(
        "Moment of the Year",
        "The story you'll still be telling next year.",
      ),
      award("Funniest Moment", "The one that still makes you laugh."),
      award("Best Night Out", "The night that went better than planned."),
      award("Best Advice", "The words that actually helped."),
      award(
        "Biggest Glow-Up",
        "New job, new look or new hobby. Whoever changed the most.",
      ),
      award("Most Likely to Be Late", "You already know who."),
      photo("Photo of the Year"),
      top3("Top 3 Memories"),
    ],
  },
  {
    slug: "family",
    title: "Family",
    summary: "For Christmas or a family get-together",
    page: {
      slug: "family-awards",
      heading: "Family award ideas",
      intro:
        "Awards for Christmas or a family get-together, from the best cook to the first one asleep on the sofa. Open them as a show, change anything you like, and everyone votes on their phone.",
    },
    categories: [
      award("Best Host", "Whose door is always open."),
      award("Best Cook", "The dish everyone asks for again."),
      award("Best Gift Giver", "Somehow always gets it right."),
      award("Unsung Hero", "Did the washing up without being asked."),
      award("Funniest Family Moment", "The story that comes up every year."),
      award(
        "Most Likely to Fall Asleep on the Sofa",
        "Usually before the film starts.",
      ),
      photo("Photo of the Year"),
      top3("Top 3 Moments"),
    ],
  },
  {
    slug: "sports-team",
    title: "Sports team",
    summary: "End-of-season awards",
    page: {
      slug: "sports-team-awards",
      heading: "Sports team award ideas",
      intro:
        "End-of-season awards for your team, from player of the season to the last one to training. Open them as a show, change anything you like, and everyone votes on their phone.",
    },
    categories: [
      award("Player of the Season", "Made the biggest difference all season."),
      award("Most Improved", "Came the furthest since the first game."),
      award("Best Teammate", "Lifts everyone around them."),
      award("Unsung Hero", "Did the work nobody saw."),
      award(
        "Play of the Season",
        "The goal, save or moment everyone remembers.",
      ),
      award("Best Celebration", "Full marks for effort."),
      award("Most Likely to Be Late to Training", "Always has a reason."),
      photo(
        "Photo of the Season",
        "Add the season's best photos and everyone picks one.",
      ),
      top3("Top 3 Games"),
    ],
  },
  {
    slug: "oscars",
    title: "Oscars night",
    summary: "Everyone picks their winners as the ceremony goes",
    page: {
      slug: "oscars-night",
      heading: "Oscars night awards",
      intro:
        "Categories for an Oscars watch party. Add the nominees, everyone picks their winners on their phone, and the big screen shows who called it.",
    },
    categories: [
      award("Best Picture"),
      award("Best Director"),
      award("Best Actress"),
      award("Best Actor"),
      award("Best Supporting Actress"),
      award("Best Supporting Actor"),
      photo(
        "Best Dressed on the Red Carpet",
        "Add photos from the red carpet and everyone picks a favourite.",
      ),
      award(
        "Best Speech of the Night",
        "The one that made the room go quiet, or laugh.",
      ),
      award("Biggest Snub", "The film or star that deserved a nomination."),
      top3("Top 3 Films of the Year"),
    ],
  },
] as const satisfies readonly Template[];

export type TemplateSlug = (typeof TEMPLATES)[number]["slug"];

export const TEMPLATE_SLUGS = TEMPLATES.map(t => t.slug) as [
  TemplateSlug,
  ...TemplateSlug[],
];

/** The template with this slug, or undefined for an unknown one (such as a mistyped link) */
export const findTemplate = (slug: string | null | undefined) =>
  TEMPLATES.find(t => t.slug === slug);

/** The template whose ideas page this is */
export const findTemplatePage = (pageSlug: string) =>
  TEMPLATES.find(t => t.page.slug === pageSlug);

/** The award ideas index */
export const IDEAS_PATH = "/ideas";

/** A template's ideas page */
export const ideasPath = (template: Template) =>
  `${IDEAS_PATH}/${template.page.slug}`;
