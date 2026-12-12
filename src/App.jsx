import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { useAuth } from "./hooks/useAuth.js";
import Home from "./pages/Home.jsx";
import AdminLogin from "./pages/AdminLogin.jsx";
import AdminLayout from "./layouts/AdminLayout.jsx";
import Dashboard from "./pages/admin/Dashboard.jsx";
import ModulePage from "./pages/admin/ModulePage.jsx";
import UsersPage from "./pages/admin/UsersPage.jsx";
import TournamentsPage from "./pages/admin/TournamentsPage.jsx";
import TeamsPage from "./pages/admin/TeamsPage.jsx";
import PlayersPage from "./pages/admin/PlayersPage.jsx";
import MatchesPage from "./pages/admin/MatchesPage.jsx";
import ScoringPage from "./pages/admin/ScoringPage.jsx";
import BroadcastPage from "./pages/admin/BroadcastPage.jsx";
import OverlayPage from "./pages/overlay/OverlayPage.jsx";
import LiveListPage from "./pages/public/LiveListPage.jsx";
import LiveMatchPage from "./pages/public/LiveMatchPage.jsx";
import ScorecardPage from "./pages/public/ScorecardPage.jsx";
import PointsPage from "./pages/admin/PointsPage.jsx";
import StatsPage from "./pages/admin/StatsPage.jsx";

/** Modules grouped per the VCL build plan; phases assigned by roadmap. */
export const MODULES = [
  { key: "tournaments", label: "Tournaments", path: "/admin/tournaments", phase: 3, icon: "Trophy", bangla: "টুর্নামেন্ট" },
  { key: "teams", label: "Teams", path: "/admin/teams", phase: 3, icon: "Users", bangla: "দল" },
  { key: "players", label: "Players", path: "/admin/players", phase: 3, icon: "UserRound", bangla: "খেলোয়াড়" },
  { key: "matches", label: "Matches", path: "/admin/matches", phase: 3, icon: "CalendarDays", bangla: "ম্যাচ" },
  { key: "scoring", label: "Live Scoring", path: "/admin/scoring", phase: 4, icon: "Activity", bangla: "লাইভ স্কোরিং" },
  { key: "broadcast", label: "Broadcast Control", path: "/admin/broadcast", phase: 6, icon: "Radio", bangla: "ব্রডকাস্ট" },
  { key: "users", label: "User Management", path: "/admin/users", phase: 2, icon: "ShieldCheck", bangla: "ইউজার" },
  { key: "points", label: "Points Table", path: "/admin/points", phase: 8, icon: "ListOrdered", bangla: "পয়েন্ট টেবিল" },
  { key: "stats", label: "Player Statistics", path: "/admin/stats", phase: 8, icon: "BarChart3", bangla: "পরিসংখ্যান" },
  { key: "history", label: "Match History", path: "/admin/history", phase: 7, icon: "History", bangla: "ম্যাচ হিস্ট্রি" },
  { key: "settings", label: "Settings", path: "/admin/settings", phase: 9, icon: "Settings", bangla: "সেটিংস" },
];

export default function App() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-navy">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-cyan/30 border-t-cyan" />
      </div>
    );
  }

  return (
    <Routes>
      {/* Public */}
      <Route path="/" element={<Home />} />
      <Route path="/live" element={<LiveListPage />} />
      <Route path="/live/:matchId" element={<LiveMatchPage />} />
      <Route path="/scorecard/:matchId" element={<ScorecardPage />} />
      {/* OBS overlay: public read-only, transparent background */}
      <Route path="/overlay/:matchId" element={<OverlayPage />} />
      <Route path="/admin/login" element={<AdminLogin />} />

      {/* Admin (guarded) */}
      <Route
        path="/admin"
        element={user ? <AdminLayout /> : <Navigate to="/admin/login" replace />}
      >
        <Route index element={<Dashboard />} />
        <Route path="users" element={<UsersPage />} />
        <Route path="tournaments" element={<TournamentsPage />} />
        <Route path="teams" element={<TeamsPage />} />
        <Route path="players" element={<PlayersPage />} />
        <Route path="matches" element={<MatchesPage />} />
        <Route path="scoring" element={<ScoringPage />} />
        <Route path="broadcast" element={<BroadcastPage />} />
        <Route path="points" element={<PointsPage />} />
        <Route path="stats" element={<StatsPage />} />
        <Route path=":moduleKey" element={<ModulePage modules={MODULES} />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
