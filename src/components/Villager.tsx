import { memo } from "react";
import {
  OUTFIT_COLORS,
  getAvatar,
  HAIR_COLORS,
  SKIN_COLORS,
  type Avatar,
} from "@/domain/game/avatar";

export type VillagerState = "alive" | "ghost" | "gravestone" | "waiting";

type Fill = (
  color: string,
  x: number,
  y: number,
  width?: number,
  height?: number,
) => void;

const GRID = 18;
const OUTLINE = "#000";

function drawBody(fill: Fill, [main, shadow]: string[]) {
  fill(main, 5, 11, 8, 1);
  fill(main, 4, 12, 10, 1);
  fill(main, 3, 13, 12, 5);
  fill(shadow, 11, 12, 3, 6);
  fill(shadow, 14, 13, 1, 5);
  fill(shadow, 8, 13, 1, 5);
  fill("#ebebeb", 4, 13, 1, 2);
}

const WHITE = ["#ebebeb", "#b7b7b7"];
const WHITE_SLEEVES = ["Waistcoat", "Blouse and skirt", "Dungarees"];

function drawDress(
  fill: Fill,
  [main, shadow]: string[],
  skin: string,
  [top, topShadow]: string[] = [main, shadow],
) {
  fill(top, 6, 11, 6, 3);
  fill(top, 4, 12, 2, 2);
  fill(topShadow, 12, 12, 2, 2);
  fill(skin, 4, 14, 1, 2);
  fill(skin, 13, 14, 1, 2);
  fill(shadow, 6, 14, 6, 1);
  fill(main, 5, 15, 8, 1);
  fill(main, 4, 16, 10, 1);
  fill(main, 3, 17, 12, 1);
  fill(shadow, 12, 15, 1, 3);
  fill(shadow, 13, 16, 1, 2);
  fill(shadow, 14, 17);
}

function drawOutfit(fill: Fill, avatar: Avatar, skin: string) {
  const { outfit } = avatar;
  const clothes = OUTFIT_COLORS[avatar.outfitColor];
  if (outfit === "Cloak") drawBody(fill, clothes);
  if (outfit === "Dress" || outfit === "Apron dress")
    drawDress(fill, clothes, skin);
  if (outfit === "Apron dress") {
    fill("#ebebeb", 7, 12, 4, 6);
    fill("#ebebeb", 6, 15, 6, 3);
    fill("#b7b7b7", 6, 14, 6, 1);
    fill("#b7b7b7", 11, 15, 1, 3);
  }
  if (outfit === "Waistcoat") {
    drawBody(fill, WHITE);
    fill(clothes[0], 5, 12, 3, 6);
    fill(clothes[1], 10, 12, 3, 6);
    fill("#ebebeb", 8, 12, 2, 6);
    fill("#82817f", 8, 14);
    fill("#82817f", 8, 16);
  }
  if (outfit === "Blouse and skirt") drawDress(fill, clothes, skin, WHITE);
  if (outfit === "Shawl") {
    drawDress(fill, clothes, skin);
    fill("#fff9d6", 5, 11, 8, 1);
    fill("#fff9d6", 4, 12, 9, 1);
    fill("#fff9d6", 4, 13, 3, 1);
    fill("#f5c779", 11, 13, 3, 1);
    fill("#f5c779", 13, 12);
    fill("#f5c779", 8, 13, 2, 1);
  }
  if (outfit === "Dungarees") {
    drawBody(fill, WHITE);
    fill(clothes[0], 6, 11, 1, 3);
    fill(clothes[0], 11, 11, 1, 3);
    fill(clothes[0], 5, 14, 8, 4);
    fill(clothes[1], 11, 14, 2, 4);
    fill(clothes[1], 7, 15, 3, 1);
    fill("#e8b93f", 6, 14);
    fill("#e8b93f", 11, 14);
  }
  if (outfit === "Striped top") {
    drawBody(fill, clothes);
    for (const y of [13, 15, 17]) {
      fill(WHITE[0], 3, y, 8, 1);
      fill(WHITE[1], 11, y, 4, 1);
    }
  }
}

function drawArm(fill: Fill, [main, shadow]: string[], hand: string) {
  fill(main, 14, 7, 2, 6);
  fill(shadow, 15, 7, 1, 6);
  fill(hand, 14, 3, 3, 4);
  fill(hand, 14, 2);
  fill(hand, 16, 2);
}

function drawHat(fill: Fill, hat: Avatar["hat"], [main, shadow]: string[]) {
  if (hat === "Wide brim") {
    fill("#603913", 3, 4, 12, 1);
    fill("#8c6239", 6, 1, 6, 3);
    fill("#603913", 6, 3, 6, 1);
    fill("#ae582e", 7, 1, 2, 1);
  }
  if (hat === "Hood") {
    fill(main, 6, 2, 6, 2);
    fill(main, 5, 3, 1, 8);
    fill(shadow, 12, 3, 1, 8);
    fill(main, 7, 1, 4, 1);
  }
  if (hat === "Cap") {
    fill(main, 6, 2, 6, 2);
    fill(shadow, 5, 4, 8, 1);
    fill(main, 8, 1, 2, 1);
  }
  if (hat === "Straw hat") {
    fill("#d29b45", 3, 4, 12, 1);
    fill("#f5c779", 6, 1, 6, 2);
    fill(main, 6, 3, 6, 1);
  }
  if (hat === "Headscarf") {
    fill(main, 6, 1, 6, 1);
    fill(main, 5, 2, 8, 2);
    fill(shadow, 5, 4, 8, 1);
    fill(main, 5, 5, 1, 2);
    fill(main, 12, 5, 1, 2);
    fill("#ebebeb", 7, 2);
    fill("#ebebeb", 10, 2);
    fill("#ebebeb", 8, 3);
  }
  if (hat === "Flowers") {
    fill("#4f8c29", 5, 3, 8, 1);
    for (const x of [5, 11]) {
      fill("#f29bb5", x, 2, 2, 2);
      fill("#e8b93f", x, 3);
    }
    fill("#ebebeb", 8, 3, 2, 1);
  }
  if (hat === "Bow") {
    fill(main, 9, 0, 2, 3);
    fill(main, 13, 0, 2, 3);
    fill(shadow, 11, 1, 2, 1);
  }
}

function drawHairStyle(fill: Fill, avatar: Avatar, skinShadow: string) {
  const { hairStyle } = avatar;
  const [hair, light] = HAIR_COLORS[avatar.hairColor];
  if (hairStyle === "Long") {
    fill(hair, 5, 3, 1, 9);
    fill(hair, 12, 3, 1, 9);
  }
  if (hairStyle === "Bun") {
    fill(hair, 8, 0, 2, 2);
    fill(light, 8, 0);
  }
  if (hairStyle === "Beard") {
    fill(hair, 6, 9, 6, 2);
    fill(hair, 7, 11, 4, 1);
    fill(skinShadow, 8, 9, 2, 1);
  }
  if (hairStyle === "Bob") {
    fill(hair, 6, 4, 6, 1);
    fill(hair, 4, 4, 2, 6);
    fill(hair, 12, 4, 2, 6);
    fill(light, 4, 5, 1, 3);
  }
  if (hairStyle === "Braids") {
    fill(hair, 6, 4, 2, 1);
    fill(hair, 10, 4, 2, 1);
    for (const x of [4, 12]) {
      fill(hair, x, 6, 2, 8);
      fill(light, x, 7);
      fill(light, x + 1, 9);
      fill(light, x, 11);
      fill("#ebebeb", x, 12, 2, 1);
    }
  }
  if (hairStyle === "Waves") {
    fill(hair, 6, 4, 3, 1);
    fill(hair, 4, 4, 2, 9);
    fill(hair, 12, 4, 2, 9);
    fill(hair, 3, 7, 1, 2);
    fill(hair, 14, 7, 1, 2);
    fill(hair, 3, 11, 1, 2);
    fill(hair, 14, 11, 1, 2);
    fill(light, 4, 5, 1, 3);
    fill(light, 4, 10, 1, 2);
  }
  if (hairStyle === "Curls") {
    fill(hair, 5, 1, 8, 2);
    fill(hair, 7, 0, 4, 1);
    fill(hair, 3, 3, 3, 5);
    fill(hair, 12, 3, 3, 5);
    fill(hair, 4, 2, 1, 7);
    fill(hair, 13, 2, 1, 7);
    fill(light, 6, 1);
    fill(light, 9, 1);
    fill(light, 4, 4);
    fill(light, 13, 5);
    fill(light, 4, 7);
  }
}

function drawVillager(fill: Fill, avatar: Avatar, handUp: boolean) {
  const clothes = OUTFIT_COLORS[avatar.outfitColor];
  const [skin, skinShadow] = SKIN_COLORS[avatar.skinColor];
  const [hair, hairLight] = HAIR_COLORS[avatar.hairColor];
  drawOutfit(fill, avatar, skin);
  const whiteSleeves = WHITE_SLEEVES.includes(avatar.outfit);
  if (handUp) drawArm(fill, whiteSleeves ? WHITE : clothes, skin);
  fill(skin, 8, 11, 2, 1);
  fill(skin, 6, 4, 6, 7);
  fill(skinShadow, 11, 5, 1, 6);
  fill(OUTLINE, 7, 7);
  fill(OUTLINE, 10, 7);
  fill(hair, 6, 2, 6, 2);
  fill(hairLight, 7, 2, 2, 1);
  fill(hair, 5, 3, 1, 3);
  fill(hair, 12, 3, 1, 3);
  if (avatar.hat !== "Hood" || avatar.hairStyle === "Beard")
    drawHairStyle(fill, avatar, skinShadow);
  drawHat(fill, avatar.hat, clothes);
}

function drawAntenna(fill: Fill) {
  fill("#82817f", 8, 2, 2, 1);
  fill("#a40234", 8, 0, 2, 2);
  fill("#c8474a", 8, 0);
}

function drawRobot(fill: Fill, avatar: Avatar, handUp: boolean) {
  const clothes = OUTFIT_COLORS[avatar.outfitColor];
  const metal = ["#b7b7b7", "#82817f"];
  drawBody(fill, metal);
  if (handUp) drawArm(fill, metal, "#ebebeb");
  fill(clothes[0], 6, 13, 5, 3);
  fill(clothes[1], 6, 15, 5, 1);
  fill("#82817f", 7, 11, 4, 1);
  fill("#b7b7b7", 4, 3, 10, 8);
  fill("#ebebeb", 5, 3, 7, 1);
  fill("#82817f", 13, 4, 1, 7);
  fill("#67686a", 3, 6, 1, 3);
  fill("#67686a", 14, 6, 1, 3);
  fill("#1e292f", 5, 5, 8, 3);
  fill("#76db4c", 6, 6, 2, 1);
  fill("#76db4c", 10, 6, 2, 1);
  fill("#464646", 7, 9, 4, 1);
  drawAntenna(fill);
}

function drawGhost(
  fill: Fill,
  avatar: Avatar,
  handUp: boolean,
  isBot: boolean,
) {
  const sheet = WHITE;
  fill(sheet[0], 6, 2, 6, 1);
  fill(sheet[0], 5, 3, 8, 2);
  fill(sheet[0], 4, 5, 10, 10);
  fill(sheet[1], 12, 5, 2, 10);
  fill(sheet[0], 4, 15, 2, 2);
  fill(sheet[0], 8, 15, 2, 2);
  fill(sheet[1], 12, 15, 2, 1);
  fill(OUTLINE, 6, 7, 2, 3);
  fill(OUTLINE, 10, 7, 2, 3);
  fill(OUTLINE, 8, 11, 2, 1);
  if (handUp) drawArm(fill, sheet, sheet[0]);
  if (isBot) drawAntenna(fill);
  else if (avatar.hat !== "Hood")
    drawHat(fill, avatar.hat, OUTFIT_COLORS[avatar.outfitColor]);
}

function drawGravestone(fill: Fill) {
  fill("#67686a", 6, 3, 6, 1);
  fill("#67686a", 5, 4, 8, 1);
  fill("#67686a", 4, 5, 10, 11);
  fill("#464646", 12, 5, 2, 11);
  fill("#82817f", 5, 4, 3, 1);
  fill("#1e292f", 8, 6, 2, 7);
  fill("#1e292f", 6, 8, 6, 2);
  fill("#4f8c29", 2, 16, 14, 2);
  fill("#76db4c", 3, 15, 2, 1);
  fill("#76db4c", 13, 15, 2, 1);
}

/** Groups pixels into one path per colour and outlines the whole shape. */
export function buildPaths(draw: (fill: Fill) => void, single?: string) {
  const pixels = new Map<number, string>();
  draw((color, x, y, width = 1, height = 1) => {
    for (let row = y; row < y + height; row++)
      for (let column = x; column < x + width; column++)
        pixels.set(row * GRID + column, single ?? color);
  });
  for (const cell of [...pixels.keys()]) {
    const column = cell % GRID;
    const neighbours = [
      column > 0 ? cell - 1 : -1,
      column < GRID - 1 ? cell + 1 : -1,
      cell - GRID,
      cell + GRID,
    ];
    for (const neighbour of neighbours)
      if (neighbour >= 0 && neighbour < GRID * GRID && !pixels.has(neighbour))
        pixels.set(neighbour, OUTLINE);
  }
  const paths = new Map<string, string>();
  for (const [cell, color] of pixels)
    paths.set(
      color,
      `${paths.get(color) ?? ""}M${cell % GRID} ${Math.floor(cell / GRID)}h1v1h-1z`,
    );
  return [...paths];
}

type Props = {
  playerId: string;
  avatar?: Avatar | null;
  state: VillagerState;
  isBot?: boolean;
  handUp?: boolean;
};

function Villager({
  playerId,
  avatar: saved,
  state,
  isBot = false,
  handUp = false,
}: Props) {
  const avatar = getAvatar(playerId, saved);
  const paths = buildPaths(
    (fill) => {
      if (state === "gravestone") drawGravestone(fill);
      else if (state === "ghost") drawGhost(fill, avatar, handUp, isBot);
      else if (isBot) drawRobot(fill, avatar, handUp);
      else drawVillager(fill, avatar, handUp);
    },
    state === "waiting" ? "var(--raised)" : undefined,
  );
  return (
    <svg
      viewBox={`0 0 ${GRID} ${GRID}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {paths.map(([color, d]) => (
        <path key={color} d={d} style={{ fill: color }} />
      ))}
    </svg>
  );
}

export default memo(Villager);
