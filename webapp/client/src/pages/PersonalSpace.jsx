import React, { useState, useEffect } from "react";
import { User, CheckSquare, GitCommit, StickyNote, Clock, FileText, Plus, Trash2, Edit2, Save, X, CalendarDays, Flag, Sparkles, CheckCircle, ArrowUpRight } from "lucide-react";
import {
  getPersonalSpaceItems,
  createPersonalSpaceItem,
  updatePersonalSpaceItem,
  deletePersonalSpaceItem,
} from "../api";
import LoadingSpinner from "../components/LoadingSpinner";
import ErrorBanner from "../components/ErrorBanner";

const TABS = [
  { id: "todo", label: "To Do List", icon: CheckSquare },
  { id: "commit", label: "Commits", icon: GitCommit },
  { id: "note", label: "Imp Notes", icon: StickyNote },
  { id: "pending_task", label: "Pending Tasks", icon: Clock },
  { id: "rough", label: "Rough Page", icon: FileText },
];

const STATUS_OPTIONS = ["active", "done", "in-progress", "pending", "archived"];
const PRIORITIES = ["low", "medium", "high"];
const DEFAULT_SERVICES = ["CDOCPUX", "CDA", "CBO", "SYNCP", "CDOCP", "COMPLY", "SUPPORT"];
const INPUT_CLASS = "w-full rounded-xl border border-white/80 bg-white/70 px-4 py-2.5 text-sm text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-teal-300 focus:ring-2 focus:ring-teal-200";
const CARD_CLASS = "rounded-2xl border border-white/80 bg-white/70 p-5 shadow-sm shadow-slate-200/50 backdrop-blur-xl transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-slate-200/60";
const PRIORITY_STYLE = {
  high: "bg-rose-50 text-rose-700 ring-rose-100",
  medium: "bg-amber-50 text-amber-700 ring-amber-100",
  low: "bg-sky-50 text-sky-700 ring-sky-100",
};

function localDate() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function deadlineLabel(deadline, today) {
  if (!deadline) return "No deadline";
  if (deadline === today) return "Today";
  return new Date(`${deadline}T00:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export default function PersonalSpace() {
  const [activeTab, setActiveTab] = useState("todo");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [newContent, setNewContent] = useState("");
  const [newStatus, setNewStatus] = useState("active");
  const [newPriority, setNewPriority] = useState("medium");
  const [newDeadline, setNewDeadline] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState("");
  const [editContent, setEditContent] = useState("");
  const [editStatus, setEditStatus] = useState("");
  const [editPriority, setEditPriority] = useState("medium");
  const [editDeadline, setEditDeadline] = useState("");
  const [services, setServices] = useState([]);
  const [newService, setNewService] = useState("");
  const [selectedService, setSelectedService] = useState(DEFAULT_SERVICES[0]);
  const [serviceFilter, setServiceFilter] = useState("all");
  const [editService, setEditService] = useState(DEFAULT_SERVICES[0]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    setItems([]);
    Promise.all([getPersonalSpaceItems(activeTab), ...(activeTab === "commit" ? [getPersonalSpaceItems("service")] : [])])
      .then(([res, serviceRes]) => {
        if (cancelled) return;
        setItems(res.data || []);
        if (serviceRes) setServices((serviceRes.data || []).map((item) => item.title));
      })
      .catch((err) => { if (!cancelled) setError(err.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [activeTab]);

  async function loadItems() {
    const res = await getPersonalSpaceItems(activeTab);
    setItems(res.data || []);
  }

  async function handleAdd(e) {
    e.preventDefault();
    if (activeTab === "commit" ? !newTitle.trim() : !newTitle.trim() && !newContent.trim()) return;
    setError("");
    try {
      await createPersonalSpaceItem({
        type: activeTab,
        title: newTitle.trim(),
        content: newContent.trim(),
        status: activeTab === "commit" ? "pending" : newStatus,
        ...(isTask && { priority: newPriority, deadline: newDeadline }),
        ...(activeTab === "commit" && { service: selectedService }),
      });
      setNewTitle("");
      setNewContent("");
      setNewStatus("active");
      setNewPriority("medium");
      setNewDeadline("");
      await loadItems();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleAddService(e) {
    e.preventDefault();
    const name = newService.trim().toUpperCase();
    if (!name) return;
    if (serviceList.some((service) => service.toUpperCase() === name)) {
      setSelectedService(serviceList.find((service) => service.toUpperCase() === name));
      setNewService("");
      return;
    }
    setError("");
    try {
      await createPersonalSpaceItem({ type: "service", title: name });
      setServices((current) => [...current, name]);
      setSelectedService(name);
      setNewService("");
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(id) {
    setError("");
    try {
      await deletePersonalSpaceItem(id);
      await loadItems();
    } catch (err) {
      setError(err.message);
    }
  }

  function startEdit(item) {
    setEditingId(item._id);
    setEditTitle(item.title || "");
    setEditContent(item.content || "");
    setEditStatus(item.status || "active");
    setEditPriority(item.priority || "medium");
    setEditDeadline(item.deadline || "");
    setEditService(item.service || DEFAULT_SERVICES[0]);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditTitle("");
    setEditContent("");
    setEditStatus("");
    setEditPriority("medium");
    setEditDeadline("");
  }

  async function handleUpdate(id) {
    setError("");
    try {
      await updatePersonalSpaceItem(id, {
        title: editTitle.trim(),
        content: editContent.trim(),
        status: editStatus,
        ...(isTask && { priority: editPriority, deadline: editDeadline }),
        ...(activeTab === "commit" && { service: editService }),
      });
      cancelEdit();
      await loadItems();
    } catch (err) {
      setError(err.message);
    }
  }

  async function toggleDone(item) {
    setError("");
    try {
      await updatePersonalSpaceItem(item._id, { status: item.status === "done" ? "active" : "done" });
      await loadItems();
    } catch (err) {
      setError(err.message);
    }
  }

  async function toggleDeployed(item) {
    setError("");
    try {
      await updatePersonalSpaceItem(item._id, {
        status: item.status === "done" ? "pending" : "done",
        deployedAt: item.status === "done" ? null : new Date().toISOString(),
      });
      await loadItems();
    } catch (err) {
      setError(err.message);
    }
  }

  const activeTabLabel = TABS.find((t) => t.id === activeTab)?.label || "Personal Space";
  const isTask = activeTab === "todo" || activeTab === "pending_task";
  const today = localDate();
  const serviceList = [...new Set([...DEFAULT_SERVICES, ...services, ...items.filter((item) => item.service).map((item) => item.service)])];
  const visibleCommits = serviceFilter === "all" ? items : items.filter((item) => (item.service || "Unassigned") === serviceFilter);
  const openItems = items.filter((item) => item.status !== "done" && item.status !== "archived");
  const doneItems = items.filter((item) => item.status === "done");
  const archivedItems = items.filter((item) => item.status === "archived");
  const todayItems = activeTab === "todo" ? openItems.filter((item) => item.deadline === today) : [];
  const importantItems = activeTab === "todo" ? openItems.filter((item) => item.priority === "high" && item.deadline !== today) : [];
  const remainingItems = activeTab === "todo"
    ? openItems.filter((item) => item.deadline !== today && item.priority !== "high")
    : openItems;
  const sections = activeTab === "todo" ? [
    { title: "Today", subtitle: "What needs your attention now", icon: CalendarDays, items: todayItems, tone: "text-teal-700 bg-teal-100", empty: "Nothing due today. Enjoy the breathing room." },
    { title: "Important", subtitle: "High-priority work to keep in focus", icon: Flag, items: importantItems, tone: "text-rose-700 bg-rose-100", empty: "No other high-priority tasks right now." },
    { title: "Pending tasks", subtitle: "Everything else on your list", icon: Clock, items: remainingItems, tone: "text-indigo-700 bg-indigo-100", empty: "You're all caught up here." },
  ] : activeTab === "pending_task" ? [
    { title: "Pending tasks", subtitle: "One step at a time", icon: Clock, items: remainingItems, tone: "text-indigo-700 bg-indigo-100", empty: "No pending tasks yet." },
  ] : activeTab === "commit" ? [
    { title: "Yet to be deployed", subtitle: "Commits waiting for deployment", icon: Clock, items: visibleCommits.filter((item) => item.status !== "done"), tone: "text-amber-700 bg-amber-100", empty: "No commits waiting to be deployed." },
    { title: "Deployed history", subtitle: "Commits already shipped", icon: CheckCircle, items: visibleCommits.filter((item) => item.status === "done"), tone: "text-emerald-700 bg-emerald-100", empty: "No deployed commits yet." },
  ] : [
    { title: activeTabLabel, subtitle: "Your collection", icon: TABS.find((tab) => tab.id === activeTab)?.icon || FileText, items, tone: "text-teal-700 bg-teal-100", empty: `No items in ${activeTabLabel.toLowerCase()} yet.` },
  ];

  function renderCard(item) {
    const isDone = item.status === "done";
    return (
      <div key={item._id} className={CARD_CLASS}>
        {editingId === item._id ? (
          <div className="space-y-3">
            <input aria-label="Edit title" type="text" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} className={INPUT_CLASS} />
            <textarea aria-label="Edit details" value={editContent} onChange={(e) => setEditContent(e.target.value)} rows={3} className={INPUT_CLASS} />
            <div className="grid gap-3 sm:grid-cols-3">
              {activeTab !== "commit" && (
                <label className="space-y-1 text-xs font-medium text-slate-500">Status
                  <select value={editStatus} onChange={(e) => setEditStatus(e.target.value)} className={INPUT_CLASS}>
                    {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </label>
              )}
              {activeTab === "commit" && (
                <label className="space-y-1 text-xs font-medium text-slate-500">Service
                  <select value={editService} onChange={(e) => setEditService(e.target.value)} className={INPUT_CLASS}>
                    {serviceList.map((service) => <option key={service} value={service}>{service}</option>)}
                  </select>
                </label>
              )}
              {isTask && (
                <>
                  <label className="space-y-1 text-xs font-medium text-slate-500">Priority
                    <select value={editPriority} onChange={(e) => setEditPriority(e.target.value)} className={INPUT_CLASS}>
                      {PRIORITIES.map((priority) => <option key={priority} value={priority}>{priority[0].toUpperCase() + priority.slice(1)}</option>)}
                    </select>
                  </label>
                  <label className="space-y-1 text-xs font-medium text-slate-500">Deadline
                    <input type="date" value={editDeadline} onChange={(e) => setEditDeadline(e.target.value)} className={INPUT_CLASS} />
                  </label>
                </>
              )}
            </div>
            <div className="flex gap-2 pt-1">
              <button onClick={() => handleUpdate(item._id)} className="flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800"><Save className="h-4 w-4" /> Save</button>
              <button onClick={cancelEdit} className="flex items-center gap-1.5 rounded-xl bg-white/80 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-white"><X className="h-4 w-4" /> Cancel</button>
            </div>
          </div>
        ) : (
          <div className="flex items-start gap-3">
            {isTask && (
              <button onClick={() => toggleDone(item)} aria-label={isDone ? `Reopen ${item.title || "task"}` : `Complete ${item.title || "task"}`} title={isDone ? "Reopen task" : "Mark complete"} className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 transition ${isDone ? "border-teal-600 bg-teal-600 text-white" : "border-slate-300 bg-white/80 text-transparent hover:border-teal-500 hover:text-teal-500"}`}>
                <CheckCircle className="h-4 w-4" />
              </button>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <h4 className={`break-words font-semibold ${isDone ? "text-slate-400 line-through" : "text-slate-800"}`}>{item.title || "Untitled"}</h4>
                  <p className="mt-1 text-xs text-slate-400">Updated {new Date(item.updatedAt || item.createdAt).toLocaleDateString()}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button onClick={() => startEdit(item)} className="rounded-lg p-2 text-slate-400 transition hover:bg-teal-50 hover:text-teal-700" aria-label={`Edit ${item.title || "item"}`} title="Edit"><Edit2 className="h-4 w-4" /></button>
                  <button onClick={() => handleDelete(item._id)} className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600" aria-label={`Delete ${item.title || "item"}`} title="Delete"><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
              {item.content && <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-600">{item.content}</p>}
              {activeTab === "commit" && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-100">{item.service || "Unassigned"}</span>
                  <button onClick={() => toggleDeployed(item)} className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${isDone ? "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50" : "bg-teal-700 text-white hover:bg-teal-800"}`}>{isDone ? "Move back to queue" : "Mark deployed"}</button>
                </div>
              )}
              {activeTab === "commit" && isDone && <p className="mt-2 text-xs text-slate-500">Deployed {new Date(item.deployedAt || item.updatedAt || item.createdAt).toLocaleString()}</p>}
              <div className="mt-4 flex flex-wrap items-center gap-2">
                {isTask && (
                  <>
                    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium capitalize ring-1 ${PRIORITY_STYLE[item.priority] || PRIORITY_STYLE.medium}`}><Flag className="h-3 w-3" /> {item.priority || "medium"} priority</span>
                    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${item.deadline && item.deadline < today && !isDone ? "bg-rose-50 text-rose-700 ring-rose-100" : "bg-slate-50 text-slate-600 ring-slate-100"}`}><CalendarDays className="h-3 w-3" /> {item.deadline && item.deadline < today && !isDone ? "Overdue · " : ""}{deadlineLabel(item.deadline, today)}</span>
                  </>
                )}
                {activeTab !== "commit" && item.status && <span className="rounded-full bg-white/80 px-2.5 py-1 text-xs font-medium capitalize text-slate-500 ring-1 ring-slate-100">{item.status}</span>}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-full bg-gradient-to-br from-teal-50 via-slate-50 to-indigo-50 px-4 py-8 sm:px-8 lg:px-12">
      <div className="mx-auto max-w-6xl space-y-7">
        <header className="relative overflow-hidden rounded-3xl border border-white/70 bg-gradient-to-br from-teal-900 via-teal-800 to-slate-900 p-7 text-white shadow-xl shadow-teal-900/10 sm:p-9">
          <div className="pointer-events-none absolute -right-12 -top-24 h-72 w-72 rounded-full bg-teal-300/10 blur-3xl" />
          <div className="pointer-events-none absolute bottom-0 right-1/4 h-40 w-40 rounded-full bg-indigo-300/10 blur-3xl" />
          <div className="relative">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium text-teal-100 backdrop-blur"><Sparkles className="h-3.5 w-3.5" /> YOUR WORKSPACE</span>
            <h2 className="mt-5 flex items-center gap-3 text-3xl font-bold tracking-tight sm:text-4xl"><User className="h-8 w-8 text-teal-300" /> Personal Space</h2>
            <p className="mt-2 text-sm text-teal-100/80 sm:text-base">A clear space for everything on your mind and on your list.</p>
            {isTask && (
              <div className="mt-7 flex flex-wrap gap-3">
                <div className="rounded-2xl border border-white/15 bg-white/10 px-5 py-3 backdrop-blur"><span className="block text-2xl font-semibold">{openItems.length}</span><span className="text-xs text-teal-100/80">Open tasks</span></div>
                <div className="rounded-2xl border border-white/15 bg-white/10 px-5 py-3 backdrop-blur"><span className="block text-2xl font-semibold">{openItems.filter((item) => item.deadline === today).length}</span><span className="text-xs text-teal-100/80">Due today</span></div>
                <div className="rounded-2xl border border-white/15 bg-white/10 px-5 py-3 backdrop-blur"><span className="block text-2xl font-semibold">{doneItems.length}</span><span className="text-xs text-teal-100/80">Completed</span></div>
              </div>
            )}
          </div>
        </header>

        <nav aria-label="Personal space sections" className="flex gap-2 overflow-x-auto rounded-2xl border border-white/80 bg-white/60 p-2 shadow-sm backdrop-blur-xl">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            return <button key={tab.id} onClick={() => { cancelEdit(); setActiveTab(tab.id); }} className={`flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition ${activeTab === tab.id ? "bg-teal-700 text-white shadow-md shadow-teal-700/20" : "text-slate-500 hover:bg-white/80 hover:text-slate-800"}`}><Icon className="h-4 w-4" />{tab.label}</button>;
          })}
        </nav>

        <ErrorBanner message={error} />

        <section className="rounded-3xl border border-white/80 bg-white/60 p-5 shadow-lg shadow-slate-200/40 backdrop-blur-xl sm:p-7">
          <div className="mb-5 flex items-center gap-3">
            <div className="rounded-xl bg-teal-100 p-2.5 text-teal-700"><Plus className="h-5 w-5" /></div>
            <div><h3 className="font-semibold text-slate-800">{activeTab === "commit" ? "Add a commit" : `Add to ${activeTabLabel}`}</h3><p className="text-xs text-slate-500">{activeTab === "commit" ? "Track what is ready to deploy for each service." : "Capture it now, make progress later."}</p></div>
          </div>
          <form onSubmit={handleAdd} className="space-y-3">
            <input aria-label={activeTab === "commit" ? "Commit title" : "Title"} type="text" required={activeTab === "commit"} value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder={activeTab === "commit" ? "Commit title or reference..." : isTask ? "What needs to get done?" : "Title..."} className={INPUT_CLASS} />
            <textarea aria-label={activeTab === "commit" ? "Optional description" : "Details"} value={newContent} onChange={(e) => setNewContent(e.target.value)} placeholder={activeTab === "commit" ? "Description (optional)..." : "Add a little more detail..."} rows={2} className={INPUT_CLASS} />
            <div className="flex flex-wrap items-end gap-3">
              {activeTab === "commit" && (
                <label className="min-w-40 flex-1 space-y-1 text-xs font-medium text-slate-500 sm:flex-none">Service
                  <select value={selectedService} onChange={(e) => setSelectedService(e.target.value)} className={INPUT_CLASS}>{serviceList.map((service) => <option key={service} value={service}>{service}</option>)}</select>
                </label>
              )}
              {activeTab !== "commit" && (
                <label className="min-w-32 flex-1 space-y-1 text-xs font-medium text-slate-500 sm:flex-none">Status
                  <select value={newStatus} onChange={(e) => setNewStatus(e.target.value)} className={INPUT_CLASS}>{STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}</select>
                </label>
              )}
              {isTask && (
                <>
                  <label className="min-w-32 flex-1 space-y-1 text-xs font-medium text-slate-500 sm:flex-none">Priority
                    <select value={newPriority} onChange={(e) => setNewPriority(e.target.value)} className={INPUT_CLASS}>{PRIORITIES.map((priority) => <option key={priority} value={priority}>{priority[0].toUpperCase() + priority.slice(1)}</option>)}</select>
                  </label>
                  <label className="min-w-40 flex-1 space-y-1 text-xs font-medium text-slate-500 sm:flex-none">Deadline
                    <input type="date" value={newDeadline} onChange={(e) => setNewDeadline(e.target.value)} className={INPUT_CLASS} />
                  </label>
                </>
              )}
              <button type="submit" className="flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-teal-700/20 transition hover:bg-teal-800"><Plus className="h-4 w-4" /> {activeTab === "commit" ? "Add commit" : "Add item"}</button>
            </div>
          </form>
          {activeTab === "commit" && (
            <form onSubmit={handleAddService} className="mt-5 flex flex-wrap items-end gap-3 border-t border-slate-200/70 pt-5">
              <label className="min-w-48 flex-1 space-y-1 text-xs font-medium text-slate-500">Need another service?
                <input value={newService} onChange={(e) => setNewService(e.target.value)} maxLength={100} placeholder="New service name..." className={INPUT_CLASS} />
              </label>
              <button type="submit" className="flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-medium text-teal-700 ring-1 ring-teal-200 hover:bg-teal-50"><Plus className="h-4 w-4" /> Add service</button>
            </form>
          )}
        </section>

        {activeTab === "commit" && !loading && (
          <div className="rounded-2xl border border-white/80 bg-white/60 p-4 backdrop-blur-xl">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Filter by service</p>
            <div className="flex flex-wrap gap-2">
              {["all", ...serviceList, ...(items.some((item) => !item.service) ? ["Unassigned"] : [])].map((service) => (
                <button key={service} onClick={() => setServiceFilter(service)} className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${serviceFilter === service ? "bg-teal-700 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-teal-50"}`}>{service === "all" ? "All services" : service}</button>
              ))}
            </div>
          </div>
        )}

        {loading ? <LoadingSpinner text="Loading..." /> : (
          <div className="space-y-9 pb-10">
            {sections.map(({ title, subtitle, icon: Icon, items: group, tone, empty }) => (
              <section key={title}>
                <div className="mb-4 flex items-center gap-3">
                  <div className={`rounded-xl p-2.5 ${tone}`}><Icon className="h-5 w-5" /></div>
                  <div className="flex-1"><h3 className="text-lg font-semibold text-slate-800">{title} <span className="ml-1 text-sm font-medium text-slate-400">{group.length}</span></h3><p className="text-xs text-slate-500">{subtitle}</p></div>
                  {group.length > 0 && <ArrowUpRight className="h-4 w-4 text-slate-300" />}
                </div>
                {group.length ? <div className="grid gap-4 md:grid-cols-2">{group.map(renderCard)}</div> : <div className="rounded-2xl border border-dashed border-slate-200 bg-white/40 px-5 py-6 text-sm text-slate-500">{empty}</div>}
              </section>
            ))}
            {isTask && archivedItems.length > 0 && (
              <section>
                <div className="mb-4 flex items-center gap-3"><div className="rounded-xl bg-slate-100 p-2.5 text-slate-600"><FileText className="h-5 w-5" /></div><div><h3 className="text-lg font-semibold text-slate-800">Archived <span className="ml-1 text-sm font-medium text-slate-400">{archivedItems.length}</span></h3><p className="text-xs text-slate-500">Saved for later</p></div></div>
                <div className="grid gap-4 md:grid-cols-2">{archivedItems.map(renderCard)}</div>
              </section>
            )}
            {isTask && doneItems.length > 0 && (
              <section>
                <div className="mb-4 flex items-center gap-3"><div className="rounded-xl bg-emerald-100 p-2.5 text-emerald-700"><CheckCircle className="h-5 w-5" /></div><div><h3 className="text-lg font-semibold text-slate-800">Completed <span className="ml-1 text-sm font-medium text-slate-400">{doneItems.length}</span></h3><p className="text-xs text-slate-500">The progress you've already made</p></div></div>
                <div className="grid gap-4 md:grid-cols-2">{doneItems.map(renderCard)}</div>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
