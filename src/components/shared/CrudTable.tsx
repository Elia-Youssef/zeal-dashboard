/**
 * CrudTable — the dashboard's workhorse reusable CRUD table + modal form.
 *
 * Used by almost every non-detail page (General.tsx Categories/Subcategories/
 * Testimonies/TitleHero/Team sections, etc.) and by the Media sub-table on
 * ProjectDetail.tsx. Not used by the Project/Bundle/Article list pages —
 * those are custom because they click-through to dedicated detail pages.
 *
 * Responsibilities:
 *   - Render a sortable table of rows.
 *   - Render an "Add" modal for create, and a per-row Edit/Delete pair.
 *   - Handle file uploads: file columns present a click-to-upload or
 *     hover-to-replace UI; the selected File is stashed under
 *     `_file_<columnKey>` and the display URL under the column key itself.
 *     Your onCreate/onUpdate reads `data._file_ImageUrl` (or similar) and
 *     passes it into Fetch(..., "formdata").
 *
 * Column types: text, textarea, switch, color, number, date, select, file.
 *   - select: pass `options: {value, label}[]`. For DYNAMIC options (e.g.
 *     populated from an API call), build the ColumnDef[] with useMemo in the
 *     parent — see General.tsx Subcategories section.
 *   - file: optional `accept` (MIME) and `previewKey` (fallback image url
 *     for the table preview — used for Media where the MediaUrl might be a
 *     video and we want to show its ThumbnailUrl instead).
 *   - hideInTable / hideInForm: control visibility per-surface without
 *     creating two separate column lists.
 *
 * Handler contract:
 *   - onCreate(data) => Promise<string>  // returns new id on success, "" on failure
 *   - onUpdate(id, data) => void | Promise<void>
 *   - onDelete(id) => void | Promise<void>
 */
import { useState, useRef, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from "@/components/ui/table";
import { Plus, Pencil, Trash2, Upload, X, Loader2, ArrowUp, ArrowDown, ArrowUpDown } from "lucide-react";

export interface ColumnDef {
  key: string;
  label: string;
  type:
    | "text"
    | "textarea"
    | "switch"
    | "color"
    | "number"
    | "date"
    | "select"
    | "file";
  accept?: string;
  options?: { value: string; label: string }[];
  hideInTable?: boolean;
  hideInForm?: boolean;
  /** When set on a file column, use this row field as the table preview image (fallback to the column's own value). */
  previewKey?: string;
}

export interface CrudTableProps {
  title: string;
  columns: ColumnDef[];
  rows: (Record<string, unknown> & { id: string })[];
  onCreate: (data: Record<string, unknown>) => Promise<string>;
  onUpdate: (id: string, data: Record<string, unknown>) => void | Promise<void>;
  onDelete: (id: string) => void | Promise<void>;
  headerAction?: React.ReactNode;
}

export const CrudTable = ({
  title,
  columns,
  rows,
  onCreate,
  onUpdate,
  onDelete,
  headerAction,
}: CrudTableProps) => {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [formData, setFormData] = useState<Record<string, unknown>>({});
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");

  const visibleColumns = columns.filter((c) => !c.hideInTable);
  const orderKey = columns.find((c) => c.key === "order" || c.key === "sort_order" || c.key === "SortOrder")?.key;

  const handleSort = (key: string) => {
    if (sortKey === key) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDirection("asc");
    }
  };

  const sortedRows = useMemo(() => {
    const activeKey = sortKey ?? orderKey;
    if (!activeKey) return rows;
    const dir = sortKey ? sortDirection : "asc";
    return [...rows].sort((a, b) => {
      const aVal = a[activeKey];
      const bVal = b[activeKey];
      if (aVal == null && bVal == null) return 0;
      if (aVal == null) return 1;
      if (bVal == null) return -1;
      if (typeof aVal === "number" && typeof bVal === "number") {
        return dir === "asc" ? aVal - bVal : bVal - aVal;
      }
      const cmp = String(aVal).localeCompare(String(bVal), undefined, { numeric: true });
      return dir === "asc" ? cmp : -cmp;
    });
  }, [rows, orderKey, sortKey, sortDirection]);

  const getEmptyRow = () => {
    const row: Record<string, unknown> = {};
    for (const col of columns) {
      if (col.type === "switch") row[col.key] = true;
      else if (col.type === "number") row[col.key] = 0;
      else row[col.key] = "";
    }
    return row;
  };

  const openAdd = () => {
    setEditId(null);
    setFormData(getEmptyRow());
    setDialogOpen(true);
  };

  const openEdit = (id: string) => {
    setEditId(id);
    const row = rows.find((r) => r.id === id);
    if (row) setFormData({ ...row });
    setDialogOpen(true);
  };

  const handleSubmit = async () => {
    setSaving(true);
    try {
      if (editId !== null) {
        await onUpdate(editId, formData);
      } else {
        await onCreate(formData);
      }
      setDialogOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (deleteId === null) return;
    setSaving(true);
    try {
      await onDelete(deleteId);
      setDeleteId(null);
    } finally {
      setSaving(false);
    }
  };

  const updateField = (key: string, value: unknown) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
  };

  const handleFileSelect = (key: string, file: File | null) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    updateField(key, url);
    updateField(`_file_${key}`, file);
    updateField(`_mime_${key}`, file.type);
  };

  const isVideoFile = (col: ColumnDef) => {
    const mime = formData[`_mime_${col.key}`] as string | undefined;
    if (mime) return mime.startsWith("video/");
    const url = (formData[col.key] as string) ?? "";
    if (url.startsWith("blob:")) return false;
    const mediaType = formData.MediaType as string | undefined;
    if (mediaType) return mediaType === "video";
    return /\.(mp4|webm|ogg|mov|avi)(\?|$)/i.test(url);
  };

  const renderFormField = (col: ColumnDef) => {
    const value = formData[col.key];

    switch (col.type) {
      case "switch":
        return (
          <div
            key={col.key}
            className="flex items-center justify-between rounded-lg border p-3"
          >
            <Label>{col.label}</Label>
            <Switch
              checked={!!value}
              onCheckedChange={(v) => updateField(col.key, v)}
            />
          </div>
        );
      case "textarea":
        return (
          <div key={col.key} className="space-y-2">
            <Label>{col.label}</Label>
            <Textarea
              value={(value as string) ?? ""}
              onChange={(e) => updateField(col.key, e.target.value)}
              className="resize-none min-h-[80px]"
            />
          </div>
        );
      case "color":
        return (
          <div key={col.key} className="space-y-2">
            <Label>{col.label}</Label>
            <div className="flex gap-2 items-center">
              <label
                className="relative w-10 h-10 rounded-md border border-input cursor-pointer shrink-0 overflow-hidden"
                style={{ backgroundColor: (value as string) || "#000000" }}
              >
                <input
                  type="color"
                  value={(value as string) || "#000000"}
                  onChange={(e) => updateField(col.key, e.target.value)}
                  className="absolute inset-0 opacity-0 cursor-pointer"
                />
              </label>
              <Input
                value={(value as string) ?? ""}
                onChange={(e) => updateField(col.key, e.target.value)}
                placeholder="#000000"
                className="flex-1"
              />
            </div>
          </div>
        );
      case "file":
        return (
          <div key={col.key} className="space-y-2">
            <Label>{col.label}</Label>
            {value ? (
              <div className="relative group rounded-lg border overflow-hidden bg-muted/30">
                {isVideoFile(col) ? (
                  <video
                    src={value as string}
                    className="w-full h-40 object-cover"
                    muted
                    playsInline
                  />
                ) : (
                  <img
                    src={value as string}
                    alt="Preview"
                    className="w-full h-40 object-cover"
                  />
                )}
                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => fileInputRefs.current[col.key]?.click()}
                  >
                    Replace
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    onClick={() => updateField(col.key, "")}
                  >
                    <X className="w-3.5 h-3.5" />
                  </Button>
                </div>
                <input
                  ref={(el) => {
                    fileInputRefs.current[col.key] = el;
                  }}
                  type="file"
                  accept={col.accept ?? "image/*,video/*"}
                  className="hidden"
                  onChange={(e) => {
                    handleFileSelect(col.key, e.target.files?.[0] ?? null);
                    e.target.value = "";
                  }}
                />
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-muted-foreground/25 hover:border-primary/50 p-6 cursor-pointer transition-colors">
                <Upload className="w-6 h-6 text-muted-foreground" />
                <span className="text-sm text-muted-foreground">
                  Click to upload
                </span>
                <input
                  type="file"
                  accept={col.accept ?? "image/*,video/*"}
                  className="hidden"
                  onChange={(e) => {
                    handleFileSelect(col.key, e.target.files?.[0] ?? null);
                    e.target.value = "";
                  }}
                />
              </label>
            )}
          </div>
        );
      case "select":
        return (
          <div key={col.key} className="space-y-2">
            <Label>{col.label}</Label>
            <select
              value={(value as string) ?? ""}
              onChange={(e) => updateField(col.key, e.target.value)}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">Select...</option>
              {col.options?.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        );
      case "date":
        return (
          <div key={col.key} className="space-y-2">
            <Label>{col.label}</Label>
            <Input
              type="date"
              value={(value as string) ?? ""}
              onChange={(e) => updateField(col.key, e.target.value)}
            />
          </div>
        );
      case "number":
        return (
          <div key={col.key} className="space-y-2">
            <Label>{col.label}</Label>
            <Input
              type="number"
              value={(value as number) ?? 0}
              onChange={(e) => updateField(col.key, Number(e.target.value))}
            />
          </div>
        );
      default:
        return (
          <div key={col.key} className="space-y-2">
            <Label>{col.label}</Label>
            <Input
              value={(value as string) ?? ""}
              onChange={(e) => updateField(col.key, e.target.value)}
            />
          </div>
        );
    }
  };

  const renderCellValue = (col: ColumnDef, value: unknown, row?: Record<string, unknown>) => {
    if (col.type === "switch") {
      return (
        <span
          className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${
            value
              ? "bg-primary/10 text-primary"
              : "bg-muted text-muted-foreground"
          }`}
        >
          {value ? "Visible" : "Hidden"}
        </span>
      );
    }
    if (col.type === "color") {
      return (
        <div className="flex items-center gap-2">
          <div
            className="w-5 h-5 rounded border"
            style={{ backgroundColor: (value as string) || "transparent" }}
          />
          <span className="text-xs text-muted-foreground">
            {value as string}
          </span>
        </div>
      );
    }
    if (col.type === "file") {
      const previewSrc = (col.previewKey && row?.[col.previewKey]) || value;
      if (!previewSrc)
        return <span className="text-xs text-muted-foreground">No file</span>;
      return (
        <img
          src={previewSrc as string}
          alt="Thumbnail"
          className="w-10 h-10 rounded object-cover border"
        />
      );
    }
    const str = String(value ?? "");
    return str.length > 50 ? str.slice(0, 50) + "..." : str;
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-semibold">{title}</h2>
        <div className="flex gap-2">
          {headerAction}
          <Button size="sm" onClick={openAdd} className="gap-1.5">
            <Plus className="w-4 h-4" />
            Add
          </Button>
        </div>
      </div>

      <div className="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              {visibleColumns.map((col) => (
                <TableHead
                  key={col.key}
                  className={col.type !== "file" ? "cursor-pointer select-none" : ""}
                  onClick={col.type !== "file" ? () => handleSort(col.key) : undefined}
                >
                  <div className="flex items-center gap-1">
                    {col.label}
                    {col.type !== "file" && (
                      sortKey === col.key ? (
                        sortDirection === "asc" ? (
                          <ArrowUp className="w-3.5 h-3.5" />
                        ) : (
                          <ArrowDown className="w-3.5 h-3.5" />
                        )
                      ) : (
                        <ArrowUpDown className="w-3.5 h-3.5 opacity-30" />
                      )
                    )}
                  </div>
                </TableHead>
              ))}
              <TableHead className="text-right w-[100px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sortedRows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={visibleColumns.length + 1}
                  className="text-center text-muted-foreground py-8"
                >
                  No items yet. Click "Add" to create one.
                </TableCell>
              </TableRow>
            ) : (
              sortedRows.map((row) => (
                <TableRow key={row.id}>
                  {visibleColumns.map((col) => (
                    <TableCell key={col.key}>
                      {renderCellValue(col, row[col.key], row)}
                    </TableCell>
                  ))}
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => openEdit(row.id)}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive hover:text-destructive"
                        onClick={() => setDeleteId(row.id)}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Add/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editId !== null ? "Edit" : "Add"} {title}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2 max-h-[60vh] overflow-y-auto">
            {columns.filter((c) => !c.hideInForm).map(renderFormField)}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={handleSubmit} disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              {saving ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteId !== null} onOpenChange={() => setDeleteId(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete Item</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Are you sure you want to delete this item? This action cannot be
            undone.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteId(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              {saving ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
