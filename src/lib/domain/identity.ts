/** Identity collected at mandatory onboarding: name, gender, date of birth.
 *  Pure + isomorphic (no server-only imports) so the client form can reuse it. */

export const GENDERS = [
  { id: "female", label: "Female" },
  { id: "male", label: "Male" },
  { id: "nonbinary", label: "Non-binary" },
  { id: "other", label: "Other" },
  { id: "prefer_not", label: "Prefer not to say" },
] as const;

export type Gender = (typeof GENDERS)[number]["id"];
export const GENDER_IDS = GENDERS.map((g) => g.id) as Gender[];

/** 13 is our platform floor (under-13 is blocked). 120 guards typos. */
export const MIN_AGE = 13;
export const MAX_AGE = 120;

/** Whole years between `dob` (YYYY-MM-DD or Date) and `now`. NaN if unparseable. */
export function computeAge(dob: string | Date, now: Date = new Date()): number {
  const d = typeof dob === "string" ? new Date(`${dob}T00:00:00`) : dob;
  if (Number.isNaN(d.getTime())) return NaN;
  let age = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age--;
  return age;
}

const DOB_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Returns an error message, or null when `dob` is a valid date with an allowed age. */
export function dobError(dob: string): string | null {
  if (!dob) return "Enter your date of birth.";
  if (!DOB_RE.test(dob)) return "Enter a valid date of birth.";
  const d = new Date(`${dob}T00:00:00`);
  if (Number.isNaN(d.getTime())) return "Enter a valid date of birth.";
  if (d.getTime() > Date.now()) return "Date of birth can't be in the future.";
  const age = computeAge(dob);
  if (age > MAX_AGE) return "Enter a valid date of birth.";
  if (age < MIN_AGE) return "You must be at least 13 to use PERSONA.";
  return null;
}

export type IdentityLike = { display_name?: string | null; gender?: string | null; date_of_birth?: string | null };

/** True once every mandatory identity field is present. */
export function isProfileComplete(p: IdentityLike | null | undefined): boolean {
  return Boolean(p && p.display_name && p.display_name.trim() && p.gender && p.date_of_birth);
}

export type AgeBand = "kid" | "teen" | "adult";

/** Broad content tier from an age. Drives age-gated content in Phase B.
 *  kid = under 13 (blocked from signup), teen = 13-17, adult = 18+. */
export function ageBand(age: number): AgeBand {
  if (Number.isNaN(age) || age < 13) return "kid";
  if (age < 18) return "teen";
  return "adult";
}

/** The viewer's age band from their profile, or null if DOB missing/invalid. */
export function profileAgeBand(p: IdentityLike | null | undefined): AgeBand | null {
  if (!p?.date_of_birth) return null;
  const age = computeAge(p.date_of_birth);
  return Number.isNaN(age) ? null : ageBand(age);
}

// ---- content ratings (age-gated content) ---------------------------------

export type ContentRating = "everyone" | "teen" | "mature";
export const CONTENT_RATING_IDS: ContentRating[] = ["everyone", "teen", "mature"];
const RATING_ORDER: ContentRating[] = ["everyone", "teen", "mature"];

/** Author-facing rating options. "mature" means mature THEMES (romance, dark,
 *  intense) with no explicit sexual content — it is shown to adults only. */
export const CONTENT_RATINGS: { id: ContentRating; label: string; hint: string }[] = [
  { id: "everyone", label: "Everyone", hint: "Suitable for all ages." },
  { id: "teen", label: "Teen (13+)", hint: "Mild themes - some conflict, light romance." },
  { id: "mature", label: "Mature (18+)", hint: "Mature themes only. No explicit or sexual content." },
];

/** Ratings a viewer in this age band is allowed to see. Unknown/anonymous → safest. */
export function allowedRatingsFor(band: AgeBand | null): ContentRating[] {
  if (band === "adult") return ["everyone", "teen", "mature"];
  if (band === "teen") return ["everyone", "teen"];
  return ["everyone"];
}

/** The highest rating an author in this band may publish at. */
export function maxAuthorRating(band: AgeBand | null): ContentRating {
  return band === "adult" ? "mature" : band === "teen" ? "teen" : "everyone";
}

/** Clamp a requested rating to what this author's age band allows. */
export function clampRating(requested: unknown, band: AgeBand | null): ContentRating {
  const r = (CONTENT_RATING_IDS as string[]).includes(requested as string) ? (requested as ContentRating) : "everyone";
  const max = maxAuthorRating(band);
  return RATING_ORDER.indexOf(r) > RATING_ORDER.indexOf(max) ? max : r;
}
