import React, { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Plus, Pencil, Trash2, X, Search, Upload, AlertTriangle, Loader2 } from "lucide-react";
import { useCollection } from "../../hooks/useCollection.js";
import { useCrud } from "../../hooks/useCrud.js";

/**
 * Generic admin CRUD page.
 *
 * fields: [{ name, label, type: "text"|"number"|"date"|"select"|"textarea"|"image",
 *            options?: [{value,label}] | "<refKey>", required?, placeholder?, bn? }]
 * listRow(doc, refDocs) -> { title, subtitle, image }
 * refs: { refKey: collectionName } — other collections fed into selects
 */
export default function CrudPage({
  collectionName, title, titleAccent, bn, fields, listRow, refs = {},
}) {
  const { docs, status } = useCollection(collectionName, { orderField: "createdAt", max: 200 });
  const refDocs = {};
  for (const [key, coll] of Object.entries(refs)) {
    refDocs[key] = useCollection(coll, { max: 200 }).docs;
  }

  const { create, update, remove, uploadImage, busy } = useCrud(collectionName);
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({});
  const [confirmDel, setConfirmDel] = useState(null);
  const [msg, setMsg] = useState(null);
  const [search, setSearch] = useState("");

  const openCreate = () => { setForm({}); setModal({}); };
  const openEdit = (doc) => {
    const initial = {};
    fields.forEach((f) => { initial[f.name] = doc[f.name] ?? ""; });
    setForm(initial);
    setModal({ doc });
  };

  const setField = (name, value) => setForm((p) => ({ ...p, [name]: value }));

  const pickImage = async (field) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        const url = await uploadImage(file, `${Date.now()}-${file.name.replace(/\s+/g, "-")}`);
        setField(field.name, url);
        setMsg({ ok: true, text: "Image uploaded to Firebase Storage." });
      } catch (err) {
        setMsg({ ok: false, text: `Upload failed: ${err?.message || "check Storage rules"}` });
      }
    };
    input.click();
  };

  const submit = async (e) => {
    e.preventDefault();
    try {
      const payload = {};
      fields.forEach((f) => {
        const v = form[f.name];
        if (f.type === "number") payload[f.name] = v === "" || v == null ? null : Number(v);
        else payload[f.name] = v || null;
      });
      if (modal.doc) {
        await update(modal.doc.id, payload);
        setMsg({ ok: true, text: "Saved changes." });
      } else {
        await create(payload);
        setMsg({ ok: true, text: "Created successfully." });
      }
      setModal(null);
    } catch (err) {
      setMsg({
        ok: false,
        text:
          err?.code === "permission-denied"
            ? "Permission denied — expected until firestore.rules are deployed and you hold the ADMIN role."
            : `Save failed: ${err?.message || "unknown error"}`,
      });
    }
  };

  const doDelete = async () => {
    try {
      await remove(confirmDel.id, confirmDel.title);
      setMsg({ ok: true, text: `Deleted "${confirmDel.title}".` });
    } catch (err) {
      setMsg({
        ok: false,
        text:
          err?.code === "permission-denied"
            ? "Permission denied — expected until firestore.rules are deployed and you hold the ADMIN role."
            : `Delete failed: ${err?.message || "unknown error"}`,
      });
    } finally {
      setConfirmDel(null);
    }
  };

  const filtered = useMemo(() => {
    if (!search) return docs;
    const q = search.toLowerCase();
    return docs.filter((d) => JSON.stringify(d).toLowerCase().includes(q));
  }, [docs, search]);

  const fieldInput = (f) => {
    switch (f.type) {
      case "select": {
        const opts = typeof f.options === "string" ? refDocs[f.options] : f.options;
        return (
          <select
            required={f.required}
            value={form[f.name] ?? ""}
            onChange={(e) => setField(f.name, e.target.value)}
            className="w-full rounded-xl border border-white/15 bg-navy/70 px-3 py-2.5 text-sm outline-none focus:border-cyan"
          >
            <option value="">{f.placeholder || "Select…"}</option>
            {opts?.map((o) => {
              const v = typeof o === "string" ? o : o.value;
              const l = typeof o === "string" ? o : o.label;
              return <option key={v} value={v}>{l}</option>;
            })}
          </select>
        );
      }
      case "textarea":
        return (
          <textarea
            rows={3}
            value={form[f.name] ?? ""}
            onChange={(e) => setField(f.name, e.target.value)}
            placeholder={f.placeholder || ""}
            className="w-full rounded-xl border border-white/15 bg-navy/70 px-3 py-2.5 text-sm outline-none focus:border-cyan"
          />
        );
      case "number":
        return (
          <input
            type="number"
            min={f.min}
            required={f.required}
            value={form[f.name] ?? ""}
            onChange={(e) => setField(f.name, e.target.value)}
            placeholder={f.placeholder || ""}
            className="w-full rounded-xl border border-white/15 bg-navy/70 px-3 py-2.5 text-sm outline-none focus:border-cyan"
          />
        );
      case "image":
        return (
          <div className="flex items-center gap-3">
            {form[f.name] ? (
              <img src={form[f.name]} alt="preview" className="h-12 w-12 rounded-lg border border-cyan/40 object-cover" />
            ) : (
              <div className="flex h-12 w-12 items-center justify-center rounded-lg border border-dashed border-white/20 text-white/30">
                <Upload size={16} />
              </div>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => pickImage(f)}
              className="rounded-lg border border-white/20 px-3 py-1.5 text-xs font-bold text-white/80 hover:border-cyan hover:text-cyan disabled:opacity-50"
            >
              {busy ? "Uploading…" : "Upload image"}
            </button>
          </div>
        );
      default:
        return (
          <input
            type={f.type || "text"}
            required={f.required}
            value={form[f.name] ?? ""}
            onChange={(e) => setField(f.name, e.target.value)}
            placeholder={f.placeholder || ""}
            className="w-full rounded-xl border border-white/15 bg-navy/70 px-3 py-2.5 text-sm outline-none focus:border-cyan"
          />
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold md:text-4xl">
            {title} <span className="text-cyan">{titleAccent}</span>
          </h1>
          <p className="bn mt-1 text-sm text-white/50">{bn}</p>
        </div>
        <button
          onClick={openCreate}
          className="glow-cyan flex items-center gap-2 rounded-xl bg-cyan px-4 py-2.5 font-display text-lg font-bold text-navy transition hover:bg-white"
        >
          <Plus size={18} /> NEW
        </button>
      </div>

      {status === "error" && (
        <div className="flex items-start gap-3 rounded-xl border border-flame/40 bg-flame/10 px-4 py-3 text-sm text-flame/90">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" />
          <span>Cannot read <code className="text-cyan">{collectionName}</code> — expected until firestore.rules are deployed to chatz-9e762. Writes will fail with an honest permission error shown below.</span>
        </div>
      )}

      {msg && (
        <div className={`rounded-xl border px-4 py-3 text-sm ${msg.ok ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-200" : "border-red-400/40 bg-red-500/10 text-red-200"}`}>
          {msg.text}
        </div>
      )}

      {/* Search + list */}
      <section className="broadcast-card rounded-2xl p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-xl font-bold">
            All entries <span className="text-sm font-normal text-white/40">({docs.length})</span>
          </h3>
          <div className="flex items-center gap-2 rounded-lg border border-white/15 bg-navy/70 px-3">
            <Search size={15} className="text-cyan/70" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search…"
              className="bg-transparent py-2 text-sm outline-none placeholder:text-white/25"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/15 px-4 py-10 text-center text-sm text-white/45">
            Nothing here yet — click <span className="font-bold text-cyan">NEW</span> to create your first entry.
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((d) => {
              const row = listRow(d, refDocs);
              return (
                <motion.div
                  key={d.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex items-center gap-3 rounded-xl border border-white/10 bg-navy/50 p-3 transition hover:border-cyan/40"
                >
                  {row.image ? (
                    <img src={row.image} alt="" className="h-12 w-12 shrink-0 rounded-lg border border-white/15 object-cover" />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-cyan/10 font-display text-lg font-bold text-cyan">
                      {row.title?.[0]?.toUpperCase() || "?"}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-bold">{row.title}</div>
                    <div className="truncate text-[11px] text-white/45">{row.subtitle}</div>
                  </div>
                  <div className="flex shrink-0 gap-1.5">
                    <button onClick={() => openEdit(d)} className="rounded-lg border border-white/15 p-1.5 text-white/70 hover:border-cyan hover:text-cyan" aria-label="Edit">
                      <Pencil size={14} />
                    </button>
                    <button
                      onClick={() => setConfirmDel({ id: d.id, title: row.title })}
                      className="rounded-lg border border-white/15 p-1.5 text-white/70 hover:border-red-400 hover:text-red-400"
                      aria-label="Delete"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </section>

      {/* Create/edit modal */}
      <AnimatePresence>
        {modal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/70" onClick={() => setModal(null)} />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="broadcast-card relative max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl p-6"
            >
              <div className="mb-4 flex items-center justify-between">
                <h3 className="font-display text-2xl font-bold">
                  {modal.doc ? "EDIT" : "NEW"} <span className="text-cyan">{title}</span>
                </h3>
                <button onClick={() => setModal(null)} className="rounded-lg p-1 text-white/60 hover:text-white" aria-label="Close">
                  <X size={20} />
                </button>
              </div>
              <form onSubmit={submit} className="space-y-4">
                {fields.map((f) => (
                  <label key={f.name} className="block">
                    <span className="mb-1 block text-xs font-bold tracking-wider text-white/60">
                      {f.label.toUpperCase()}
                      {f.required && <span className="text-flame"> *</span>}
                    </span>
                    {fieldInput(f)}
                    {f.bn && <span className="bn mt-1 block text-[11px] text-white/35">{f.bn}</span>}
                  </label>
                ))}
                <button
                  type="submit"
                  disabled={busy}
                  className="glow-cyan flex w-full items-center justify-center gap-2 rounded-xl bg-cyan py-3 font-display text-lg font-bold text-navy transition hover:bg-white disabled:opacity-50"
                >
                  {busy && <Loader2 size={18} className="animate-spin" />}
                  {modal.doc ? "Save Changes" : "Create"}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete confirmation */}
      <AnimatePresence>
        {confirmDel && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/70" onClick={() => setConfirmDel(null)} />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
              className="broadcast-card relative w-full max-w-sm rounded-2xl p-6 text-center"
            >
              <AlertTriangle size={32} className="mx-auto mb-3 text-red-400" />
              <h3 className="font-display text-2xl font-bold">DELETE?</h3>
              <p className="mt-2 text-sm text-white/60">
                Delete <span className="font-bold text-white">{confirmDel.title}</span>? This cannot be undone.
              </p>
              <div className="mt-5 flex gap-3">
                <button onClick={() => setConfirmDel(null)} className="flex-1 rounded-xl border border-white/20 py-2.5 text-sm font-bold text-white/80 hover:text-white">
                  Cancel
                </button>
                <button onClick={doDelete} disabled={busy}
                  className="flex-1 rounded-xl bg-red-500 py-2.5 text-sm font-bold text-white hover:bg-red-600 disabled:opacity-50">
                  Delete
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
