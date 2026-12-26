import { z } from "zod";

export const SKIN_COLORS = {
  Pale: ["#fff9d6", "#f5c779"],
  Rosy: ["#ffd3b8", "#e39c7f"],
  Light: ["#f5c779", "#d29b45"],
  Olive: ["#d6a56c", "#a87842"],
  Tan: ["#e89a51", "#ae582e"],
  Brown: ["#a8683c", "#7a4524"],
  Dark: ["#8c6239", "#603913"],
  Deep: ["#6e4630", "#4b2c1c"],
};
export const HAIR_COLORS = {
  Brown: ["#603913", "#8c6239"],
  Black: ["#464646", "#67686a"],
  Red: ["#ae582e", "#e89a51"],
  Blonde: ["#d29b45", "#f5c779"],
  Grey: ["#b7b7b7", "#ebebeb"],
  Auburn: ["#7d2a1c", "#ae582e"],
  Pink: ["#d0587e", "#f29bb5"],
  Purple: ["#764d8a", "#9e60be"],
  Blue: ["#26628e", "#4489b9"],
  Green: ["#4f8c29", "#76db4c"],
};
export const OUTFIT_COLORS = {
  Pink: ["#d0587e", "#9d2e51"],
  Red: ["#a40234", "#6e0425"],
  Orange: ["#e07b39", "#ae582e"],
  Yellow: ["#e8b93f", "#b07f1f"],
  Green: ["#4f8c29", "#1e292f"],
  Teal: ["#2f9c8f", "#1f6b63"],
  Blue: ["#4489b9", "#26628e"],
  Purple: ["#9e60be", "#764d8a"],
  Lilac: ["#c9a7e0", "#9e60be"],
  Grey: ["#b7b7b7", "#67686a"],
  Slate: ["#75949c", "#4e6c78"],
  Black: ["#464646", "#1e292f"],
};
export const HAIR_STYLES = [
  "Short",
  "Long",
  "Bun",
  "Beard",
  "Bob",
  "Braids",
  "Waves",
  "Curls",
] as const;
export const HATS = [
  "None",
  "Wide brim",
  "Hood",
  "Cap",
  "Straw hat",
  "Headscarf",
  "Flowers",
  "Bow",
] as const;
export const OUTFITS = [
  "Cloak",
  "Dress",
  "Apron dress",
  "Waistcoat",
  "Blouse and skirt",
  "Shawl",
  "Dungarees",
  "Striped top",
] as const;

function getColorNames<Name extends string>(colors: Record<Name, string[]>) {
  return Object.keys(colors) as [Name, ...Name[]];
}

export const avatarSchema = z
  .object({
    skinColor: z.enum(getColorNames(SKIN_COLORS)),
    hairColor: z.enum(getColorNames(HAIR_COLORS)),
    hairStyle: z.enum(HAIR_STYLES),
    hat: z.enum(HATS),
    outfit: z.enum(OUTFITS),
    outfitColor: z.enum(getColorNames(OUTFIT_COLORS)),
  })
  .strict();

export type Avatar = z.infer<typeof avatarSchema>;

function hashText(text: string) {
  let hash = 2166136261;
  for (const character of text)
    hash = Math.imul(hash ^ character.charCodeAt(0), 16777619) >>> 0;
  return hash;
}

function getDefaultAvatar(playerId: string): Avatar {
  let remainingHash = hashText(playerId);
  function pick<Option>(...options: Option[]) {
    const option = options[remainingHash % options.length];
    remainingHash = Math.floor(remainingHash / options.length);
    return option;
  }
  return {
    skinColor: pick("Pale", "Light", "Tan", "Dark"),
    hairColor: pick("Brown", "Black", "Red", "Blonde", "Grey"),
    hairStyle: pick("Short", "Long", "Bun", "Beard"),
    hat: pick("None", "None", "Wide brim", "Hood", "Cap"),
    outfit: "Cloak",
    outfitColor: pick(
      "Blue",
      "Red",
      "Purple",
      "Green",
      "Slate",
      "Pink",
      "Grey",
    ),
  };
}

function isValidOption(part: string, option: string) {
  const partSchema = avatarSchema.shape[part as keyof Avatar];
  return partSchema?.safeParse(option).success ?? false;
}

export function getAvatar(playerId: string, saved?: Avatar | null): Avatar {
  const validParts = Object.entries(saved ?? {}).filter(([part, option]) =>
    isValidOption(part, option),
  );
  return { ...getDefaultAvatar(playerId), ...Object.fromEntries(validParts) };
}
