import { type CategoryType } from "~/generated/prisma/enums";

/** A category a template starts a show with. Nominations are left to the host: they're the group's own. */
type TemplateCategory = {
  name: string;
  /** Aggregates need other categories by id, so templates leave them out */
  type: Exclude<CategoryType, "AGGREGATE">;
  /** Ranking categories only */
  rankingTop?: number;
};

type Template = {
  /** In `/create?template=<slug>` */
  slug: string;
  title: string;
  /** One line under the title, on the create page */
  summary: string;
  categories: readonly TemplateCategory[];
};

const photo = (name: string): TemplateCategory => ({ name, type: "IMAGE" });
const top3 = (name: string): TemplateCategory => ({
  name,
  type: "RANKING",
  rankingTop: 3,
});
const awards = (...names: string[]): TemplateCategory[] =>
  names.map(name => ({ name, type: "NORMAL" }));

/** Ready sets of categories a show can start with, in the order the create page offers them */
export const TEMPLATES = [
  {
    slug: "office",
    title: "Office party",
    summary: "End-of-year awards for your team",
    categories: [
      ...awards(
        "Unsung Hero",
        "Best Newcomer",
        "Team Player of the Year",
        "Most Helpful",
        "Funniest Person",
        "Moment of the Year",
        "Most Likely to Reply All",
      ),
      photo("Photo of the Year"),
      top3("Top 3 Moments of the Year"),
    ],
  },
  {
    slug: "friends",
    title: "Friends",
    summary: "Your group's year in review",
    categories: [
      ...awards(
        "Friend of the Year",
        "Moment of the Year",
        "Funniest Moment",
        "Best Night Out",
        "Best Advice",
        "Biggest Glow-Up",
        "Most Likely to Be Late",
      ),
      photo("Photo of the Year"),
      top3("Top 3 Memories"),
    ],
  },
  {
    slug: "family",
    title: "Family",
    summary: "For Christmas or a family get-together",
    categories: [
      ...awards(
        "Best Host",
        "Best Cook",
        "Best Gift Giver",
        "Unsung Hero",
        "Funniest Family Moment",
        "Most Likely to Fall Asleep on the Sofa",
      ),
      photo("Photo of the Year"),
      top3("Top 3 Moments"),
    ],
  },
  {
    slug: "sports-team",
    title: "Sports team",
    summary: "End-of-season awards",
    categories: [
      ...awards(
        "Player of the Season",
        "Most Improved",
        "Best Teammate",
        "Unsung Hero",
        "Play of the Season",
        "Best Celebration",
        "Most Likely to Be Late to Training",
      ),
      photo("Photo of the Season"),
      top3("Top 3 Games"),
    ],
  },
  {
    slug: "oscars",
    title: "Oscars night",
    summary: "Everyone picks their winners as the ceremony goes",
    categories: [
      ...awards(
        "Best Picture",
        "Best Director",
        "Best Actress",
        "Best Actor",
        "Best Supporting Actress",
        "Best Supporting Actor",
      ),
      photo("Best Dressed on the Red Carpet"),
      ...awards("Best Speech of the Night", "Biggest Snub"),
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
