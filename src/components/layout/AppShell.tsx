/**
 * AppShell — the protected-route wrapper. All non-login routes in App.tsx are
 * nested under this component. If isAuthenticated is false, it immediately
 * redirects to /login. If true, it renders the sidebar + top bar + <Outlet />
 * (the route's page content).
 *
 * The "Sign Out" button in the top bar calls useAuth().logout() which clears
 * the token and flips state, which in turn re-triggers the redirect above.
 */
import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "@/AuthProvider";
import { Sidebar } from "./Sidebar";
import { Button } from "@/components/ui/button";

export const AppShell = () => {
  const { isAuthenticated, logout } = useAuth();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar />
      <div className="flex flex-col flex-1 w-full relative">
        <header className="h-14 flex items-center justify-between px-6 border-b bg-background">
          <div className="text-sm font-medium text-muted-foreground">
            Site Management
          </div>
          <Button variant="ghost" size="sm" onClick={logout}>
            Sign Out
          </Button>
        </header>
        <main className="flex-1 p-6 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
