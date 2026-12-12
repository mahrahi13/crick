import React, { useState } from "react";
import { Outlet, NavLink, Link, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard, Trophy, Users, UserRound, CalendarDays, Activity, Radio,
  ShieldCheck, ListOrdered, BarChart3, History, Settings, LogOut, Menu, X, Home,
} from "lucide-react";
import VclLogo from "../components/brand/VclLogo.jsx";
import { useAuth } from "../hooks/useAuth.js";

const NAV = [
  { to: "/admin", label: "Dashboard", bn: "ড্যাশবোর্ড", icon: LayoutDashboard, end: true },
  { to: "/admin/tournaments", label: "Tournaments", bn: "টুর্নামেন্ট", icon: Trophy },
  { to: "/admin/teams", label: "Teams", bn: "দল", icon: Users },
  { to: "/admin/players", label: "Players", bn: "খেলোয়াড়", icon: UserRound },
  { to: "/admin/matches", label: "Matches", bn: "ম্যাচ", icon: CalendarDays },
  { to: "/admin/scoring", label: "Live Scoring", bn: "লাইভ স্কোরিং", icon: Activity },
  { to: "/admin/broadcast", label: "Broadcast", bn: "ব্রডকাস্ট", icon: Radio },
  { to: "/admin/users", label: "Users", bn: "ইউজার", icon: ShieldCheck },
  { to: "/admin/points", label: "Points Table", bn: "পয়েন্ট টেবিল", icon: ListOrdered },
  { to: "/admin/stats", label: "Statistics", bn: "পরিসংখ্যান", icon: BarChart3 },
  { to: "/admin/history", label: "Match History", bn: "হিস্ট্রি", icon: History },
  { to: "/admin/settings", label: "Settings", bn: "সেটিংস", icon: Settings },
];

export default function AdminLayout() {
  const { user, role, roleDocStatus, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const doLogout = async () => {
    await logout();
    navigate("/admin/login", { replace: true });
  };

  const showRoleBanner =
    roleDocStatus === "missing" || roleDocStatus === "denied" || (role && role !== "ADMIN" && role !== "SCORER");

  const SidebarBody = (
    <div className="flex h-full flex-col">
      <div className="border-b border-white/10 px-5 py-5">
        <Link to="/admin">
          <VclLogo size={38} withText={false} />
        </Link>
        <div className="mt-2 font-display text-lg font-bold leading-none">
          VCL <span className="text-cyan">CONTROL ROOM</span>
        </div>
        <div className="mt-1 text-[10px] font-bold tracking-[0.25em] text-flame">
          YOUR GAME. YOUR BROADCAST.
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={() => setOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                isActive
                  ? "bg-cyan/15 text-cyan shadow-[inset_2px_0_0_0_#00D9FF]"
                  : "text-white/65 hover:bg-white/5 hover:text-white"
              }`
            }
          >
            <item.icon size={18} />
            <span>{item.label}</span>
            <span className="bn ml-auto text-[10px] text-white/30">{item.bn}</span>
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-white/10 p-4">
        <div className="mb-3 truncate text-xs text-white/50">
          Signed in as
          <span className="block font-semibold text-white/85">{user?.email}</span>
        </div>
        <div className="flex gap-2">
          <Link
            to="/"
            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/15 px-3 py-2 text-xs font-bold text-white/70 hover:text-cyan"
          >
            <Home size={14} /> Site
          </Link>
          <button
            onClick={doLogout}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2 text-xs font-bold text-red-300 hover:bg-red-500/20"
          >
            <LogOut size={14} /> Logout
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-navy">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-white/10 bg-navy-2/70 md:block">
        <div className="sticky top-0 h-screen">{SidebarBody}</div>
      </aside>

      {/* Mobile drawer */}
      <AnimatePresence>
        {open && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-40 bg-black/60 md:hidden"
              onClick={() => setOpen(false)}
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: "tween", duration: 0.22 }}
              className="fixed inset-y-0 left-0 z-50 w-64 border-r border-white/10 bg-navy-2 md:hidden"
            >
              {SidebarBody}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-white/10 bg-navy/90 px-4 py-3 backdrop-blur md:hidden">
          <button
            onClick={() => setOpen(true)}
            className="rounded-lg border border-white/15 p-2 text-white/80"
            aria-label="Open menu"
          >
            <Menu size={20} />
          </button>
          <div className="font-display text-xl font-bold">
            VCL <span className="text-cyan">ADMIN</span>
          </div>
        </header>
        <main className="min-w-0 flex-1 p-4 md:p-8">
          {showRoleBanner && (
            <div className="mb-5 rounded-xl border border-flame/40 bg-flame/10 px-4 py-3 text-xs leading-relaxed text-flame/90">
              {roleDocStatus === "missing" &&
                "You are signed in, but no users/{uid} role document exists yet. Run scripts/seedFirstAdmin.js (needs a service account) or deploy firestore.rules and create your role document to unlock ADMIN actions."}
              {roleDocStatus === "denied" &&
                "Role document read denied — deploy firestore.rules (Phase 2) to enable role-based access."}
              {roleDocStatus === "found" && role === "VIEWER" &&
                "You are signed in with VIEWER role — read-only. Admin actions are locked by Firestore security rules."}
            </div>
          )}
          <Outlet />
        </main>
      </div>
    </div>
  );
}
