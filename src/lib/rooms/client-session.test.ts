import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  forgetSavedPlayerSession,
  getPlayerSession,
  listSavedPlayerSessions,
  rememberPlayerSession,
  selectPlayerSession,
} from "./client-session";

class MemoryStorage implements Storage {
  private entries = new Map<string, string>();

  get length() {
    return this.entries.size;
  }
  clear() {
    this.entries.clear();
  }
  getItem(key: string) {
    return this.entries.get(key) ?? null;
  }
  key(index: number) {
    return [...this.entries.keys()][index] ?? null;
  }
  removeItem(key: string) {
    this.entries.delete(key);
  }
  setItem(key: string, value: string) {
    this.entries.set(key, value);
  }
}

describe("local player seats", () => {
  let localStorage: MemoryStorage;
  let sessionStorage: MemoryStorage;

  beforeEach(() => {
    localStorage = new MemoryStorage();
    sessionStorage = new MemoryStorage();
    vi.stubGlobal("window", { localStorage, sessionStorage });
  });

  it("does not silently restore the last seat on a shared device", () => {
    rememberPlayerSession("7KQ2MP", "Alex", "alex-token");
    rememberPlayerSession("7KQ2MP", "Blair", "blair-token");
    sessionStorage.clear();

    expect(getPlayerSession("7KQ2MP")).toBe("");
    expect(listSavedPlayerSessions("7KQ2MP")).toEqual([
      { code: "7KQ2MP", displayName: "Alex" },
      { code: "7KQ2MP", displayName: "Blair" },
    ]);
    expect(selectPlayerSession("7KQ2MP", "Alex")).toBe("alex-token");
    expect(getPlayerSession("7KQ2MP")).toBe("alex-token");
  });

  it("ignores legacy unlabelled recovery and forgets only the chosen seat", () => {
    localStorage.setItem("nightfall:reconnect:7KQ2MP", "old-token");
    expect(getPlayerSession("7KQ2MP")).toBe("");

    rememberPlayerSession("7KQ2MP", "Alex", "alex-token");
    rememberPlayerSession("7KQ2MP", "Blair", "blair-token");
    forgetSavedPlayerSession("7KQ2MP", "Alex");

    expect(getPlayerSession("7KQ2MP")).toBe("blair-token");
    expect(listSavedPlayerSessions("7KQ2MP")).toEqual([{ code: "7KQ2MP", displayName: "Blair" }]);
  });
});
