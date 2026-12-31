"use client";

import { useState } from "react";
import Link from "next/link";
import { BookOpen, ChevronDown } from "lucide-react";
import { buttonClassName } from "@/components/ui/Button";
import { scriptOptions } from "@/lib/games/script-options";
import { classNames } from "@/components/ui/classNames";
import menu from "@/components/ui/Menu.module.css";
import styles from "./ScriptMenu.module.css";

export default function ScriptMenu() {
  const [opensRight, setOpensRight] = useState(false);

  return (
    <details className={styles.menu}>
      <summary
        className={buttonClassName({
          variant: "secondary",
          size: "small",
          className: styles.trigger,
        })}
        aria-label="Browse scripts"
        onClick={(event) => {
          const { left, right } = event.currentTarget.getBoundingClientRect();
          setOpensRight(left + right < window.innerWidth);
        }}
      >
        <BookOpen size={18} aria-hidden="true" />
        Scripts
        <ChevronDown size={18} aria-hidden="true" />
      </summary>
      <ul
        className={classNames(
          menu.surface,
          styles.options,
          opensRight && styles.optionsRight,
        )}
      >
        {Object.entries(scriptOptions).map(([id, option]) => (
          <li key={id}>
            <Link href={`/scripts/${id}`} className={menu.item}>
              {option.name}
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}
