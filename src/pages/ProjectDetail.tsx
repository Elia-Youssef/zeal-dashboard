/**
 * ProjectDetail — view/edit form for a single Project, plus a nested Media
 * CrudTable for its attached images/videos.
 *
 * Routes: /projects/new/edit (create) | /projects/:id (view) | /projects/:id/edit.
 *
 * Key patterns here:
 *   - Category → Subcategory dependent dropdowns: the two selects are
 *     coupled by handleCategoryChange — changing Category clears the
 *     Subcategory selection if it no longer belongs. Only SubcategoryId is
 *     sent on save; CategoryId is UI-only (the backend re-derives it via
 *     the join).
 *   - Price/PriceNote: whole-integer price (0 = unpriced, filtered out of
 *     the /pricing page on the web side).
 *   - New-project media: stashed in `pendingMedia` Map until the project is
 *     saved (gets an Id), then uploaded sequentially in handleSave. For
 *     existing projects, Media uploads go directly to the backend.
 */
import { useState, useEffect, useCallback, useMemo } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { CrudTable, type ColumnDef } from "@/components/shared/CrudTable";
import { ArrowLeft, Pencil, Loader2 } from "lucide-react";
import Fetch from "@/utils/fetch";

type Row = Record<string, unknown> & { id: string };

interface Category {
  Id: number;
  Text: string;
}

interface Subcategory {
  Id: number;
  Text: string;
  CategoryId: number;
}

const mediaColumns: ColumnDef[] = [
  { key: "SortOrder", label: "Order", type: "number" },
  { key: "MediaUrl", label: "Media", type: "file", accept: "image/*,video/*", previewKey: "ThumbnailUrl" },
  { key: "ThumbnailUrl", label: "Thumbnail", type: "file", accept: "image/*", hideInTable: true },
  { key: "Alt", label: "Alt Text", type: "text" },
  { key: "MediaType", label: "Type", type: "text", hideInForm: true },
  { key: "IsVisible", label: "Visible", type: "switch" },
  { key: "IsProfile", label: "Profile", type: "switch" },
];

function mapRow(item: any): Row {
  return { ...item, id: String(item.Id) };
}

function mapRows(data: any[]): Row[] {
  return (data ?? []).map(mapRow);
}

export const ProjectDetail = () => {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const isNew = projectId === "new";
  const isEditRoute = location.pathname.endsWith("/edit");
  const [isEditing, setIsEditing] = useState(isNew || isEditRoute);
  const [saving, setSaving] = useState(false);

  const [isVisible, setIsVisible] = useState(false);
  const [title, setTitle] = useState("");
  const [tagText, setTagText] = useState("");
  const [tagColor, setTagColor] = useState("#000000");
  const [description, setDescription] = useState("");
  const [clientName, setClientName] = useState("");
  const [projectDate, setProjectDate] = useState("");
  const [isFeatured, setIsFeatured] = useState(false);
  const [featuredOrder, setFeaturedOrder] = useState<string>("");
  const [sortOrder, setSortOrder] = useState<string>("0");
  const [categoryId, setCategoryId] = useState("");
  const [subcategoryId, setSubcategoryId] = useState("");
  const [price, setPrice] = useState<string>("0");
  const [priceNote, setPriceNote] = useState("");
  const [media, setMedia] = useState<Row[]>([]);
  const [pendingMedia, setPendingMedia] = useState<Map<string, Record<string, unknown>>>(new Map());
  const [tempIdCounter, setTempIdCounter] = useState(0);
  const [categories, setCategories] = useState<Category[]>([]);
  const [subcategories, setSubcategories] = useState<Subcategory[]>([]);

  const filteredSubcategories = useMemo(() => {
    if (!categoryId) return [];
    const cId = Number(categoryId);
    return subcategories.filter((s) => s.CategoryId === cId);
  }, [subcategories, categoryId]);

  const loadProject = useCallback(async () => {
    if (!projectId || isNew) return;
    const { ok, res } = await Fetch("GET", `/project/${projectId}`);
    if (ok && res.Success) {
      const data = res.Data;
      setIsVisible(data.IsVisible ?? false);
      setTitle(data.Title ?? "");
      setTagText(data.TagText ?? "");
      setTagColor(data.TagColor ?? "#000000");
      setDescription(data.Description ?? "");
      setClientName(data.ClientName ?? "");
      setProjectDate(data.ProjectDate ?? "");
      setIsFeatured(data.IsFeatured ?? false);
      setFeaturedOrder(data.FeaturedOrder != null ? String(data.FeaturedOrder) : "");
      setSortOrder(data.SortOrder != null ? String(data.SortOrder) : "0");
      setSubcategoryId(String(data.SubcategoryId ?? ""));
      setCategoryId(String(data.CategoryId ?? ""));
      setPrice(data.Price != null ? String(data.Price) : "0");
      setPriceNote(data.PriceNote ?? "");
    }
  }, [projectId, isNew]);

  useEffect(() => {
    loadProject();

    if (projectId && !isNew) {
      getMedia();
    }

    getCategories();
    getSubcategories();
  }, [projectId, isNew, loadProject]);

  const handleCategoryChange = (newCategoryId: string) => {
    setCategoryId(newCategoryId);
    // Clear subcategory if it doesn't belong to the new category
    if (subcategoryId) {
      const currentSub = subcategories.find((s) => s.Id === Number(subcategoryId));
      if (!currentSub || String(currentSub.CategoryId) !== newCategoryId) {
        setSubcategoryId("");
      }
    }
  };

  const handleSave = async () => {
    if (!projectId) return;
    setSaving(true);
    try {
      const body = {
        IsVisible: isVisible,
        Title: title,
        TagText: tagText,
        TagColor: tagColor,
        Description: description,
        ClientName: clientName,
        ProjectDate: projectDate,
        IsFeatured: isFeatured,
        FeaturedOrder: featuredOrder !== "" ? Number(featuredOrder) : null,
        SortOrder: Number(sortOrder) || 0,
        SubcategoryId: Number(subcategoryId) || 0,
        Price: Number(price) || 0,
        PriceNote: priceNote,
      };
      if (isNew) {
        const { ok, res } = await Fetch("POST", "/project/", body);
        if (ok && res.Success) {
          const newId = res.Data.Id;
          for (const [, data] of pendingMedia) {
            const mediaBody: Record<string, unknown> = {
              Alt: data.Alt,
              IsVisible: String(data.IsVisible ?? true),
              IsProfile: String(data.IsProfile ?? false),
              SortOrder: String(data.SortOrder ?? 0),
              ProjectId: String(newId),
              Media: data._file_MediaUrl,
            };
            if (data._file_ThumbnailUrl) mediaBody.Thumbnail = data._file_ThumbnailUrl;
            await Fetch("POST", "/media/", mediaBody, null, "formdata");
          }
          navigate(`/projects/${newId}`, { replace: true });
        }
      } else {
        await Fetch("PUT", `/project/${projectId}`, body);
        setIsEditing(false);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    if (isNew) {
      navigate("/projects");
    } else {
      loadProject();
      setIsEditing(false);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-300 max-w-3xl">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate("/projects")}
            className="rounded-full"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">
              {isNew ? "New Project" : title || "Untitled Project"}
            </h1>
            <p className="text-muted-foreground mt-1">
              {isNew
                ? "Create a new portfolio project."
                : isEditing
                  ? "Update the project details below."
                  : "Project details."}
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
              Show this project on the public site.
            </p>
          </div>
          <Switch
            checked={isVisible}
            onCheckedChange={setIsVisible}
            disabled={!isEditing}
          />
        </div>

        <div className="flex items-center justify-between rounded-lg border p-4">
          <div className="space-y-0.5">
            <Label className="text-base">Featured</Label>
            <p className="text-sm text-muted-foreground">
              Feature this project on the public site.
            </p>
          </div>
          <Switch
            checked={isFeatured}
            onCheckedChange={setIsFeatured}
            disabled={!isEditing}
          />
        </div>

        {isFeatured && (
          <div className="space-y-2">
            <Label htmlFor="featuredOrder">Featured Order</Label>
            <Input
              id="featuredOrder"
              type="number"
              min={1}
              value={featuredOrder}
              onChange={(e) => setFeaturedOrder(e.target.value)}
              placeholder="e.g. 1, 2, 3"
              disabled={!isEditing}
            />
            <p className="text-xs text-muted-foreground">
              Lower numbers appear first. Leave empty to sort last.
            </p>
          </div>
        )}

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

        <div className="space-y-2">
          <Label htmlFor="title">Title</Label>
          <Input
            id="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Project title"
            disabled={!isEditing}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="tagText">Tag Text</Label>
            <Input
              id="tagText"
              value={tagText}
              onChange={(e) => setTagText(e.target.value)}
              placeholder="e.g. Featured, New"
              disabled={!isEditing}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="tagColor">Tag Color</Label>
            <div className="flex gap-2 items-center">
              <label
                className={`relative w-10 h-10 rounded-md border border-input shrink-0 overflow-hidden ${isEditing ? "cursor-pointer" : "opacity-50"}`}
                style={{ backgroundColor: tagColor }}
              >
                <input
                  type="color"
                  value={tagColor}
                  onChange={(e) => setTagColor(e.target.value)}
                  className="absolute inset-0 opacity-0 cursor-pointer"
                  disabled={!isEditing}
                />
              </label>
              <Input
                id="tagColor"
                value={tagColor}
                onChange={(e) => setTagColor(e.target.value)}
                placeholder="#000000"
                className="flex-1"
                disabled={!isEditing}
              />
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="description">Description</Label>
          <Textarea
            id="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="resize-none min-h-[120px]"
            placeholder="Describe the project..."
            disabled={!isEditing}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="clientName">Client Name</Label>
            <Input
              id="clientName"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="Client name"
              disabled={!isEditing}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="projectDate">Project Date</Label>
            <Input
              id="projectDate"
              type="date"
              value={projectDate}
              onChange={(e) => setProjectDate(e.target.value)}
              disabled={!isEditing}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="categoryId">Category</Label>
            <select
              id="categoryId"
              value={categoryId}
              onChange={(e) => handleCategoryChange(e.target.value)}
              disabled={!isEditing}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
            >
              <option value="">No category</option>
              {categories.map((cat) => (
                <option key={cat.Id} value={cat.Id}>
                  {cat.Text}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="subcategoryId">Subcategory</Label>
            <select
              id="subcategoryId"
              value={subcategoryId}
              onChange={(e) => setSubcategoryId(e.target.value)}
              disabled={!isEditing || !categoryId}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
            >
              <option value="">
                {categoryId ? "No subcategory" : "Select a category first"}
              </option>
              {filteredSubcategories.map((sub) => (
                <option key={sub.Id} value={sub.Id}>
                  {sub.Text}
                </option>
              ))}
            </select>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          Categories and subcategories are managed from the General page.
        </p>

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
              Whole-number price. 0 means unpriced (hidden from pricing page).
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="priceNote">Price Note</Label>
            <Input
              id="priceNote"
              value={priceNote}
              onChange={(e) => setPriceNote(e.target.value)}
              placeholder="e.g. starting at, per session, $"
              disabled={!isEditing}
            />
            <p className="text-xs text-muted-foreground">
              Free-text prefix/suffix shown next to the price.
            </p>
          </div>
        </div>
      </div>

      <div className="rounded-xl border bg-card p-8 shadow-sm">
        <CrudTable
          title="Media"
          columns={mediaColumns}
          rows={media}
          onCreate={async (data) => {
            if (isNew) {
              const tempId = `temp-${tempIdCounter}`;
              setTempIdCounter((c) => c + 1);
              const row: Row = {
                id: tempId,
                SortOrder: data.SortOrder ?? 0,
                MediaUrl: data.MediaUrl,
                Alt: data.Alt,
                MediaType: "",
                IsVisible: data.IsVisible ?? true,
                IsProfile: data.IsProfile ?? false,
              };
              setMedia((prev) => [...prev, row]);
              setPendingMedia((prev) => new Map(prev).set(tempId, data));
              return tempId;
            }
            const createBody: Record<string, unknown> = {
              Alt: data.Alt,
              IsVisible: String(data.IsVisible ?? true),
              IsProfile: String(data.IsProfile ?? false),
              SortOrder: String(data.SortOrder ?? 0),
              ProjectId: String(projectId),
              Media: data._file_MediaUrl,
            };
            if (data._file_ThumbnailUrl) createBody.Thumbnail = data._file_ThumbnailUrl;
            const { ok, res } = await Fetch(
              "POST",
              "/media/",
              createBody,
              null,
              "formdata",
            );
            if (ok && res.Success) {
              setMedia((prev) => [...prev, mapRow(res.Data)]);
              return String(res.Data.Id);
            }
            return "";
          }}
          onUpdate={async (id, data) => {
            if (isNew) {
              setMedia((prev) =>
                prev.map((r) => (r.id === id ? { ...r, ...data, id } : r)),
              );
              setPendingMedia((prev) => {
                const next = new Map(prev);
                const existing = next.get(id) ?? {};
                next.set(id, { ...existing, ...data });
                return next;
              });
              return;
            }
            const body: Record<string, unknown> = {
              Alt: data.Alt,
              IsVisible: String(data.IsVisible ?? true),
              IsProfile: String(data.IsProfile ?? false),
              SortOrder: String(data.SortOrder ?? 0),
              ProjectId: String(projectId),
            };
            if (data._file_MediaUrl) body.Media = data._file_MediaUrl;
            if (data._file_ThumbnailUrl) body.Thumbnail = data._file_ThumbnailUrl;
            const { ok, res } = await Fetch(
              "PUT",
              `/media/${id}`,
              body,
              null,
              "formdata",
            );
            if (ok && res.Success) {
              setMedia((prev) =>
                prev.map((r) => (r.id === id ? mapRow(res.Data) : r)),
              );
            }
          }}
          onDelete={async (id) => {
            if (isNew) {
              setMedia((prev) => prev.filter((r) => r.id !== id));
              setPendingMedia((prev) => {
                const next = new Map(prev);
                next.delete(id);
                return next;
              });
              return;
            }
            const { ok, res } = await Fetch("DELETE", `/media/${id}`);
            if (ok && res.Success) {
              setMedia((prev) => prev.filter((r) => r.id !== id));
            }
          }}
        />
      </div>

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
          <Button size="lg" onClick={handleSave} disabled={saving} className="w-40 font-semibold">
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            {saving ? "Saving..." : "Save Project"}
          </Button>
        </div>
      )}
    </div>
  );

  async function getMedia() {
    const { ok, res } = await Fetch("GET", `/media/project/${projectId}/all`);
    if (ok && res.Success) {
      setMedia(mapRows(res.Data));
    }
  }

  async function getCategories() {
    const { ok, res } = await Fetch("GET", "/category/all");
    if (ok && res.Success) {
      setCategories(res.Data ?? []);
    }
  }

  async function getSubcategories() {
    const { ok, res } = await Fetch("GET", "/subcategory/all");
    if (ok && res.Success) {
      setSubcategories(res.Data ?? []);
    }
  }
};
