/**
 * ArticleDetail — view/edit form for a blog Article. Simpler than
 * ProjectDetail/BundleDetail: no sub-tables or attachments, just core
 * fields + a big Markdown textarea for BodyMarkdown (rendered on the Web
 * side by components/ArticleBody.tsx via react-markdown).
 *
 * Create/update uses multipart (CoverImage upload). Slug is auto-derived from
 * Title on the backend — not editable from the UI, so updating a title will
 * change the slug too.
 */
import { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ArrowLeft, Pencil, Loader2, Upload, X } from "lucide-react";
import Fetch from "@/utils/fetch";

export const ArticleDetail = () => {
  const { articleId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const isNew = articleId === "new";
  const isEditRoute = location.pathname.endsWith("/edit");
  const [isEditing, setIsEditing] = useState(isNew || isEditRoute);
  const [saving, setSaving] = useState(false);

  const [isVisible, setIsVisible] = useState(true);
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [publishedDate, setPublishedDate] = useState("");
  const [bodyMarkdown, setBodyMarkdown] = useState("");
  const [sortOrder, setSortOrder] = useState<string>("0");
  const [coverImageUrl, setCoverImageUrl] = useState<string>("");
  const [pendingCover, setPendingCover] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadArticle = useCallback(async () => {
    if (!articleId || isNew) return;
    const { ok, res } = await Fetch("GET", `/article/${articleId}`);
    if (ok && res.Success) {
      const data = res.Data;
      setIsVisible(data.IsVisible ?? true);
      setTitle(data.Title ?? "");
      setSubtitle(data.Subtitle ?? "");
      setPublishedDate(data.PublishedDate ?? "");
      setBodyMarkdown(data.BodyMarkdown ?? "");
      setSortOrder(data.SortOrder != null ? String(data.SortOrder) : "0");
      setCoverImageUrl(data.CoverImageUrl ?? "");
    }
  }, [articleId, isNew]);

  useEffect(() => {
    loadArticle();
  }, [articleId, isNew, loadArticle]);

  const handleCoverSelect = (file: File | null) => {
    if (!file) return;
    setPendingCover(file);
    setCoverImageUrl(URL.createObjectURL(file));
  };

  const handleCoverClear = () => {
    setPendingCover(null);
    setCoverImageUrl("");
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const body: Record<string, unknown> = {
        IsVisible: String(isVisible),
        Title: title,
        Subtitle: subtitle,
        PublishedDate: publishedDate,
        BodyMarkdown: bodyMarkdown,
        SortOrder: String(Number(sortOrder) || 0),
      };
      if (pendingCover) body.CoverImage = pendingCover;

      if (isNew) {
        const { ok, res } = await Fetch("POST", "/article/", body, null, "formdata");
        if (ok && res.Success) {
          navigate(`/articles/${res.Data.Id}`, { replace: true });
        }
      } else {
        const { ok } = await Fetch("PUT", `/article/${articleId}`, body, null, "formdata");
        if (ok) {
          setPendingCover(null);
          setIsEditing(false);
        }
      }
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    if (isNew) {
      navigate("/articles");
    } else {
      loadArticle();
      setPendingCover(null);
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
            onClick={() => navigate("/articles")}
            className="rounded-full"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">
              {isNew ? "New Article" : title || "Untitled Article"}
            </h1>
            <p className="text-muted-foreground mt-1">
              {isNew
                ? "Create a new blog article."
                : isEditing
                  ? "Update the article below."
                  : "Article details."}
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
              Show this article on the public site.
            </p>
          </div>
          <Switch
            checked={isVisible}
            onCheckedChange={setIsVisible}
            disabled={!isEditing}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="publishedDate">Published Date</Label>
            <Input
              id="publishedDate"
              type="date"
              value={publishedDate}
              onChange={(e) => setPublishedDate(e.target.value)}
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
              Tiebreaker when published dates match.
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="title">Title</Label>
          <Input
            id="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Article title"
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
          <Label>Cover Image</Label>
          {coverImageUrl ? (
            <div className="relative group rounded-lg border overflow-hidden bg-muted/30">
              <img
                src={coverImageUrl}
                alt="Cover"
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
                    onClick={handleCoverClear}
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
                  handleCoverSelect(e.target.files?.[0] ?? null);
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
                    handleCoverSelect(e.target.files?.[0] ?? null);
                    e.target.value = "";
                  }}
                />
              </label>
            )
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="bodyMarkdown">Body (Markdown)</Label>
          <Textarea
            id="bodyMarkdown"
            value={bodyMarkdown}
            onChange={(e) => setBodyMarkdown(e.target.value)}
            className="resize-y min-h-[400px] font-mono text-sm"
            placeholder="# Heading&#10;&#10;Paragraph text. **Bold**, *italic*, [link](https://...)."
            disabled={!isEditing}
          />
          <p className="text-xs text-muted-foreground">
            Markdown — headings, paragraphs, links, bold/italic, lists, code, images.
          </p>
        </div>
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
          <Button
            size="lg"
            onClick={handleSave}
            disabled={saving}
            className="w-40 font-semibold"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            {saving ? "Saving..." : "Save Article"}
          </Button>
        </div>
      )}
    </div>
  );
};
