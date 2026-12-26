import { memo } from "react";

export type VillagerState = "alive" | "ghost" | "gravestone" | "waiting";

type Look = {
  skin: number;
  hair: number;
  cut: number;
  hat: number;
  clothes: number;
};

type Fill = (
  color: string,
  x: number,
  y: number,
  width?: number,
  height?: number,
) => void;

const GRID = 18;
const OUTLINE = "#000";

// Colours come from the role icons so both sets of art match.
const CLOTHES = [
  ["#4489b9", "#26628e"],
  ["#a40234", "#6e0425"],
  ["#9e60be", "#764d8a"],
  ["#4f8c29", "#1e292f"],
  ["#75949c", "#4e6c78"],
  ["#d0587e", "#9d2e51"],
  ["#b7b7b7", "#67686a"],
];
const SKIN = [
  ["#fff9d6", "#f5c779"],
  ["#f5c779", "#d29b45"],
  ["#e89a51", "#ae582e"],
  ["#8c6239", "#603913"],
];
const HAIR = [
  ["#603913", "#8c6239"],
  ["#464646", "#67686a"],
  ["#ae582e", "#e89a51"],
  ["#d29b45", "#f5c779"],
  ["#b7b7b7", "#ebebeb"],
];
const CUTS = ["short", "long", "bun", "beard"];
const HATS = ["none", "none", "wide", "hood", "cap"];

export function getLook(playerId: string): Look {
  let hash = 2166136261;
  for (const character of playerId)
    hash = Math.imul(hash ^ character.charCodeAt(0), 16777619) >>> 0;
  const take = (count: number) => {
    const index = hash % count;
    hash = Math.floor(hash / count);
    return index;
  };
  return {
    skin: take(SKIN.length),
    hair: take(HAIR.length),
    cut: take(CUTS.length),
    hat: take(HATS.length),
    clothes: take(CLOTHES.length),
  };
}

function drawBody(fill: Fill, [main, shadow]: string[]) {
  fill(main, 5, 11, 8, 1);
  fill(main, 4, 12, 10, 1);
  fill(main, 3, 13, 12, 5);
  fill(shadow, 11, 12, 3, 6);
  fill(shadow, 14, 13, 1, 5);
  fill(shadow, 8, 13, 1, 5);
  fill("#ebebeb", 4, 13, 1, 2);
}

function drawArm(fill: Fill, [main, shadow]: string[], hand: string) {
  fill(main, 14, 7, 2, 6);
  fill(shadow, 15, 7, 1, 6);
  fill(hand, 14, 3, 3, 4);
  fill(hand, 14, 2);
  fill(hand, 16, 2);
}

function drawHat(fill: Fill, hat: string, [main, shadow]: string[]) {
  if (hat === "wide") {
    fill("#603913", 3, 4, 12, 1);
    fill("#8c6239", 6, 1, 6, 3);
    fill("#603913", 6, 3, 6, 1);
    fill("#ae582e", 7, 1, 2, 1);
  }
  if (hat === "hood") {
    fill(main, 6, 2, 6, 2);
    fill(main, 5, 3, 1, 8);
    fill(shadow, 12, 3, 1, 8);
    fill(main, 7, 1, 4, 1);
  }
  if (hat === "cap") {
    fill(main, 6, 2, 6, 2);
    fill(shadow, 5, 4, 8, 1);
    fill(main, 8, 1, 2, 1);
  }
}

function drawVillager(fill: Fill, look: Look, handUp: boolean) {
  const clothes = CLOTHES[look.clothes];
  const [skin, skinShadow] = SKIN[look.skin];
  const [hair, hairLight] = HAIR[look.hair];
  const cut = CUTS[look.cut];
  drawBody(fill, clothes);
  if (handUp) drawArm(fill, clothes, skin);
  fill(skin, 8, 11, 2, 1);
  fill(skin, 6, 4, 6, 7);
  fill(skinShadow, 11, 5, 1, 6);
  fill(OUTLINE, 7, 7);
  fill(OUTLINE, 10, 7);
  fill(hair, 6, 2, 6, 2);
  fill(hairLight, 7, 2, 2, 1);
  fill(hair, 5, 3, 1, cut === "long" ? 9 : 3);
  fill(hair, 12, 3, 1, cut === "long" ? 9 : 3);
  if (cut === "bun") {
    fill(hair, 8, 0, 2, 2);
    fill(hairLight, 8, 0);
  }
  if (cut === "beard") {
    fill(hair, 6, 9, 6, 2);
    fill(hair, 7, 11, 4, 1);
    fill(skinShadow, 8, 9, 2, 1);
  }
  drawHat(fill, HATS[look.hat], clothes);
}

function drawAntenna(fill: Fill) {
  fill("#82817f", 8, 2, 2, 1);
  fill("#a40234", 8, 0, 2, 2);
  fill("#c8474a", 8, 0);
}

function drawRobot(fill: Fill, look: Look, handUp: boolean) {
  const clothes = CLOTHES[look.clothes];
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

function drawGhost(fill: Fill, look: Look, handUp: boolean, isBot: boolean) {
  const sheet = ["#ebebeb", "#b7b7b7"];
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
  else if (HATS[look.hat] !== "hood")
    drawHat(fill, HATS[look.hat], CLOTHES[look.clothes]);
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
  state: VillagerState;
  isBot?: boolean;
  handUp?: boolean;
};

function Villager({ playerId, state, isBot = false, handUp = false }: Props) {
  const look = getLook(playerId);
  const paths = buildPaths(
    (fill) => {
      if (state === "gravestone") drawGravestone(fill);
      else if (state === "ghost") drawGhost(fill, look, handUp, isBot);
      else if (isBot) drawRobot(fill, look, handUp);
      else drawVillager(fill, look, handUp);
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
