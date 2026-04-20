/**
 * BundleDetail — view/edit form for a Bundle + UI for managing the bundle's
 * many-to-many Project attachments.
 *
 * The attachments editor has its own Save button separate from the bundle-fields
 * save. It tracks a dirty flag and only calls PUT /bundle/:id/projects (with a
 * full Assignments array) when dirty. This decoupling lets the admin tweak
 * attachments without re-entering edit-mode on the core fields.
 *
 * Attachments UI is hidden on /bundles/new/edit — create the bundle first,
 * get an id, then manage attachments.
 *
 * Bundle create/update uses multipart FormData (has an Image). Attachments
 * update uses JSON body (just ids + sort orders).
 */
import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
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
  ArrowLeft,
  Pencil,
  Loader2,
  Upload,
  X,
  Plus,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import Fetch from "@/utils/fetch";

interface AttachedProject {
  Id: number;
  Title: string;
  CategoryName?: string;
  SubcategoryName?: string;
}

interface AvailableProject {
  Id: number;
  Title: string;
  CategoryName?: string;
  SubcategoryName?: string;
}

export const BundleDetail = () => {
  const { bundleId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const isNew = bundleId === "new";
  const isEditRoute = location.pathname.endsWith("/edit");
  const [isEditing, setIsEditing] = useState(isNew || isEditRoute);
  const [saving, setSaving] = useState(false);

  // Core bundle fields
  const [isVisible, setIsVisible] = useState(true);
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [description, setDescription] = useState("");
  const [sortOrder, setSortOrder] = useState<string>("0");
  const [price, setPrice] = useState<string>("0");
  const [priceNote, setPriceNote] = useState("");
  const [imageUrl, setImageUrl] = useState<string>("");
  const [pendingImage, setPendingImage] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Projects attachment state
  const [attachedProjects, setAttachedProjects] = useState<AttachedProject[]>([]);
  const [allProjects, setAllProjects] = useState<AvailableProject[]>([]);
  const [attachmentsDirty, setAttachmentsDirty] = useState(false);
  const [savingAttachments, setSavingAttachments] = useState(false);
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [addSearch, setAddSearch] = useState("");

  const availableProjects = useMemo(() => {
    const attachedIds = new Set(attachedProjects.map((p) => p.Id));
    const unattached = allProjects.filter((p) => !attachedIds.has(p.Id));
    if (!addSearch) return unattached;
    const q = addSearch.toLowerCase();
    return unattached.filter(
      (p) =>
        p.Title.toLowerCase().includes(q) ||
        (p.CategoryName ?? "").toLowerCase().includes(q) ||
        (p.SubcategoryName ?? "").toLowerCase().includes(q),
    );
  }, [allProjects, attachedProjects, addSearch]);

  const loadBundle = useCallback(async () => {
    if (!bundleId || isNew) return;
    const { ok, res } = await Fetch("GET", `/bundle/${bundleId}`);
    if (ok && res.Success) {
      const data = res.Data;
      setIsVisible(data.IsVisible ?? true);
      setTitle(data.Title ?? "");
      setSubtitle(data.Subtitle ?? "");
      setDescription(data.Description ?? "");
      setSortOrder(data.SortOrder != null ? String(data.SortOrder) : "0");
      setPrice(data.Price != null ? String(data.Price) : "0");
      setPriceNote(data.PriceNote ?? "");
      setImageUrl(data.ImageUrl ?? "");
      setAttachedProjects(
        (data.Projects ?? []).map((p: any) => ({
          Id: p.Id,
          Title: p.Title,
          CategoryName: p.CategoryName,
          SubcategoryName: p.SubcategoryName,
        })),
      );
      setAttachmentsDirty(false);
    }
  }, [bundleId, isNew]);

  useEffect(() => {
    loadBundle();
    getAllProjects();
  }, [bundleId, isNew, loadBundle]);

  const handleImageSelect = (file: File | null) => {
    if (!file) return;
    setPendingImage(file);
    setImageUrl(URL.createObjectURL(file));
  };

  const handleImageClear = () => {
    setPendingImage(null);
    setImageUrl("");
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const body: Record<string, unknown> = {
        IsVisible: String(isVisible),
        Title: title,
        Subtitle: subtitle,
        Description: description,
        SortOrder: String(Number(sortOrder) || 0),
        Price: String(Number(price) || 0),
        PriceNote: priceNote,
      };
      if (pendingImage) body.Image = pendingImage;

      if (isNew) {
        const { ok, res } = await Fetch("POST", "/bundle/", body, null, "formdata");
        if (ok && res.Success) {
          navigate(`/bundles/${res.Data.Id}`, { replace: true });
        }
      } else {
        const { ok } = await Fetch("PUT", `/bundle/${bundleId}`, body, null, "formdata");
        if (ok) {
          setPendingImage(null);
          setIsEditing(false);
        }
      }
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    if (isNew) {
      navigate("/bundles");
    } else {
      loadBundle();
      setPendingImage(null);
      setIsEditing(false);
    }
  };

  const moveAttached = (index: number, delta: number) => {
    const next = [...attachedProjects];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setAttachedProjects(next);
    setAttachmentsDirty(true);
  };

  const removeAttached = (index: number) => {
    setAttachedProjects((prev) => prev.filter((_, i) => i !== index));
    setAttachmentsDirty(true);
  };

  const addAttached = (project: AvailableProject) => {
    setAttachedProjects((prev) => [...prev, project]);
    setAttachmentsDirty(true);
    setAddDialogOpen(false);
    setAddSearch("");
  };

  const saveAttachments = async () => {
    if (!bundleId || isNew) return;
    setSavingAttachments(true);
    try {
      const { ok } = await Fetch("PUT", `/bundle/${bundleId}/projects`, {
        Assignments: attachedProjects.map((p, i) => ({
          ProjectId: p.Id,
          SortOrder: i,
        })),
      });
      if (ok) setAttachmentsDirty(false);
    } finally {
      setSavingAttachments(false);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-300 max-w-3xl">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate("/bundles")}
            className="rounded-full"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">
              {isNew ? "New Bundle" : title || "Untitled Bundle"}
            </h1>
            <p className="text-muted-foreground mt-1">
              {isNew
                ? "Create a new treatment bundle."
                : isEditing
                  ? "Update the bundle details below."
                  : "Bundle details."}
            </p>
          </div>
        </div>
        {!isNew && !isEditing && (
          <Button onClick={() => setIsEditing(true)} className="gap-1.5">
            <Pencil className="w-4 h-4" />
            Edit
          </Button>
        )}
      </div>

      <div className="space-y-6 bg-card p-8 rounded-xl border shadow-sm">
        <div className="flex items-center justify-between rounded-lg border p-4">
          <div className="space-y-0.5">
            <Label className="text-base">Visible</Label>
            <p className="text-sm text-muted-foreground">
              Show this bundle on the public site.
            </p>
          </div>
          <Switch
            checked={isVisible}
            onCheckedChange={setIsVisible}
            disabled={!isEditing}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="sortOrder">Sort Order</Label>
          <Input
            id="sortOrder"
            type="number"
            min={0}
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
            placeholder="0"
            disabled={!isEditing}
          />
          <p className="text-xs text-muted-foreground">
            Lower numbers appear first.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="price">Price</Label>
            <Input
              id="price"
              type="number"
              min={0}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="0"
              disabled={!isEditing}
            />
            <p className="text-xs text-muted-foreground">
              Whole-number price. 0 means unpriced.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="priceNote">Price Note</Label>
            <Input
              id="priceNote"
              value={priceNote}
              onChange={(e) => setPriceNote(e.target.value)}
              placeholder="e.g. starting at, $, all-inclusive"
              disabled={!isEditing}
            />
            <p className="text-xs text-muted-foreground">
              Free-text shown alongside the price.
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="title">Title</Label>
          <Input
            id="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Pre-wedding"
            disabled={!isEditing}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="subtitle">Subtitle</Label>
          <Input
            id="subtitle"
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            placeholder="Short tagline"
            disabled={!isEditing}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="description">Description</Label>
          <Textarea
            id="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="resize-none min-h-[120px]"
            placeholder="Describe the bundle..."
            disabled={!isEditing}
          />
        </div>

        <div className="space-y-2">
          <Label>Image</Label>
          {imageUrl ? (
            <div className="relative group rounded-lg border overflow-hidden bg-muted/30">
              <img
                src={imageUrl}
                alt="Bundle"
                className="w-full h-56 object-cover"
              />
              {isEditing && (
                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    Replace
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    onClick={handleImageClear}
                  >
                    <X className="w-3.5 h-3.5" />
                  </Button>
                </div>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  handleImageSelect(e.target.files?.[0] ?? null);
                  e.target.value = "";
                }}
              />
            </div>
          ) : (
            isEditing && (
              <label className="flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-muted-foreground/25 hover:border-primary/50 p-6 cursor-pointer transition-colors">
                <Upload className="w-6 h-6 text-muted-foreground" />
                <span className="text-sm text-muted-foreground">
                  Click to upload
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    handleImageSelect(e.target.files?.[0] ?? null);
                    e.target.value = "";
                  }}
                />
              </label>
            )
          )}
        </div>
      </div>

      {!isNew && (
        <div className="rounded-xl border bg-card p-8 shadow-sm space-y-4">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-lg font-semibold">Included Projects</h2>
              <p className="text-sm text-muted-foreground mt-1">
                Procedures that make up this bundle. Drag-order via the arrows.
              </p>
            </div>
            <div className="flex gap-2">
              {attachmentsDirty && (
                <Button
                  onClick={saveAttachments}
                  disabled={savingAttachments}
                  size="sm"
                  className="gap-1.5"
                >
                  {savingAttachments && (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  )}
                  {savingAttachments ? "Saving..." : "Save Attachments"}
                </Button>
              )}
              <Button
                size="sm"
                variant="outline"
                onClick={() => setAddDialogOpen(true)}
                className="gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Add Project
              </Button>
            </div>
          </div>

          <div className="rounded-md border">
            {attachedProjects.length === 0 ? (
              <div className="text-center text-muted-foreground py-8 text-sm">
                No projects attached yet. Click "Add Project" to include one.
              </div>
            ) : (
              <ul className="divide-y">
                {attachedProjects.map((project, idx) => (
                  <li
                    key={project.Id}
                    className="flex items-center gap-3 p-3"
                  >
                    <span className="text-sm text-muted-foreground tabular-nums w-6 text-right">
                      {idx + 1}.
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium truncate">
                        {project.Title}
                      </div>
                      {(project.CategoryName || project.SubcategoryName) && (
                        <div className="text-xs text-muted-foreground truncate">
                          {project.CategoryName}
                          {project.CategoryName && project.SubcategoryName && " / "}
                          {project.SubcategoryName}
                        </div>
                      )}
                    </div>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => moveAttached(idx, -1)}
                        disabled={idx === 0}
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => moveAttached(idx, 1)}
                        disabled={idx === attachedProjects.length - 1}
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive hover:text-destructive"
                        onClick={() => removeAttached(idx)}
                      >
                        <X className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {isEditing && (
        <div className="flex justify-end gap-4 pb-12">
          <Button
            variant="outline"
            size="lg"
            onClick={handleCancel}
            disabled={saving}
            className="w-32"
          >
            Cancel
          </Button>
          <Button
            size="lg"
            onClick={handleSave}
            disabled={saving}
            className="w-40 font-semibold"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            {saving ? "Saving..." : "Save Bundle"}
          </Button>
        </div>
      )}

      <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Add Project to Bundle</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Input
              placeholder="Search by title, category, or subcategory..."
              value={addSearch}
              onChange={(e) => setAddSearch(e.target.value)}
            />
            <div className="max-h-[50vh] overflow-y-auto rounded-md border">
              {availableProjects.length === 0 ? (
                <div className="text-center text-muted-foreground py-8 text-sm">
                  {allProjects.length === 0
                    ? "No projects exist yet."
                    : attachedProjects.length === allProjects.length
                      ? "All projects are already attached."
                      : "No projects match your search."}
                </div>
              ) : (
                <ul className="divide-y">
                  {availableProjects.map((project) => (
                    <li
                      key={project.Id}
                      className="flex items-center justify-between p-3 hover:bg-muted/50 transition-colors"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="font-medium truncate">
                          {project.Title}
                        </div>
                        {(project.CategoryName || project.SubcategoryName) && (
                          <div className="text-xs text-muted-foreground truncate">
                            {project.CategoryName}
                            {project.CategoryName && project.SubcategoryName && " / "}
                            {project.SubcategoryName}
                          </div>
                        )}
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => addAttached(project)}
                      >
                        Add
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddDialogOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );

  async function getAllProjects() {
    const { ok, res } = await Fetch("GET", "/project/all");
    if (ok && res.Success) {
      setAllProjects(
        (res.Data ?? []).map((p: any) => ({
          Id: p.Id,
          Title: p.Title,
          CategoryName: p.CategoryName,
          SubcategoryName: p.SubcategoryName,
        })),
      );
    }
  }
};
