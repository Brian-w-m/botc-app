import { describe, expect, it } from "vitest";
import { getAvatar, avatarSchema, type Avatar } from "./avatar";

const avatar: Avatar = {
  skinColor: "Deep",
  hairColor: "Green",
  hairStyle: "Curls",
  hat: "Bow",
  outfit: "Striped top",
  outfitColor: "Black",
};

describe("villager avatar", () => {
  it("accepts a complete avatar", () => {
    expect(avatarSchema.parse(avatar)).toEqual(avatar);
  });

  it.each([
    ["an unknown option", { ...avatar, hat: "Crown" }],
    ["a missing part", { ...avatar, outfit: undefined }],
    ["an unknown part", { ...avatar, role: "imp" }],
    ["nothing", null],
  ])("rejects %s", (_, value) => {
    expect(avatarSchema.safeParse(value).success).toBe(false);
  });

  it("keeps the default avatar of existing players", () => {
    expect(["a", "b", "c", "player-1"].map((id) => Object.values(getAvatar(id)).join(", "))).toEqual([
      "Pale, Brown, Beard, Wide brim, Cloak, Purple",
      "Light, Grey, Long, Hood, Cloak, Purple",
      "Tan, Grey, Short, Hood, Cloak, Purple",
      "Tan, Brown, Short, Hood, Cloak, Red",
    ]);
  });

  it("uses the default only for parts that are missing or removed", () => {
    const saved = { ...avatar, hat: "Crown", outfit: undefined };
    expect(getAvatar("a", saved as unknown as Avatar)).toEqual({
      ...avatar,
      hat: "Wide brim",
      outfit: "Cloak",
    });
  });
});
