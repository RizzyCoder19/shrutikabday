export const EXPERIENCE_SCENES = [
  "BLACK_INTRO",
  "SPIDERMAN",
  "GIRL_BEHIND_NAME",
  "TWO_YEARS_AGO",
  "INSTAGRAM_ARCHIVE",
  "FLOWER_GARDEN",
  "MEMORY_CONSTELLATION",
  "HEART_TREE",
  "BIRTHDAY_CAKE",
  "LETTER",
  "WRAP_UP",
  "MEMORY_GALAXY",
] as const;

export type ExperienceScene = (typeof EXPERIENCE_SCENES)[number];

export const SCENE_METADATA: Record<
  ExperienceScene,
  { number: string; title: string }
> = {
  BLACK_INTRO: { number: "01", title: "A Little Surprise" },
  SPIDERMAN: { number: "02", title: "When Fate Has Other Plans" },
  GIRL_BEHIND_NAME: { number: "03", title: "The Girl Behind the Name" },
  TWO_YEARS_AGO: { number: "04", title: "Where It All Began" },
  INSTAGRAM_ARCHIVE: { number: "05", title: "Our Instagram Archive" },
  FLOWER_GARDEN: { number: "06", title: "A Garden of Memories" },
  MEMORY_CONSTELLATION: { number: "07", title: "A Little Gallery of You" },
  HEART_TREE: { number: "08", title: "A Birthday Wish" },
  BIRTHDAY_CAKE: { number: "09", title: "Make a Wish" },
  LETTER: { number: "10", title: "A Letter for You" },
  WRAP_UP: { number: "11", title: "One Last Thing" },
  MEMORY_GALAXY: { number: "12", title: "Your Personal Galaxy" },
};

export const SCENE_TRANSITIONS: Readonly<
  Record<ExperienceScene, readonly ExperienceScene[]>
> = {
  BLACK_INTRO: ["SPIDERMAN"],
  SPIDERMAN: ["GIRL_BEHIND_NAME"],
  GIRL_BEHIND_NAME: ["TWO_YEARS_AGO"],
  TWO_YEARS_AGO: ["INSTAGRAM_ARCHIVE"],
  INSTAGRAM_ARCHIVE: ["FLOWER_GARDEN"],
  FLOWER_GARDEN: ["MEMORY_CONSTELLATION"],
  MEMORY_CONSTELLATION: ["HEART_TREE"],
  HEART_TREE: ["BIRTHDAY_CAKE"],
  BIRTHDAY_CAKE: ["LETTER"],
  LETTER: ["WRAP_UP"],
  WRAP_UP: ["MEMORY_GALAXY"],
  MEMORY_GALAXY: ["BLACK_INTRO"],
};

export function canTransitionScene(
  from: ExperienceScene,
  to: ExperienceScene
): boolean {
  return SCENE_TRANSITIONS[from]?.includes(to) ?? false;
}
