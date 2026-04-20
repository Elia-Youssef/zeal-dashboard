/**
 * Sidebar — static left-side nav used inside AppShell. Adding a new nav item:
 * import a lucide icon, append to NAV_ITEMS. The `end` prop in NavLink makes
 * the root route "/" only highlight on exact match (so /general doesn't also
 * highlight /).
 */
import { NavLink } from "react-router-dom";
import { Home, Settings, FolderOpen, Package, Newspaper } from "lucide-react";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { path: "/", label: "Home", icon: Home },
  { path: "/general", label: "General", icon: Settings },
  { path: "/projects", label: "Projects", icon: FolderOpen },
  { path: "/bundles", label: "Bundles", icon: Package },
  { path: "/articles", label: "Articles", icon: Newspaper },
];

export const Sidebar = () => {
  return (
    <div className="w-64 border-r bg-muted/40 h-full flex flex-col">
      <div className="h-14 flex items-center px-6 border-b font-semibold text-lg">
        Zeal Clinics
      </div>
      <nav className="flex-1 py-4 px-3 space-y-1">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === "/"}
            className={({ isActive }) =>
              cn(
                "flex items-center gap-3 px-3 py-2 rounded-md transition-colors text-sm font-medium",
                isActive
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )
            }
          >
            <item.icon className="w-4 h-4" />
            {item.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
};
