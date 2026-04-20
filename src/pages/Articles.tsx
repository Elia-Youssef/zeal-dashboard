/**
 * Articles — list page for blog articles. Same list pattern as Projects.tsx /
 * Bundles.tsx: rows navigate to ArticleDetail.tsx. Default sort is
 * PublishedDate DESC so the newest article is on top.
 */
import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Plus, Trash2, ArrowUp, ArrowDown, ArrowUpDown } from "lucide-react";
import Fetch from "@/utils/fetch";
import { RevalidateButton } from "@/components/shared/RevalidateButton";

export interface Article {
  Id: number;
  IsVisible: boolean;
  Slug: string;
  Title: string;
  Subtitle: string;
  CoverImageUrl: string;
  PublishedDate: string;
  SortOrder: number;
}

export const Articles = () => {
  const navigate = useNavigate();
  const [articles, setArticles] = useState<Article[]>([]);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [sortKey, setSortKey] = useState<keyof Article | null>("PublishedDate");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");

  useEffect(() => {
    getArticles();
  }, []);

  const handleSort = (key: keyof Article) => {
    if (sortKey === key) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDirection("asc");
    }
  };

  const sortedArticles = useMemo(() => {
    if (!sortKey) return articles;
    return [...articles].sort((a, b) => {
      const aVal = a[sortKey];
      const bVal = b[sortKey];
      if (aVal == null && bVal == null) return 0;
      if (aVal == null) return 1;
      if (bVal == null) return -1;
      if (typeof aVal === "number" && typeof bVal === "number") {
        return sortDirection === "asc" ? aVal - bVal : bVal - aVal;
      }
      if (typeof aVal === "boolean" && typeof bVal === "boolean") {
        return sortDirection === "asc" ? Number(aVal) - Number(bVal) : Number(bVal) - Number(aVal);
      }
      const cmp = String(aVal).localeCompare(String(bVal), undefined, { numeric: true });
      return sortDirection === "asc" ? cmp : -cmp;
    });
  }, [articles, sortKey, sortDirection]);

  const SortIcon = ({ columnKey }: { columnKey: keyof Article }) => {
    if (sortKey === columnKey) {
      return sortDirection === "asc" ? <ArrowUp className="w-3.5 h-3.5" /> : <ArrowDown className="w-3.5 h-3.5" />;
    }
    return <ArrowUpDown className="w-3.5 h-3.5 opacity-30" />;
  };

  const handleAdd = () => {
    navigate("/articles/new/edit");
  };

  const handleDelete = async () => {
    if (deleteId === null) return;
    const { ok, res } = await Fetch("DELETE", `/article/${deleteId}`);
    if (ok && res.Success) {
      setArticles((prev) => prev.filter((a) => a.Id !== deleteId));
    }
    setDeleteId(null);
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Articles</h1>
        <p className="text-muted-foreground mt-2">
          Blog posts and long-form content.
        </p>
      </div>

      <div className="space-y-4">
        <div className="flex justify-end gap-2">
          <RevalidateButton tags={["articles", "sitemap"]} />
          <Button onClick={handleAdd} className="gap-1.5">
            <Plus className="w-4 h-4" />
            Add Article
          </Button>
        </div>

        <div className="rounded-md border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="cursor-pointer select-none w-[80px]" onClick={() => handleSort("SortOrder")}>
                  <div className="flex items-center gap-1">Order <SortIcon columnKey="SortOrder" /></div>
                </TableHead>
                <TableHead className="cursor-pointer select-none" onClick={() => handleSort("IsVisible")}>
                  <div className="flex items-center gap-1">Visible <SortIcon columnKey="IsVisible" /></div>
                </TableHead>
                <TableHead className="w-[80px]">Cover</TableHead>
                <TableHead className="cursor-pointer select-none" onClick={() => handleSort("Title")}>
                  <div className="flex items-center gap-1">Title <SortIcon columnKey="Title" /></div>
                </TableHead>
                <TableHead className="cursor-pointer select-none" onClick={() => handleSort("Subtitle")}>
                  <div className="flex items-center gap-1">Subtitle <SortIcon columnKey="Subtitle" /></div>
                </TableHead>
                <TableHead className="cursor-pointer select-none" onClick={() => handleSort("PublishedDate")}>
                  <div className="flex items-center gap-1">Published <SortIcon columnKey="PublishedDate" /></div>
                </TableHead>
                <TableHead className="text-right w-[80px]">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {articles.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="text-center text-muted-foreground py-8"
                  >
                    No articles yet. Click "Add Article" to create one.
                  </TableCell>
                </TableRow>
              ) : (
                sortedArticles.map((article) => (
                  <TableRow
                    key={article.Id}
                    className="cursor-pointer"
                    onClick={() => navigate(`/articles/${article.Id}`)}
                  >
                    <TableCell className="text-muted-foreground">{article.SortOrder}</TableCell>
                    <TableCell>
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${
                          article.IsVisible
                            ? "bg-primary/10 text-primary"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {article.IsVisible ? "Visible" : "Hidden"}
                      </span>
                    </TableCell>
                    <TableCell>
                      {article.CoverImageUrl ? (
                        <img
                          src={article.CoverImageUrl}
                          alt={article.Title}
                          className="w-10 h-10 rounded object-cover border"
                        />
                      ) : (
                        <span className="text-xs text-muted-foreground">No cover</span>
                      )}
                    </TableCell>
                    <TableCell className="font-medium">
                      {article.Title || "Untitled"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {article.Subtitle}
                    </TableCell>
                    <TableCell>{article.PublishedDate}</TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive hover:text-destructive"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteId(article.Id);
                        }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      <Dialog open={deleteId !== null} onOpenChange={() => setDeleteId(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete Article</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Are you sure you want to delete this article? This action cannot be undone.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteId(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );

  async function getArticles() {
    const { ok, res } = await Fetch("GET", "/article/all");
    if (ok && res.Success) {
      setArticles(res.Data ?? []);
    }
  }
};
