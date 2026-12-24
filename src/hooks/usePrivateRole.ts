import { useEffect, useState } from "react";
import type { GameRead } from "@/hooks/useGame";

type View = "town" | "role";

const roleAcknowledgmentKey = (gameId: string, playerId: string) =>
  `role-acknowledged:${gameId}:${playerId}`;

type Options = {
  gameRead: GameRead | null;
  activeView: View;
  setActiveView: (view: View) => void;
  roleVisible: boolean;
  setRoleVisible: (visible: boolean) => void;
};

export function usePrivateRole({
  gameRead,
  activeView,
  setActiveView,
  roleVisible,
  setRoleVisible,
}: Options) {
  const [acknowledgedInfoCount, setAcknowledgedInfoCount] = useState(0);
  const [acknowledgedRoleKey, setAcknowledgedRoleKey] = useState<string | null>(
    null,
  );
  const [checkedRoleKey, setCheckedRoleKey] = useState<string | null>(null);

  useEffect(() => {
    const hideWhenBackgrounded = () => {
      if (document.hidden) setRoleVisible(false);
    };
    document.addEventListener("visibilitychange", hideWhenBackgrounded);
    const hideOnBlur = () => setRoleVisible(false);
    window.addEventListener("blur", hideOnBlur);
    return () => {
      document.removeEventListener("visibilitychange", hideWhenBackgrounded);
      window.removeEventListener("blur", hideOnBlur);
    };
  }, [setRoleVisible]);

  useEffect(() => {
    if (!roleVisible || activeView !== "role") return;
    let timer: number;
    const reset = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setRoleVisible(false), 60_000);
    };
    reset();
    document.addEventListener("pointerdown", reset);
    document.addEventListener("keydown", reset);
    document.addEventListener("scroll", reset, true);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("pointerdown", reset);
      document.removeEventListener("keydown", reset);
      document.removeEventListener("scroll", reset, true);
    };
  }, [activeView, roleVisible, setRoleVisible]);

  useEffect(() => {
    setRoleVisible(false);
  }, [gameRead?.game?.id, setRoleVisible]);

  const informationKey =
    gameRead?.game?.id && gameRead?.currentPlayerId
      ? `nightfall:info-seen:${gameRead.game.id}:${gameRead.currentPlayerId}`
      : "";
  useEffect(() => {
    setAcknowledgedInfoCount(
      informationKey
        ? Number(window.sessionStorage.getItem(informationKey) ?? 0) || 0
        : 0,
    );
  }, [informationKey]);

  function revealRole() {
    const count = gameRead?.privateState?.information.length ?? 0;
    if (informationKey)
      window.sessionStorage.setItem(informationKey, String(count));
    setAcknowledgedInfoCount(count);
    setRoleVisible(true);
  }

  function showNewInformation(count: number) {
    if (count > acknowledgedInfoCount) {
      if (informationKey) {
        try {
          window.sessionStorage.setItem(informationKey, String(count));
        } catch {
          // Storage can be disabled.
        }
      }
      setAcknowledgedInfoCount(count);
      setActiveView("role");
      setRoleVisible(true);
    }
  }

  const game = gameRead?.game;
  const privateView = gameRead?.privateState;
  const currentRoleKey =
    game?.id && gameRead?.currentPlayerId
      ? roleAcknowledgmentKey(game.id, gameRead.currentPlayerId)
      : null;
  useEffect(() => {
    if (!currentRoleKey) return;
    try {
      setAcknowledgedRoleKey(
        window.localStorage.getItem(currentRoleKey) === "1"
          ? currentRoleKey
          : null,
      );
    } catch {
      setAcknowledgedRoleKey(null);
    }
    setCheckedRoleKey(currentRoleKey);
    const syncAcknowledgment = (event: StorageEvent) => {
      if (event.key !== currentRoleKey) return;
      setAcknowledgedRoleKey(event.newValue === "1" ? currentRoleKey : null);
      setRoleVisible(false);
    };
    window.addEventListener("storage", syncAcknowledgment);
    return () => window.removeEventListener("storage", syncAcknowledgment);
  }, [currentRoleKey, setRoleVisible]);
  const roleCheckPending = Boolean(
    privateView && currentRoleKey && checkedRoleKey !== currentRoleKey,
  );
  const isRoleIntroductionVisible = Boolean(
    privateView &&
    currentRoleKey &&
    checkedRoleKey === currentRoleKey &&
    acknowledgedRoleKey !== currentRoleKey,
  );
  function acknowledgeRole() {
    if (!currentRoleKey) return;
    try {
      window.localStorage.setItem(currentRoleKey, "1");
    } catch {
      // Storage can be disabled.
    }
    setAcknowledgedRoleKey(currentRoleKey);
    setRoleVisible(false);
    const count = privateView?.information.length ?? 0;
    if (informationKey) {
      try {
        window.sessionStorage.setItem(informationKey, String(count));
      } catch {
        // Storage can be disabled.
      }
    }
    setAcknowledgedInfoCount(count);
  }
  const hasNewInformation = Boolean(
    privateView && privateView.information.length > acknowledgedInfoCount,
  );
  useEffect(() => {
    if (!roleVisible || activeView !== "role" || !hasNewInformation) return;
    const count = privateView?.information.length ?? 0;
    if (informationKey) {
      try {
        window.sessionStorage.setItem(informationKey, String(count));
      } catch {
        // Storage can be disabled.
      }
    }
    setAcknowledgedInfoCount(count);
  }, [
    activeView,
    hasNewInformation,
    informationKey,
    privateView?.information.length,
    roleVisible,
  ]);

  return {
    hasNewInformation,
    isRoleAcknowledged: acknowledgedRoleKey === currentRoleKey,
    isRoleIntroductionVisible,
    roleCheckPending,
    acknowledgeRole,
    revealRole,
    showNewInformation,
  };
}
