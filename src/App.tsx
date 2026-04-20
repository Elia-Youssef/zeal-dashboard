/**
 * App.tsx — top-level route configuration.
 *
 * - BrowserRouter basename="/zeal-dashboard" matches vite.config.ts `base`.
 *   Change both together if deploying under a different path.
 * - AuthProvider wraps everything so useAuth() is available in any route.
 * - Login is the only public route. Everything else is nested under AppShell,
 *   which reads isAuthenticated and redirects to /login if false.
 * - Detail pages (ProjectDetail, BundleDetail, ArticleDetail) have three
 *   routes each: list (/projects), view (/projects/:id), edit (/projects/:id/edit).
 *   The "new" route is /projects/new/edit — the string "new" in the :id slot
 *   flips the page to create-mode.
 */
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./AuthProvider";
import { AppShell } from "./components/layout/AppShell";
import { Login } from "./pages/Login";
import { Home } from "./pages/Home";
import { General } from "./pages/General";
import { Projects } from "./pages/Projects";
import { ProjectDetail } from "./pages/ProjectDetail";
import { Bundles } from "./pages/Bundles";
import { BundleDetail } from "./pages/BundleDetail";
import { Articles } from "./pages/Articles";
import { ArticleDetail } from "./pages/ArticleDetail";
function App() {
  return (
    <BrowserRouter basename="/zeal-dashboard">
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />

          <Route element={<AppShell />}>
            <Route path="/" element={<Home />} />
            <Route path="/general" element={<General />} />
            <Route path="/projects" element={<Projects />} />
            <Route path="/projects/:projectId" element={<ProjectDetail />} />
            <Route
              path="/projects/:projectId/edit"
              element={<ProjectDetail />}
            />

            <Route path="/bundles" element={<Bundles />} />
            <Route path="/bundles/:bundleId" element={<BundleDetail />} />
            <Route
              path="/bundles/:bundleId/edit"
              element={<BundleDetail />}
            />

            <Route path="/articles" element={<Articles />} />
            <Route path="/articles/:articleId" element={<ArticleDetail />} />
            <Route
              path="/articles/:articleId/edit"
              element={<ArticleDetail />}
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
