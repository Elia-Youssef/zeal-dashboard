/**
 * General — the content-management hub. Every small entity or singleton
 * that doesn't warrant a dedicated page lives here as a section:
 *   - 5 EditableTextArea singletons: Home Metadata, About Us, Scrolling
 *     Banner, Privacy Policy, Terms of Service.
 *   - 5 CrudTables: Hero Text, Testimonies, Categories, Subcategories, Team.
 *
 * Subcategories' CategoryId column is type "select" with options populated
 * dynamically from the Categories state via useMemo — this is the pattern to
 * copy when adding a new entity with an FK dropdown.
 *
 * Each section has a RevalidateButton with its own tag so the admin can push
 * changes to the live site per-section without revalidating everything.
 */
import { useState, useEffect, useMemo } from "react";
import { EditableTextArea } from "@/components/shared/EditableTextArea";
import { CrudTable, type ColumnDef } from "@/components/shared/CrudTable";
import { RevalidateButton } from "@/components/shared/RevalidateButton";
import Fetch from "@/utils/fetch";

const heroTextColumns: ColumnDef[] = [
  { key: "Text", label: "Text", type: "text" },
  { key: "SortOrder", label: "Order", type: "number" },
];

const testimoniesColumns: ColumnDef[] = [
  { key: "IsVisible", label: "Visible", type: "switch" },
  { key: "Quote", label: "Quote", type: "textarea" },
  { key: "Name", label: "Name", type: "text" },
  { key: "Position", label: "Position", type: "text" },
  { key: "SortOrder", label: "Order", type: "number" },
];

const categoriesColumns: ColumnDef[] = [
  { key: "IsVisible", label: "Visible", type: "switch" },
  { key: "Text", label: "Text", type: "text" },
  { key: "Path", label: "Path", type: "text" },
  { key: "ImageUrl", label: "Image", type: "file", accept: "image/*" },
  { key: "Metadata", label: "Metadata", type: "text" },
  { key: "SortOrder", label: "Order", type: "number" },
];

const doctorsColumns: ColumnDef[] = [
  { key: "IsVisible", label: "Visible", type: "switch" },
  { key: "ImageUrl", label: "Photo", type: "file", accept: "image/*" },
  { key: "Name", label: "Name", type: "text" },
  { key: "Title", label: "Title", type: "text" },
  { key: "Bio", label: "Bio", type: "textarea" },
  { key: "SortOrder", label: "Order", type: "number" },
];

type Row = Record<string, unknown> & { id: string };

function mapRow(item: any): Row {
  return { ...item, id: String(item.Id) };
}

function mapRows(data: any[]): Row[] {
  return (data ?? []).map(mapRow);
}

export const General = () => {
  const [homeMetadata, setHomeMetadata] = useState("");
  const [aboutUs, setAboutUs] = useState("");
  const [scrollingBanner, setScrollingBanner] = useState("");
  const [privacyPolicy, setPrivacyPolicy] = useState("");
  const [termsOfService, setTermsOfService] = useState("");
  const [heroTexts, setHeroTexts] = useState<Row[]>([]);
  const [testimonies, setTestimonies] = useState<Row[]>([]);
  const [categories, setCategories] = useState<Row[]>([]);
  const [subcategories, setSubcategories] = useState<Row[]>([]);
  const [doctors, setDoctors] = useState<Row[]>([]);

  const subcategoriesColumns: ColumnDef[] = useMemo(() => [
    { key: "IsVisible", label: "Visible", type: "switch" },
    { key: "Text", label: "Text", type: "text" },
    { key: "Path", label: "Path", type: "text" },
    {
      key: "CategoryId",
      label: "Category",
      type: "select",
      options: categories.map((c) => ({
        value: String(c.Id),
        label: String(c.Text ?? ""),
      })),
    },
    { key: "SortOrder", label: "Order", type: "number" },
  ], [categories]);

  useEffect(() => {
    getHomeMetadata();
    getAboutUs();
    getScrollingBanner();
    getPrivacyPolicy();
    getTermsOfService();
    getHeroTexts();
    getTestimonies();
    getCategories();
    getSubcategories();
    getDoctors();
  }, []);

  return (
    <div className="space-y-10 animate-in fade-in duration-300">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">General</h1>
        <p className="text-muted-foreground mt-2">
          Manage general site content and settings.
        </p>
      </div>

      <div className="space-y-10">
        <div className="rounded-xl border bg-card p-6 shadow-sm">
          <EditableTextArea
            title="Home Metadata"
            value={homeMetadata}
            onSave={async (text) => {
              await saveHomeMetadata(text);
              setHomeMetadata(text);
            }}
            headerAction={<RevalidateButton tags={["home-metadata"]} />}
          />
        </div>

        <div className="rounded-xl border bg-card p-6 shadow-sm">
          <EditableTextArea
            title="About Us"
            value={aboutUs}
            onSave={async (text) => {
              await saveAboutUs(text);
              setAboutUs(text);
            }}
            headerAction={<RevalidateButton tags={["about"]} />}
          />
        </div>

        <div className="rounded-xl border bg-card p-6 shadow-sm">
          <EditableTextArea
            title="Scrolling Banner"
            value={scrollingBanner}
            onSave={async (text) => {
              await saveScrollingBanner(text);
              setScrollingBanner(text);
            }}
            headerAction={<RevalidateButton tags={["scrolling-banner"]} />}
          />
        </div>

        <div className="rounded-xl border bg-card p-6 shadow-sm">
          <EditableTextArea
            title="Privacy Policy"
            value={privacyPolicy}
            onSave={async (text) => {
              await savePrivacyPolicy(text);
              setPrivacyPolicy(text);
            }}
            headerAction={<RevalidateButton tags={["privacy-policy"]} />}
          />
        </div>

        <div className="rounded-xl border bg-card p-6 shadow-sm">
          <EditableTextArea
            title="Terms of Service"
            value={termsOfService}
            onSave={async (text) => {
              await saveTermsOfService(text);
              setTermsOfService(text);
            }}
            headerAction={<RevalidateButton tags={["terms-of-service"]} />}
          />
        </div>

        <div className="rounded-xl border bg-card p-6 shadow-sm">
          <CrudTable
            title="Hero Text"
            columns={heroTextColumns}
            rows={heroTexts}
            headerAction={<RevalidateButton tags={["title-heroes"]} />}
            onCreate={async (data) => {
              const { ok, res } = await Fetch("POST", "/title-hero/", {
                Text: data.Text,
                SortOrder: Number(data.SortOrder) || 0,
              });
              if (ok && res.Success) {
                setHeroTexts((prev) => [...prev, mapRow(res.Data)]);
                return String(res.Data.Id);
              }
              return "";
            }}
            onUpdate={async (id, data) => {
              const { ok, res } = await Fetch("PUT", `/title-hero/${id}`, {
                Text: data.Text,
                SortOrder: Number(data.SortOrder) || 0,
              });
              if (ok && res.Success) {
                setHeroTexts((prev) =>
                  prev.map((r) => (r.id === id ? mapRow(res.Data) : r)),
                );
              }
            }}
            onDelete={async (id) => {
              const { ok, res } = await Fetch("DELETE", `/title-hero/${id}`);
              if (ok && res.Success) {
                setHeroTexts((prev) => prev.filter((r) => r.id !== id));
              }
            }}
          />
        </div>

        <div className="rounded-xl border bg-card p-6 shadow-sm">
          <CrudTable
            title="Testimonies"
            columns={testimoniesColumns}
            rows={testimonies}
            headerAction={<RevalidateButton tags={["testimonies"]} />}
            onCreate={async (data) => {
              const { ok, res } = await Fetch("POST", "/testimony/", {
                IsVisible: data.IsVisible ?? true,
                Quote: data.Quote,
                Name: data.Name,
                Position: data.Position,
                SortOrder: Number(data.SortOrder) || 0,
              });
              if (ok && res.Success) {
                setTestimonies((prev) => [...prev, mapRow(res.Data)]);
                return String(res.Data.Id);
              }
              return "";
            }}
            onUpdate={async (id, data) => {
              const { ok, res } = await Fetch("PUT", `/testimony/${id}`, {
                IsVisible: data.IsVisible ?? true,
                Quote: data.Quote,
                Name: data.Name,
                Position: data.Position,
                SortOrder: Number(data.SortOrder) || 0,
              });
              if (ok && res.Success) {
                setTestimonies((prev) =>
                  prev.map((r) => (r.id === id ? mapRow(res.Data) : r)),
                );
              }
            }}
            onDelete={async (id) => {
              const { ok, res } = await Fetch("DELETE", `/testimony/${id}`);
              if (ok && res.Success) {
                setTestimonies((prev) => prev.filter((r) => r.id !== id));
              }
            }}
          />
        </div>

        <div className="rounded-xl border bg-card p-6 shadow-sm">
          <CrudTable
            title="Categories"
            columns={categoriesColumns}
            rows={categories}
            headerAction={<RevalidateButton tags={["categories", "sitemap"]} />}
            onCreate={async (data) => {
              const { ok, res } = await Fetch(
                "POST",
                "/category/",
                {
                  Text: data.Text,
                  Path: data.Path,
                  IsVisible: String(data.IsVisible ?? true),
                  SortOrder: String(data.SortOrder ?? 0),
                  Metadata: data.Metadata ?? "",
                  Image: data._file_ImageUrl,
                },
                null,
                "formdata",
              );
              if (ok && res.Success) {
                setCategories((prev) => [...prev, mapRow(res.Data)]);
                return String(res.Data.Id);
              }
              return "";
            }}
            onUpdate={async (id, data) => {
              const body: Record<string, unknown> = {
                Text: data.Text,
                Path: data.Path,
                IsVisible: String(data.IsVisible ?? true),
                SortOrder: String(data.SortOrder ?? 0),
                Metadata: data.Metadata ?? "",
              };
              if (data._file_ImageUrl) body.Image = data._file_ImageUrl;
              const { ok, res } = await Fetch(
                "PUT",
                `/category/${id}`,
                body,
                null,
                "formdata",
              );
              if (ok && res.Success) {
                setCategories((prev) =>
                  prev.map((r) => (r.id === id ? mapRow(res.Data) : r)),
                );
              }
            }}
            onDelete={async (id) => {
              const { ok, res } = await Fetch("DELETE", `/category/${id}`);
              if (ok && res.Success) {
                setCategories((prev) => prev.filter((r) => r.id !== id));
              }
            }}
          />
        </div>

        <div className="rounded-xl border bg-card p-6 shadow-sm">
          <CrudTable
            title="Subcategories"
            columns={subcategoriesColumns}
            rows={subcategories}
            headerAction={<RevalidateButton tags={["subcategories", "sitemap"]} />}
            onCreate={async (data) => {
              const { ok, res } = await Fetch("POST", "/subcategory/", {
                IsVisible: data.IsVisible ?? true,
                Text: data.Text,
                Path: data.Path,
                SortOrder: Number(data.SortOrder) || 0,
                CategoryId: Number(data.CategoryId) || 0,
              });
              if (ok && res.Success) {
                setSubcategories((prev) => [...prev, mapRow(res.Data)]);
                return String(res.Data.Id);
              }
              return "";
            }}
            onUpdate={async (id, data) => {
              const { ok, res } = await Fetch("PUT", `/subcategory/${id}`, {
                IsVisible: data.IsVisible ?? true,
                Text: data.Text,
                Path: data.Path,
                SortOrder: Number(data.SortOrder) || 0,
                CategoryId: Number(data.CategoryId) || 0,
              });
              if (ok && res.Success) {
                setSubcategories((prev) =>
                  prev.map((r) => (r.id === id ? mapRow(res.Data) : r)),
                );
              }
            }}
            onDelete={async (id) => {
              const { ok, res } = await Fetch("DELETE", `/subcategory/${id}`);
              if (ok && res.Success) {
                setSubcategories((prev) => prev.filter((r) => r.id !== id));
              }
            }}
          />
        </div>

        <div className="rounded-xl border bg-card p-6 shadow-sm">
          <CrudTable
            title="Team"
            columns={doctorsColumns}
            rows={doctors}
            headerAction={<RevalidateButton tags={["doctors"]} />}
            onCreate={async (data) => {
              const { ok, res } = await Fetch(
                "POST",
                "/doctor/",
                {
                  Name: data.Name,
                  Title: data.Title,
                  Bio: data.Bio,
                  IsVisible: String(data.IsVisible ?? true),
                  SortOrder: String(data.SortOrder ?? 0),
                  Image: data._file_ImageUrl,
                },
                null,
                "formdata",
              );
              if (ok && res.Success) {
                setDoctors((prev) => [...prev, mapRow(res.Data)]);
                return String(res.Data.Id);
              }
              return "";
            }}
            onUpdate={async (id, data) => {
              const body: Record<string, unknown> = {
                Name: data.Name,
                Title: data.Title,
                Bio: data.Bio,
                IsVisible: String(data.IsVisible ?? true),
                SortOrder: String(data.SortOrder ?? 0),
              };
              if (data._file_ImageUrl) body.Image = data._file_ImageUrl;
              const { ok, res } = await Fetch(
                "PUT",
                `/doctor/${id}`,
                body,
                null,
                "formdata",
              );
              if (ok && res.Success) {
                setDoctors((prev) =>
                  prev.map((r) => (r.id === id ? mapRow(res.Data) : r)),
                );
              }
            }}
            onDelete={async (id) => {
              const { ok, res } = await Fetch("DELETE", `/doctor/${id}`);
              if (ok && res.Success) {
                setDoctors((prev) => prev.filter((r) => r.id !== id));
              }
            }}
          />
        </div>
      </div>
    </div>
  );

  async function getHomeMetadata() {
    const { ok, res } = await Fetch("GET", "/home-metadata/");
    if (ok && res.Success) {
      setHomeMetadata((res.Data?.Text as string) ?? "");
    }
  }

  async function saveHomeMetadata(text: string) {
    await Fetch("PUT", "/home-metadata/", { Text: text });
  }

  async function getAboutUs() {
    const { ok, res } = await Fetch("GET", "/about-us/");
    if (ok && res.Success) {
      setAboutUs((res.Data?.Text as string) ?? "");
    }
  }

  async function saveAboutUs(text: string) {
    await Fetch("PUT", "/about-us/", { Text: text });
  }

  async function getScrollingBanner() {
    const { ok, res } = await Fetch("GET", "/scrolling-banner/");
    if (ok && res.Success) {
      setScrollingBanner((res.Data?.Text as string) ?? "");
    }
  }

  async function saveScrollingBanner(text: string) {
    await Fetch("PUT", "/scrolling-banner/", { Text: text });
  }

  async function getHeroTexts() {
    const { ok, res } = await Fetch("GET", "/title-hero/all");
    if (ok && res.Success) {
      setHeroTexts(mapRows(res.Data));
    }
  }

  async function getTestimonies() {
    const { ok, res } = await Fetch("GET", "/testimony/all");
    if (ok && res.Success) {
      setTestimonies(mapRows(res.Data));
    }
  }

  async function getCategories() {
    const { ok, res } = await Fetch("GET", "/category/all");
    if (ok && res.Success) {
      setCategories(mapRows(res.Data));
    }
  }

  async function getSubcategories() {
    const { ok, res } = await Fetch("GET", "/subcategory/all");
    if (ok && res.Success) {
      setSubcategories(mapRows(res.Data));
    }
  }

  async function getDoctors() {
    const { ok, res } = await Fetch("GET", "/doctor/all");
    if (ok && res.Success) {
      setDoctors(mapRows(res.Data));
    }
  }

  async function getPrivacyPolicy() {
    const { ok, res } = await Fetch("GET", "/privacy-policy/");
    if (ok && res.Success) {
      setPrivacyPolicy((res.Data?.Text as string) ?? "");
    }
  }

  async function savePrivacyPolicy(text: string) {
    await Fetch("PUT", "/privacy-policy/", { Text: text });
  }

  async function getTermsOfService() {
    const { ok, res } = await Fetch("GET", "/terms-of-service/");
    if (ok && res.Success) {
      setTermsOfService((res.Data?.Text as string) ?? "");
    }
  }

  async function saveTermsOfService(text: string) {
    await Fetch("PUT", "/terms-of-service/", { Text: text });
  }
};
