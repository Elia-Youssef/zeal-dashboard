/**
 * EditableTextArea — inline toggleable textarea for long-form singleton
 * content. Used in General.tsx for About Us, Scrolling Banner, Home Metadata,
 * Privacy Policy, Terms of Service.
 *
 * Behaviour:
 *   - Starts read-only. Clicking Edit flips to edit mode with Save/Cancel.
 *   - `onSave(text)` is async; the button stays disabled + shows Saving…
 *     until it resolves. On success we return to read-only mode.
 *   - `headerAction` is an optional slot on the right of the title (used for
 *     the RevalidateButton next to each singleton).
 */
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Pencil, Save, X, Loader2 } from "lucide-react";

interface EditableTextAreaProps {
  title: string;
  value: string;
  onSave: (value: string) => void | Promise<void>;
  headerAction?: React.ReactNode;
}

export const EditableTextArea = ({ title, value, onSave, headerAction }: EditableTextAreaProps) => {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [saving, setSaving] = useState(false);

  const handleEdit = () => {
    setDraft(value);
    setIsEditing(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(draft);
      setIsEditing(false);
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setDraft(value);
    setIsEditing(false);
  };

  return (
    <div className="space-y-3">
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-semibold">{title}</h2>
        <div className="flex gap-2">
          {!isEditing && headerAction}
          {!isEditing && (
            <Button variant="outline" size="sm" onClick={handleEdit} className="gap-1.5">
              <Pencil className="w-3.5 h-3.5" />
              Edit
            </Button>
          )}
        </div>
      </div>
      {isEditing ? (
        <div className="space-y-3">
          <Textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className="resize-none min-h-[120px]"
          />
          <div className="flex gap-2">
            <Button size="sm" onClick={handleSave} disabled={saving} className="gap-1.5">
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              {saving ? "Saving..." : "Save"}
            </Button>
            <Button variant="outline" size="sm" onClick={handleCancel} disabled={saving} className="gap-1.5">
              <X className="w-3.5 h-3.5" />
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <div className="rounded-md border bg-card p-4">
          <p className="text-sm text-muted-foreground whitespace-pre-wrap">
            {value || "No content yet. Click Edit to add some."}
          </p>
        </div>
      )}
    </div>
  );
};
