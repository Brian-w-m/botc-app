"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Info } from "lucide-react";
import styles from "./TitleWithInfo.module.css";

const MIN_SPACE_ABOVE = 270;

type Props = {
  title: ReactNode;
  infoLabel: string;
  info: string;
};

export default function TitleWithInfo({ title, infoLabel, info }: Props) {
  const [hovered, setHovered] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [below, setBelow] = useState(false);
  const open = hovered || pinned;
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node))
        setPinned(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setHovered(false);
      setPinned(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  function placeBubble() {
    const top = containerRef.current?.getBoundingClientRect().top ?? 0;
    setBelow(top < MIN_SPACE_ABOVE);
  }

  return (
    <div className={styles.container} ref={containerRef}>
      <h2 className="section-title">{title}</h2>
      <button
        type="button"
        className={styles.trigger}
        aria-label={infoLabel}
        aria-expanded={open}
        onPointerEnter={(event) => {
          if (event.pointerType !== "mouse") return;
          placeBubble();
          setHovered(true);
        }}
        onPointerLeave={() => setHovered(false)}
        onClick={() => {
          if (!open) placeBubble();
          setPinned((current) => !current);
        }}
      >
        <Info size={20} aria-hidden="true" />
      </button>
      <div role="status">
        {open && (
          <p
            className={`${styles.bubble} ${below ? styles["bubble--below"] : ""}`}
          >
            {info}
          </p>
        )}
      </div>
    </div>
  );
}
