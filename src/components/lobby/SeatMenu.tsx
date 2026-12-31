import { useEffect, useRef, useState } from "react";
import { Ellipsis } from "lucide-react";
import { classNames } from "@/components/ui/classNames";
import menu from "@/components/ui/Menu.module.css";
import styles from "./SeatMenu.module.css";

type Props = {
  playerName: string;
  busy: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  canRemove: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRemove: () => void;
};

export default function SeatMenu({
  playerName,
  busy,
  canMoveUp,
  canMoveDown,
  canRemove,
  onMoveUp,
  onMoveDown,
  onRemove,
}: Props) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: Event) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      triggerRef.current?.focus();
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("focusin", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("focusin", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  const items = [
    canMoveUp && { label: "Move up", action: onMoveUp },
    canMoveDown && { label: "Move down", action: onMoveDown },
    canRemove && { label: "Remove", action: onRemove },
  ].filter((item) => item !== false);

  return (
    <div className={styles.container} ref={containerRef}>
      {items.length > 0 && (
        <button
          type="button"
          className={styles.trigger}
          ref={triggerRef}
          aria-label={`Options for ${playerName}`}
          aria-expanded={open}
          onClick={() => setOpen((current) => !current)}
        >
          <Ellipsis size={20} aria-hidden="true" />
        </button>
      )}
      {open && items.length > 0 && (
        <ul className={classNames(menu.surface, styles.options)}>
          {items.map(({ label, action }) => (
            <li key={label}>
              <button
                type="button"
                className={menu.item}
                disabled={busy}
                onClick={() => {
                  triggerRef.current?.focus();
                  setOpen(false);
                  action();
                }}
              >
                {label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
