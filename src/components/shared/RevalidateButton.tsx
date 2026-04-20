/**
 * RevalidateButton — small button that calls the Web's ISR webhook for a
 * specific set of tags. Used next to every editable section so the admin can
 * push content changes to the live site without waiting for the 24-hour
 * revalidate period. See utils/revalidate.ts for the tag union + full flow.
 *
 * Visual states: idle (refresh icon) → loading (spinner) → success
 * (checkmark) → idle, or error (X) → idle. Reverts after ~2s.
 */
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { RefreshCw, Check, X } from "lucide-react";
import { revalidate, type RevalidateTag } from "@/utils/revalidate";

interface RevalidateButtonProps {
  tags: RevalidateTag[];
  label?: string;
}

export const RevalidateButton = ({ tags, label = "Revalidate" }: RevalidateButtonProps) => {
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");

  const handleClick = async () => {
    setStatus("loading");
    const result = await revalidate(tags);
    setStatus(result.ok ? "success" : "error");
    setTimeout(() => setStatus("idle"), 2000);
  };

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={handleClick}
      disabled={status === "loading"}
      className={`gap-1.5 transition-colors ${
        status === "success"
          ? "border-green-500 text-green-600 hover:text-green-600"
          : status === "error"
            ? "border-destructive text-destructive hover:text-destructive"
            : ""
      }`}
    >
      {status === "loading" ? (
        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
      ) : status === "success" ? (
        <Check className="w-3.5 h-3.5" />
      ) : status === "error" ? (
        <X className="w-3.5 h-3.5" />
      ) : (
        <RefreshCw className="w-3.5 h-3.5" />
      )}
      {status === "success" ? "Revalidated" : status === "error" ? "Failed" : label}
    </Button>
  );
};
