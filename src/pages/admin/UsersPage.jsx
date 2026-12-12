import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  ShieldCheck, RefreshCw, AlertTriangle, UserCog, Search,
} from "lucide-react";
import { useAuth, ROLES } from "../../hooks/useAuth.js";
import { useCollection } from "../../hooks/useCollection.js";
import { doc, setDoc } from "firebase/firestore";
import { db } from "../../config/firebase.js";
import { logActivity } from "../../hooks/logActivity.js";

const ROLE_TONES = {
  ADMIN: "bg-cyan/15 text-cyan border-cyan/40",
  SCORER: "bg-flame/15 text-flame border-flame/40",
  VIEWER: "bg-white/10 text-white/70 border-white/20",
};

function RoleBadge({ role }) {
  return (
    <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold tracking-wider ${ROLE_TONES[role] || ROLE_TONES.VIEWER}`}>
      {role || "NO ROLE"}
    </span>
  );
}

export default function UsersPage() {
  const { user, role: myRole, roleDocStatus } = useAuth();
  const { docs: users, status } = useCollection("users", { max: 200 });
  const activity = useCollection("activity_logs", { orderField: "createdAt", max: 10 });
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [msg, setMsg] = useState(null);

  const iAmAdmin = myRole === ROLES.ADMIN;
  const canWriteUsers = iAmAdmin || roleDocStatus !== "found"; // rules not live yet -> attempt and surface error honestly

  const setRole = async (target, newRole) => {
    if (!target?.id) return;
    setBusyId(target.id);
    setMsg(null);
    try {
      // setDoc covers both bootstrap (missing doc) and updates.
      await setDoc(
        doc(db, "users", target.id),
        { email: target.email ?? "", role: newRole, updatedAt: new Date() },
        { merge: true }
      );
      await logActivity("USER_ROLE_CHANGE", { target: target.email || target.id, newRole });
      setMsg({ ok: true, text: `Role for ${target.email || target.id} set to ${newRole}.` });
    } catch (err) {
      setMsg({
        ok: false,
        text:
          err?.code === "permission-denied"
            ? "Permission denied by Firestore — expected until firestore.rules are deployed and you hold the ADMIN role document."
            : `Update failed: ${err?.message || "unknown error"}`,
      });
    } finally {
      setBusyId(null);
    }
  };

  const filtered = users.filter((u) =>
    !search ||
    (u.email || "").toLowerCase().includes(search.toLowerCase()) ||
    (u.role || "").toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold md:text-4xl">
            USER <span className="text-cyan">MANAGEMENT</span>
          </h1>
          <p className="mt-1 text-sm text-white/50">
            ADMIN / SCORER / VIEWER roles — enforced client-side and by Firestore security rules.
          </p>
        </div>
        <RoleBadge role={myRole} />
      </div>

      {status === "error" && (
        <div className="flex items-start gap-3 rounded-xl border border-flame/40 bg-flame/10 px-4 py-3 text-sm text-flame/90">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" />
          <span>
            Cannot read the <code className="text-cyan">users</code> collection. Expected until
            <code className="text-cyan"> firestore.rules</code> are deployed to chatz-9e762.
            You can still bootstrap your first ADMIN with <code className="text-cyan">scripts/seedFirstAdmin.js</code>.
          </span>
        </div>
      )}

      {msg && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            msg.ok
              ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-200"
              : "border-red-400/40 bg-red-500/10 text-red-200"
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* Current user bootstrap card */}
      <section className="broadcast-card rounded-2xl p-5">
        <h3 className="mb-3 flex items-center gap-2 font-display text-xl font-bold">
          <UserCog size={20} className="text-cyan" /> Bootstrap This Account
        </h3>
        <p className="mb-4 text-sm text-white/60">
          You are signed in as <span className="font-semibold text-white/85">{user?.email}</span>
          {roleDocStatus === "found" ? " — role document found." : " — no role document found yet."}
          {" "}Promoting yourself here works only before strict rules are deployed, or if you already hold ADMIN.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            disabled={busyId === "me"}
            onClick={() => setRole({ id: user?.uid, email: user?.email }, ROLES.ADMIN)}
            className="rounded-lg bg-cyan px-4 py-2 text-sm font-bold text-navy transition hover:bg-white disabled:opacity-50"
          >
            Make me ADMIN
          </button>
          {[ROLES.SCORER, ROLES.VIEWER].map((r) => (
            <button
              key={r}
              disabled={busyId === "me"}
              onClick={() => setRole({ id: user?.uid, email: user?.email }, r)}
              className="rounded-lg border border-white/20 px-4 py-2 text-sm font-bold text-white/80 transition hover:border-cyan hover:text-cyan disabled:opacity-50"
            >
              Set {r}
            </button>
          ))}
        </div>
      </section>

      {/* Users list */}
      <section className="broadcast-card rounded-2xl p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h3 className="flex items-center gap-2 font-display text-xl font-bold">
            <ShieldCheck size={20} className="text-cyan" /> All Users
            <span className="text-sm font-normal text-white/40">({users.length})</span>
          </h3>
          <div className="flex items-center gap-2 rounded-lg border border-white/15 bg-navy/70 px-3">
            <Search size={15} className="text-cyan/70" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search email or role"
              className="bg-transparent py-2 text-sm outline-none placeholder:text-white/25"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/15 px-4 py-8 text-center text-sm text-white/45">
            No user documents found {status === "ok" ? "— create roles with the buttons above or scripts/seedFirstAdmin.js" : ""}.
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map((u) => (
              <motion.div
                key={u.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-navy/50 px-4 py-3"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold">{u.email || u.id}</div>
                  <div className="text-[11px] text-white/35">uid: {u.id}</div>
                </div>
                <div className="flex items-center gap-2">
                  <RoleBadge role={u.role} />
                  {canWriteUsers && (
                    <select
                      disabled={busyId === u.id}
                      value={u.role || ""}
                      onChange={(e) => setRole(u, e.target.value)}
                      className="rounded-lg border border-white/15 bg-navy-2 px-2 py-1.5 text-xs font-bold outline-none focus:border-cyan disabled:opacity-50"
                    >
                      <option value="">Change role…</option>
                      {Object.values(ROLES).map((r) => (
                        <option key={r} value={r}>{r}</option>
                      ))}
                    </select>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </section>

      {/* Audit trail */}
      <section className="broadcast-card rounded-2xl p-5">
        <h3 className="mb-4 flex items-center gap-2 font-display text-xl font-bold">
          <RefreshCw size={18} className="text-cyan" /> Audit Trail (activity_logs)
        </h3>
        {activity.status === "error" || activity.docs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/15 px-4 py-6 text-center text-sm text-white/45">
            No activity yet — logins and admin actions are recorded here once
            firestore.rules are deployed (append-only collection).
          </div>
        ) : (
          <ul className="space-y-2 text-sm">
            {activity.docs.map((a) => (
              <li key={a.id} className="rounded-lg bg-navy/50 px-3 py-2">
                <span className="font-semibold text-cyan">{a.actorEmail || a.actor || "system"}</span>{" "}
                <span className="text-white/70">{a.action}</span>
                {a.target && <span className="text-white/45"> → {a.target} ({a.newRole || a.detail || ""})</span>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
