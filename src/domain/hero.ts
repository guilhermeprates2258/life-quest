/* Hero options (R5.1). Values mirror the game prototype's sprite system so the hero chosen here is the one the game
   draws. */
export const HERO_MODELS = {
  m: { label: "Aventureiro", blurb: "Ágil, quatro direções" },
  f: { label: "Guerreira", blurb: "Golpes amplos de espada" },
} as const;
export type HeroModel = keyof typeof HERO_MODELS;

export const HAIRS: Record<HeroModel, readonly (readonly [string, string])[]> = {
  m: [["orig", "Bagunçado"], ["topete", "Topete"], ["buzz", "Raspado"], ["coque", "Coque"], ["afro", "Black power"], ["longo", "Comprido"], ["dreads", "Rastafári"]],
  f: [["cacheado", "Cacheado"], ["longo", "Liso longo"], ["chanel", "Liso curto"], ["rabo", "Rabo de cavalo"], ["trancas", "Tranças"]],
};
export const BEARDS = [[null, "Sem barba"], ["goatee", "Cavanhaque"], ["full", "Barba cheia"]] as const;
export const SKIN = ["#fcdca0", "#e6b993", "#c98f63", "#a06844", "#744a31", "#4e3023"] as const;
export const HAIR_COLORS = ["#2c2632", "#4b3123", "#7b4e2e", "#7d311a", "#d8b466", "#a8a6b0", "#3f5f8f", "#8f4a7a"] as const;
export const EYE_COLORS = ["#7a4a2e", "#3f8f5a", "#2e5887", "#7a5ad0", "#6d8292", "#c07a35"] as const;
export const SIG_COLORS = ["#560b28", "#3f8b85", "#c4553f", "#d6a33e", "#5a74c4", "#8a5bb0", "#4f9a5a"] as const;

export interface HeroChoice {
  model: HeroModel;
  name: string;
  hair: string;
  skin: number;
  hairColor: number;
  eyes: number;
  sig: string;
  beard: string | null;
}

export function validateHero(h: Partial<HeroChoice>): { ok: true; hero: HeroChoice } | { ok: false; message: string } {
  const model = h.model === "f" ? "f" : h.model === "m" ? "m" : null;
  if (!model) return { ok: false, message: "Escolha um modelo." };
  const name = (h.name ?? "").replace(/\s+/g, " ").trim();
  if (name.length < 2 || name.length > 16) return { ok: false, message: "O nome do herói tem de 2 a 16 caracteres." };
  if (!HAIRS[model].some(([k]) => k === h.hair)) return { ok: false, message: "Escolha um cabelo." };
  const inRange = (v: unknown, n: number) => Number.isInteger(v) && (v as number) >= 0 && (v as number) < n;
  if (!inRange(h.skin, SKIN.length) || !inRange(h.hairColor, HAIR_COLORS.length) || !inRange(h.eyes, EYE_COLORS.length)) return { ok: false, message: "Cor inválida." };
  if (!SIG_COLORS.includes(h.sig as (typeof SIG_COLORS)[number])) return { ok: false, message: "Cor inválida." };
  const beard = model === "m" && (h.beard === "goatee" || h.beard === "full") ? h.beard : null;
  return { ok: true, hero: { model, name, hair: h.hair!, skin: h.skin!, hairColor: h.hairColor!, eyes: h.eyes!, sig: h.sig!, beard } };
}
