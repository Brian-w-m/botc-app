import { describe, expect, it } from "vitest";
import { getTableLayout } from "./table-layout";

const counts = Array.from({ length: 15 }, (_, index) => index + 1);

describe("table layout", () => {
  it.each(counts)("seats %i players clockwise from the top", (count) => {
    const { seats, height } = getTableLayout(count);
    expect(seats).toHaveLength(count);
    expect(seats[0]).toMatchObject({ x: 50, y: 0 });
    const angles = seats.slice(1).map(({ x, y }) => {
      const angle = Math.atan2(x - 50, (height - 55) / 2 - y);
      return angle < 0 ? angle + Math.PI * 2 : angle;
    });
    expect(angles).toEqual([...angles].sort((a, b) => a - b));
  });

  it.each(counts)("keeps %i names on the board and apart", (count) => {
    const { seats } = getTableLayout(count);
    for (const [index, seat] of seats.entries()) {
      expect(seat.width).toBeGreaterThan(24);
      expect(seat.x - seat.width / 2).toBeGreaterThanOrEqual(0);
      expect(seat.x + seat.width / 2).toBeLessThanOrEqual(100);
      for (const other of seats.slice(index + 1))
        expect(Math.abs(seat.y - other.y) >= 54 || Math.abs(seat.x - other.x) >= (seat.width + other.width) / 2).toBe(
          true,
        );
    }
  });
});
