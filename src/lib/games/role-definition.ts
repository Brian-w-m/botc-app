export type Team = "Townsfolk" | "Outsider" | "Minion" | "Demon";
export type RoleDefinition = {
  id: string;
  name: string;
  team: Team;
  ability: string;
  first?: boolean;
  wakesOnFirstNight?: boolean;
  repeat?: boolean;
  once?: boolean;
  outsiderAdjustment?: number | readonly number[];
};
