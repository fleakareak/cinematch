import { Link, Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { useAuth } from "./lib/AuthContext";
import { AppLayout } from "./components/Layout";
import { FullScreenLoader } from "./components/States";
import { AuthPage } from "./pages/AuthPage";
import { DashboardPage } from "./pages/DashboardPage";
import { DiscoverPage } from "./pages/DiscoverPage";
import { MovieDetailPage } from "./pages/MovieDetailPage";
import { MyListPage } from "./pages/MyListPage";
import { PreferencesPage } from "./pages/PreferencesPage";

function ProtectedLayout() {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) return <FullScreenLoader />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return (
    <AppLayout>
      <Outlet />
    </AppLayout>
  );
}

function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <p className="font-display text-[100px] font-black leading-none text-white/[0.06]">404</p>
      <h1 className="font-display text-2xl font-bold text-white">Scene not found</h1>
      <p className="mt-2 max-w-sm text-xs leading-relaxed text-zinc-500">
        This page has left the theatre. Head home to keep exploring.
      </p>
      <Link to="/" className="btn-primary mt-5">
        Back to dashboard
      </Link>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<AuthPage />} />
      <Route element={<ProtectedLayout />}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/discover" element={<DiscoverPage />} />
        <Route path="/movie/:id" element={<MovieDetailPage />} />
        <Route path="/my-list" element={<MyListPage />} />
        <Route path="/preferences" element={<PreferencesPage />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
