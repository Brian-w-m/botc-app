export type SeatPosition = {
  /** Centre of the seat, as a percentage of the board width. */
  x: number;
  /** Top of the seat, in art pixels that CSS scales up on larger screens. */
  y: number;
  /** Widest the name can be, as a percentage of the board width. */
  width: number;
};

const SEAT_HEIGHT = 55;
const CORNER_DROP = 16;
const COLUMN = 32.5;
const SIDE_EDGE = 14.6;
const TABLE_GAP = 2;

function getRowHeight(playerCount: number) {
  if (playerCount > 12) return 55;
  if (playerCount > 8) return 62;
  if (playerCount === 8) return 84;
  if (playerCount === 5) return 100;
  if (playerCount < 4) return 148;
  return 74;
}

function getBottomSeats(playerCount: number, topSeats: number) {
  const remaining = playerCount - topSeats;
  if (remaining === 0) return 0;
  if (remaining % 2 === 0) return 2;
  return playerCount >= 8 ? 3 : 1;
}

/** Places seats clockwise around a long table, starting at the top middle. */
export function getTableLayout(playerCount: number) {
  const top = playerCount >= 8 ? 3 : 1;
  const bottom = getBottomSeats(playerCount, top);
  const side = Math.max(0, (playerCount - top - bottom) / 2);
  const rowHeight = getRowHeight(playerCount);
  const lastRow = side + 1;
  const curve = playerCount > 8 ? 0.3 : 1.2;
  const sideX = (row: number) =>
    SIDE_EDGE + Math.abs(row - lastRow / 2) * curve;
  const rowY = (row: number) => row * rowHeight + CORNER_DROP;
  const bottomY = rowY(lastRow);
  const tableLeft = sideX(1) + SIDE_EDGE + TABLE_GAP;

  const points: Array<[x: number, y: number]> = [[50, 0]];
  if (top === 3) points.push([50 + COLUMN, rowY(0)]);
  for (let row = 1; row <= side; row++)
    points.push([100 - sideX(row), rowY(row)]);
  if (bottom === 3)
    points.push(
      [50 + COLUMN, bottomY],
      [50, bottomY + CORNER_DROP],
      [50 - COLUMN, bottomY],
    );
  if (bottom === 2) {
    const y = bottomY + (playerCount > 8 ? 6 : 0);
    points.push([50 + COLUMN * 0.6, y], [50 - COLUMN * 0.6, y]);
  }
  if (bottom === 1) points.push([50, bottomY]);
  for (let row = side; row >= 1; row--) points.push([sideX(row), rowY(row)]);
  if (top === 3) points.push([50 - COLUMN, rowY(0)]);

  const seats: SeatPosition[] = points.slice(0, playerCount).map(([x, y]) => {
    const fromTable = Math.abs(x - 50) - (50 - tableLeft);
    const besideTable = Math.abs(x - 50) > COLUMN * 0.7;
    return {
      x,
      y,
      width: besideTable
        ? Math.min(SIDE_EDGE * 2, fromTable * 2 - 0.6)
        : COLUMN - 1,
    };
  });
  const height =
    bottom === 0
      ? bottomY
      : Math.max(...points.map(([, y]) => y)) + SEAT_HEIGHT;
  const tableTop = playerCount >= 8 ? 62 : 64;

  return {
    seats,
    height,
    table: {
      left: tableLeft,
      top: tableTop,
      height: height - tableTop - (bottom === 0 ? 0 : 65),
    },
  };
}
