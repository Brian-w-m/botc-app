import { useRef, useState } from "react";
import { LoaderCircle, Pencil, X } from "lucide-react";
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
    <div className="grid flex-none">
      <button
        type="button"
        className={"btn btn--secondary " + styles.picker__open}
        aria-label="Change your villager"
        aria-haspopup="dialog"
        onClick={open}
      >
        <Villager playerId={me.id} avatar={savedAvatar} state="alive" />
        <Pencil size={14} aria-hidden="true" />
      </button>
      <span className="sr-only" role="status">
        {isSaved && "Villager saved"}
      </span>
      <dialog
        ref={dialogRef}
        className={styles.picker}
        aria-labelledby="avatar-picker-title"
        onClose={() => setDraft(null)}
      >
        <div className={styles.picker__header}>
          <div className="row">
            <h2 id="avatar-picker-title" className="section-title">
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
          <div className="row">
            <span className={styles.picker__villager}>
              <Villager playerId={me.id} avatar={avatar} state="alive" />
            </span>
            <button
              type="button"
              className={"btn " + styles.picker__save}
              aria-disabled={isSavingAvatar}
              onClick={() => void save()}
            >
              {isSavingAvatar && (
                <LoaderCircle className="animate-spin" size={18} />
              )}
              Save
            </button>
          </div>
          {error && (
            <p role="alert" className="alert">
              {error}
            </p>
          )}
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
