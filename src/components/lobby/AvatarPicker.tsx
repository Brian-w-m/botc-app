import { useRef, useState } from "react";
import { Pencil, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { Feedback } from "@/components/ui/Feedback";
import Villager from "@/components/Villager";
import {
  OUTFIT_COLORS,
  getAvatar,
  HAIR_COLORS,
  SKIN_COLORS,
  avatarSchema,
  type Avatar,
} from "@/domain/game/avatar";
import type { LobbyPlayer } from "@/hooks/useLobby";
import a11y from "@/components/ui/Accessibility.module.css";
import flow from "@/components/layout/Flow.module.css";
import text from "@/components/ui/Typography.module.css";
import styles from "./AvatarPicker.module.css";

type Props = {
  me: LobbyPlayer;
  isSavingAvatar: boolean;
  error: string;
  onSave: (avatar: Avatar) => Promise<boolean>;
};

const PARTS: {
  part: keyof Avatar;
  label: string;
  colors?: Record<string, string[]>;
}[] = [
  { part: "hat", label: "Hat" },
  { part: "hairStyle", label: "Hair" },
  { part: "outfit", label: "Clothes" },
  { part: "hairColor", label: "Hair colour", colors: HAIR_COLORS },
  { part: "skinColor", label: "Skin", colors: SKIN_COLORS },
  { part: "outfitColor", label: "Clothes colour", colors: OUTFIT_COLORS },
];

export default function AvatarPicker({
  me,
  isSavingAvatar,
  error,
  onSave,
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<Avatar | null>(null);
  const [isSaved, setIsSaved] = useState(false);
  const savedAvatar = getAvatar(me.id, me.avatar);
  const avatar = draft ?? savedAvatar;

  function open() {
    setIsSaved(false);
    dialogRef.current?.showModal();
  }

  async function save() {
    if (isSavingAvatar || !(await onSave(avatar))) return;
    setIsSaved(true);
    dialogRef.current?.close();
  }

  return (
    <div className={styles.launcher}>
      <Button
        type="button"
        variant="secondary"
        className={styles.picker__open}
        aria-label="Change your villager"
        aria-haspopup="dialog"
        onClick={open}
      >
        <Villager playerId={me.id} avatar={savedAvatar} state="alive" />
        <Pencil size={14} aria-hidden="true" />
      </Button>
      <span className={a11y["visually-hidden"]} role="status">
        {isSaved && "Villager saved"}
      </span>
      <dialog
        ref={dialogRef}
        className={styles.picker}
        aria-labelledby="avatar-picker-title"
        onClose={() => setDraft(null)}
      >
        <div className={styles.picker__header}>
          <div className={flow.row}>
            <h2 id="avatar-picker-title" className={text.heading}>
              Your villager
            </h2>
            <button
              type="button"
              className={styles.picker__close}
              aria-label="Close without saving"
              onClick={() => dialogRef.current?.close()}
            >
              <X size={24} aria-hidden="true" />
            </button>
          </div>
          <div className={flow.row}>
            <span className={styles.picker__villager}>
              <Villager playerId={me.id} avatar={avatar} state="alive" />
            </span>
            <Button
              type="button"

              aria-disabled={isSavingAvatar}
              onClick={() => void save()}
            >
              {isSavingAvatar && <Spinner />}
              Save
            </Button>
          </div>
          {error && <Feedback role="alert">{error}</Feedback>}
        </div>
        {PARTS.map(({ part, label, colors }) => (
          <fieldset key={part} className={styles.picker__group}>
            <legend>{label}</legend>
            <div className={styles.picker__options}>
              {avatarSchema.shape[part].options.map((name) => (
                <label
                  key={name}
                  className={
                    colors ? styles.picker__color : styles.picker__shape
                  }
                  style={{ background: colors?.[name][0] }}
                >
                  <input
                    type="radio"
                    name={part}
                    aria-label={name}
                    checked={avatar[part] === name}
                    onChange={() => setDraft({ ...avatar, [part]: name })}
                  />
                  {!colors && (
                    <Villager
                      playerId={me.id}
                      avatar={{
                        ...avatar,
                        hat: part === "hairStyle" ? "None" : avatar.hat,
                        [part]: name,
                      }}
                      state="alive"
                    />
                  )}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </dialog>
    </div>
  );
}
