import { useState } from "react";

export function useCopyInviteLink(
  code: string,
  setError: (message: string) => void,
) {
  const [copied, setCopied] = useState(false);

  async function copyInviteLink() {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/room/${code}`,
      );
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setError(
        "Copy wasn’t available. Share this room code with your friends.",
      );
    }
  }

  return { copied, copyInviteLink };
}
