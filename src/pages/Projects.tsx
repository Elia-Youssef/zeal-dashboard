/**
 * Projects — list page. Doesn't use CrudTable because rows click-through to
 * a dedicated detail page (ProjectDetail.tsx) rather than opening an inline
 * modal. Mirrors Bundles.tsx and Articles.tsx — same pattern.
 *
 * Columns: Order, Visible, Title, Category, Subcategory, Tag, Client, Date.
 * Sortable by any column. Delete is inline (confirmation modal); add/edit
 * navigate to /projects/new/edit and /projects/:id/edit respectively.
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

export interface Project {
  Id: number;
  IsVisible: boolean;
  Title: string;
  TagText: string;
  TagColor: string;
  Description: string;
  ClientName: string;
  ProjectDate: string;
  IsFeatured: boolean;
  FeaturedOrder: number | null;
  SortOrder: number;
  SubcategoryId: number;
  SubcategoryName: string;
  CategoryId: number;
  CategoryName: string;
}

export const Projects = () => {
  const navigate = useNavigate();
  const [projects, setProjects] = useState<Project[]>([]);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [sortKey, setSortKey] = useState<keyof Project | null>(null);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");

  useEffect(() => {
    getProjects();
  }, []);

  const handleSort = (key: keyof Project) => {
    if (sortKey === key) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDirection("asc");
    }
  };

  const sortedProjects = useMemo(() => {
    if (!sortKey) return projects;
    return [...projects].sort((a, b) => {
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
  }, [projects, sortKey, sortDirection]);

  const SortIcon = ({ columnKey }: { columnKey: keyof Project }) => {
    if (sortKey === columnKey) {
      return sortDirection === "asc" ? <ArrowUp className="w-3.5 h-3.5" /> : <ArrowDown className="w-3.5 h-3.5" />;
    }
    return <ArrowUpDown className="w-3.5 h-3.5 opacity-30" />;
  };

  const handleAdd = () => {
    navigate("/projects/new/edit");
  };

  const handleDelete = async () => {
    if (deleteId === null) return;
    const { ok, res } = await Fetch("DELETE", `/project/${deleteId}`);
    if (ok && res.Success) {
      setProjects((prev) => prev.filter((p) => p.Id !== deleteId));
    }
    setDeleteId(null);
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Projects</h1>
        <p className="text-muted-foreground mt-2">
          Manage your portfolio projects.
        </p>
      </div>

      <div className="space-y-4">
        <div className="flex justify-end gap-2">
          <RevalidateButton tags={["projects", "sitemap"]} />
          <Button onClick={handleAdd} className="gap-1.5">
            <Plus className="w-4 h-4" />
            Add Project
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
                <TableHead className="cursor-pointer select-none" onClick={() => handleSort("Title")}>
                  <div className="flex items-center gap-1">Title <SortIcon columnKey="Title" /></div>
                </TableHead>
                <TableHead className="cursor-pointer select-none" onClick={() => handleSort("CategoryName")}>
                  <div className="flex items-center gap-1">Category <SortIcon columnKey="CategoryName" /></div>
                </TableHead>
                <TableHead className="cursor-pointer select-none" onClick={() => handleSort("SubcategoryName")}>
                  <div className="flex items-center gap-1">Subcategory <SortIcon columnKey="SubcategoryName" /></div>
                </TableHead>
                <TableHead className="cursor-pointer select-none" onClick={() => handleSort("TagText")}>
                  <div className="flex items-center gap-1">Tag <SortIcon columnKey="TagText" /></div>
                </TableHead>
                <TableHead className="cursor-pointer select-none" onClick={() => handleSort("ClientName")}>
                  <div className="flex items-center gap-1">Client <SortIcon columnKey="ClientName" /></div>
                </TableHead>
                <TableHead className="cursor-pointer select-none" onClick={() => handleSort("ProjectDate")}>
                  <div className="flex items-center gap-1">Date <SortIcon columnKey="ProjectDate" /></div>
                </TableHead>
                <TableHead className="text-right w-[80px]">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {projects.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={9}
                    className="text-center text-muted-foreground py-8"
                  >
                    No projects yet. Click "Add Project" to create one.
                  </TableCell>
                </TableRow>
              ) : (
                sortedProjects.map((project) => (
                  <TableRow
                    key={project.Id}
                    className="cursor-pointer"
                    onClick={() => navigate(`/projects/${project.Id}`)}
                  >
                    <TableCell className="text-muted-foreground">{project.SortOrder}</TableCell>
                    <TableCell>
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${
                          project.IsVisible
                            ? "bg-primary/10 text-primary"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {project.IsVisible ? "Visible" : "Hidden"}
                      </span>
                    </TableCell>
                    <TableCell className="font-medium">
                      {project.Title || "Untitled"}
                    </TableCell>
                    <TableCell>{project.CategoryName}</TableCell>
                    <TableCell>{project.SubcategoryName}</TableCell>
                    <TableCell>
                      {project.TagText && (
                        <span
                          className="inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold"
                          style={{ borderColor: project.TagColor, color: project.TagColor }}
                        >
                          {project.TagText}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>{project.ClientName}</TableCell>
                    <TableCell>{project.ProjectDate}</TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive hover:text-destructive"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteId(project.Id);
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
            <DialogTitle>Delete Project</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Are you sure you want to delete this project? This action cannot be undone.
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

  async function getProjects() {
    const { ok, res } = await Fetch("GET", "/project/all");
    if (ok && res.Success) {
      setProjects(res.Data ?? []);
    }
  }
};
