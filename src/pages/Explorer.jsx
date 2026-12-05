import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useData } from '../context/DataContext';
import { collectJobs, NO_SERVICE_LABEL, normalizeService } from '../utils/reports';
import { WORK_DONE } from '../utils/calculations';
import { FolderOpen, Folder, ChevronRight, Link2, PlusCircle, ArrowLeft, Users, Layers, Pencil } from 'lucide-react';
import { SECTION_ICONS, iconForSectionName, iconByKey } from '../utils/sectionIcons';

const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim();

/**
 * File-explorer: client folders first; inside each client its sections (the ones the
 * user created plus names already in use, plus "بدون قسم"); inside a section its work.
 * A "بالأقسام" shortcut flips the same data to section-first folders grouped by client.
 * Items can be LINKED to related items (book + its motion ad): a pointer only, never a
 * move, a copy or a second count.
 */
const Explorer = () => {
    const navigate = useNavigate();
    const { clients, clientItems, invoices, payments, sections, addSection, updateSection, updateClientItem, settings } = useData();
    const [bySection, setBySection] = useState(false);
    const [openClientId, setOpenClientId] = useState(null);
    const [openSection, setOpenSection] = useState(null); // inside a client, or global in bySection mode
    const [newSection, setNewSection] = useState('');
    const [showNew, setShowNew] = useState(false);
    const [linkingId, setLinkingId] = useState(null);
    const [linkTarget, setLinkTarget] = useState('');
    const [iconPickerFor, setIconPickerFor] = useState(null); // section name being re-iconed
    const [newIcon, setNewIcon] = useState('folder');

    const currency = settings.currency || 'EGP';
    const fmt = (v) => `${Number(v || 0).toLocaleString()} ${currency}`;

    const jobs = useMemo(() => collectJobs({ clients, invoices, clientItems, payments }), [clients, invoices, clientItems, payments]);
    const itemById = useMemo(() => new Map(clientItems.map((item) => [item.id, item])), [clientItems]);
    const jobOfItem = useMemo(() => new Map(jobs.filter((j) => j.linkedItemId).map((j) => [j.linkedItemId, j])), [jobs]);

    const sumJobs = (list) => list.reduce((total, job) => total + job.net, 0);

    // ---- client-first ----
    const clientFolders = useMemo(() => {
        const map = new Map();
        jobs.forEach((job) => {
            if (!map.has(job.clientId)) map.set(job.clientId, { clientId: job.clientId, clientName: job.clientName, count: 0, value: 0 });
            const entry = map.get(job.clientId);
            entry.count += 1;
            entry.value += job.net;
        });
        return [...map.values()].sort((a, b) => b.value - a.value || a.clientName.localeCompare(b.clientName, 'ar'));
    }, [jobs]);

    const clientJobs = useMemo(() => (openClientId ? jobs.filter((job) => job.clientId === openClientId) : []), [jobs, openClientId]);

    const clientSections = useMemo(() => {
        const map = new Map();
        const touch = (name) => {
            if (!map.has(name)) map.set(name, { name, count: 0, value: 0 });
            return map.get(name);
        };
        sections.forEach((s) => { const n = normalizeService(s.name); if (n) touch(n); });
        clientJobs.forEach((job) => {
            const entry = touch(job.service || NO_SERVICE_LABEL);
            entry.count += 1;
            entry.value += job.net;
        });
        return [...map.values()].filter((f) => f.count > 0).sort((a, b) => b.value - a.value || a.name.localeCompare(b.name, 'ar'));
    }, [sections, clientJobs]);

    // ---- section-first (shortcut) ----
    const sectionFolders = useMemo(() => {
        const map = new Map();
        const touch = (name) => {
            if (!map.has(name)) map.set(name, { name, count: 0, value: 0 });
            return map.get(name);
        };
        sections.forEach((s) => { const n = normalizeService(s.name); if (n) touch(n); });
        jobs.forEach((job) => {
            const entry = touch(job.service || NO_SERVICE_LABEL);
            entry.count += 1;
            entry.value += job.net;
        });
        return [...map.values()].sort((a, b) => b.value - a.value || a.name.localeCompare(b.name, 'ar'));
    }, [sections, jobs]);

    const visibleJobs = useMemo(() => {
        if (!openSection) return [];
        const inSection = (job) => (job.service || NO_SERVICE_LABEL) === openSection;
        return bySection ? jobs.filter(inSection) : clientJobs.filter(inSection);
    }, [jobs, clientJobs, openSection, bySection]);

    const visibleByClient = useMemo(() => {
        const map = new Map();
        visibleJobs.forEach((job) => {
            if (!map.has(job.clientId)) map.set(job.clientId, { clientId: job.clientId, clientName: job.clientName, jobs: [] });
            map.get(job.clientId).jobs.push(job);
        });
        return [...map.values()].sort((a, b) => a.clientName.localeCompare(b.clientName, 'ar'));
    }, [visibleJobs]);

    const linksOf = (job) => {
        const mirror = itemById.get(job.linkedItemId);
        const ids = Array.isArray(mirror?.links) ? mirror.links : [];
        return ids.map((id) => {
            const other = itemById.get(id);
            return other ? { id, name: other.itemName } : null;
        }).filter(Boolean);
    };

    const addLink = async (job) => {
        const a = job.linkedItemId;
        const b = linkTarget;
        if (!a || !b || a === b) return;
        const itemA = itemById.get(a);
        const itemB = itemById.get(b);
        if (!itemA || !itemB) return;
        const linksA = Array.isArray(itemA.links) ? itemA.links : [];
        const linksB = Array.isArray(itemB.links) ? itemB.links : [];
        if (!linksA.includes(b)) await updateClientItem(a, { links: [...linksA, b] });
        if (!linksB.includes(a)) await updateClientItem(b, { links: [...linksB, a] });
        setLinkingId(null);
        setLinkTarget('');
    };

    const removeLink = async (a, b) => {
        const itemA = itemById.get(a);
        const itemB = itemById.get(b);
        if (!itemA || !itemB) return;
        const linksA = Array.isArray(itemA.links) ? itemA.links : [];
        const linksB = Array.isArray(itemB.links) ? itemB.links : [];
        await updateClientItem(a, { links: linksA.filter((id) => id !== b) });
        await updateClientItem(b, { links: linksB.filter((id) => id !== a) });
    };

    const openClient = clientFolders.find((c) => c.clientId === openClientId);
    const title = openSection || openClient?.clientName || (bySection ? 'كل الأقسام' : 'العملاء');

    const goBack = () => {
        if (openSection) setOpenSection(null);
        else if (openClientId) setOpenClientId(null);
    };

    const renderJob = (job) => {
        const linked = linksOf(job);
        const done = job.work === WORK_DONE;
        return (
            <div key={job.key} className="rounded-xl bg-slate-100/70 dark:bg-white/5 px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-700 dark:text-slate-200 truncate">{job.itemName}</div>
                        <div className="text-[11px] text-slate-400 flex items-center gap-2 flex-wrap">
                            <span>{done ? 'خلصان' : 'جاري'}</span>
                            <span className={job.paid ? 'text-sky-600 font-bold' : ''}>{job.paid ? 'اتحاسب' : 'مش محاسب كبند'}</span>
                            {job.packageLabel !== 'بدون فاتورة' && <span>{job.packageLabel}</span>}
                        </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        <span className="text-sm font-black text-slate-800 dark:text-white tabular">{fmt(job.net)}</span>
                        <button
                            type="button"
                            onClick={() => { setLinkingId(linkingId === job.key ? null : job.key); setLinkTarget(''); }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-primary-500 hover:bg-primary-50 dark:hover:bg-white/10 active:scale-90"
                            aria-label="ربط ببند تاني"
                            title="ربط ببند تاني"
                        >
                            <Link2 size={14} />
                        </button>
                    </div>
                </div>
                {linked.length > 0 && (
                    <div className="mt-1.5 flex items-center gap-1.5 flex-wrap">
                        <span className="text-[11px] text-slate-400">مرتبط بـ:</span>
                        {linked.map((l) => (
                            <button
                                key={l.id}
                                type="button"
                                onClick={() => removeLink(job.linkedItemId, l.id)}
                                aria-label={`إلغاء الربط مع ${l.name}`}
                                title="اضغط لإلغاء الربط"
                                className="text-[11px] font-bold rounded-full bg-primary-500/10 text-primary-600 px-2 py-0.5 hover:bg-red-500/10 hover:text-red-500 active:scale-95"
                            >{l.name}</button>
                        ))}
                    </div>
                )}
                {linkingId === job.key && (
                    <div className="mt-2 flex gap-2">
                        <select value={linkTarget} onChange={(e) => setLinkTarget(e.target.value)} className="flex-1 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs">
                            <option value="">اختار البند المرتبط...</option>
                            {jobs.filter((j) => j.linkedItemId && j.linkedItemId !== job.linkedItemId).map((j) => (
                                <option key={j.key} value={j.linkedItemId}>{j.clientName} — {j.itemName}</option>
                            ))}
                        </select>
                        <button type="button" onClick={() => addLink(job)} disabled={!linkTarget} className="rounded-xl bg-primary-500 text-white text-xs font-bold px-3 disabled:opacity-40">ربط</button>
                    </div>
                )}
            </div>
        );
    };

    const pickIcon = async (key) => {
        const clean = norm(iconPickerFor);
        if (!clean) return;
        const existing = sections.find((s) => norm(s.name).toLowerCase() === clean.toLowerCase());
        if (existing) await updateSection(existing.id, { icon: key });
        else await addSection(clean, key); // a name only used in an invoice joins the registry when it gets an icon
        setIconPickerFor(null);
    };

    const folderCard = (key, name, meta, onClick, iconKey = null, onEditIcon = null) => {
        const IconCmp = iconKey ? iconByKey(iconKey).Icon : Folder;
        return (
            <div key={key} className="relative">
                <button
                    type="button"
                    onClick={onClick}
                    className="w-full rounded-[22px] bg-white/80 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/10 p-4 text-right shadow-sm hover:border-primary-300 active:scale-[0.98] transition-all"
                >
                    <div className="flex items-center justify-between">
                        <IconCmp size={26} className="text-amber-400" />
                        <ChevronRight size={16} className="text-slate-300" />
                    </div>
                    <div className="mt-3 text-sm font-black text-slate-800 dark:text-white truncate">{name}</div>
                    <div className="mt-1 text-[11px] text-slate-400">{meta}</div>
                </button>
                {onEditIcon && (
                    <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); onEditIcon(); }}
                        aria-label={`تغيير أيقونة ${name}`}
                        title="تغيير الأيقونة"
                        className="absolute bottom-2 left-2 rounded-lg bg-slate-100 dark:bg-white/10 p-1.5 text-slate-400 hover:text-primary-500 active:scale-90"
                    >
                        <Pencil size={12} />
                    </button>
                )}
            </div>
        );
    };

    return (
        <div className="space-y-5">
            <div className="flex items-center justify-between flex-wrap gap-3">
                <div>
                    <h2 className="text-lg sm:text-xl font-black text-slate-800 dark:text-white flex items-center gap-2">
                        <FolderOpen size={20} className="text-amber-500" />
                        الأقسام{title ? ` — ${title}` : ''}
                    </h2>
                    <p className="text-xs text-slate-400 mt-1">كل عميل فولدر، وجوّاه أقسامه، وجوّا كل قسم شغله. الربط بيوصّل الشغل المرتبط من غير نقل ولا تكرار.</p>
                </div>
                <div className="flex items-center gap-2">
                    {(openSection || openClientId) && (
                        <button type="button" onClick={goBack} className="flex items-center gap-1.5 text-xs font-bold text-primary-500 hover:text-primary-600 active:scale-95">
                            <ArrowLeft size={14} />
                            رجوع
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => { setBySection((v) => !v); setOpenClientId(null); setOpenSection(null); }}
                        className="flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-bold px-3 py-2 text-slate-600 dark:text-slate-300 active:scale-95"
                    >
                        {bySection ? <><Users size={14} /> بالعملاء</> : <><Layers size={14} /> بالأقسام</>}
                    </button>
                    {!openSection && !openClientId && (
                        <button type="button" onClick={() => setShowNew((v) => !v)} className="flex items-center gap-1.5 rounded-xl bg-primary-500 text-white text-xs font-bold px-3 py-2 active:scale-95">
                            <PlusCircle size={14} />
                            قسم جديد
                        </button>
                    )}
                </div>
            </div>

            {!openSection && !openClientId && showNew && (
                <form
                    className="flex gap-2"
                    onSubmit={async (e) => {
                        e.preventDefault();
                        const clean = norm(newSection);
                        if (!clean) return;
                        await addSection(clean, newIcon);
                        setNewSection('');
                        setNewIcon('folder');
                        setShowNew(false);
                    }}
                >
                    <input
                        autoFocus
                        value={newSection}
                        onChange={(e) => setNewSection(e.target.value)}
                        placeholder="اسم القسم الجديد (مثال: مونتاج)"
                        className="flex-1 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                    />
                    <button type="submit" disabled={!norm(newSection)} className="rounded-xl bg-emerald-500 text-white text-xs font-bold px-4 disabled:opacity-40">إنشاء</button>
                </form>
            )}
            {!openSection && !openClientId && showNew && (
                <div className="flex gap-1.5 overflow-x-auto pb-1">
                    {SECTION_ICONS.map(({ key, label, Icon }) => (
                        <button
                            key={key}
                            type="button"
                            onClick={() => setNewIcon(key)}
                            title={label}
                            aria-label={`أيقونة ${label}`}
                            className={`shrink-0 rounded-xl border p-2 ${newIcon === key ? 'border-primary-500 bg-primary-500/10 text-primary-600' : 'border-slate-200 dark:border-white/10 text-slate-400'}`}
                        >
                            <Icon size={16} />
                        </button>
                    ))}
                </div>
            )}

            {/* level 1: clients (or sections in shortcut mode) */}
            {!openClientId && !openSection && !bySection && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {clientFolders.map((folder) => folderCard(folder.clientId, folder.clientName, `${folder.count} بند · ${fmt(folder.value)}`, () => setOpenClientId(folder.clientId)))}
                </div>
            )}
            {!openSection && bySection && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {sectionFolders.map((folder) => folderCard(folder.name, folder.name, folder.count === 0 ? 'فاضي لسه' : `${folder.count} بند · ${fmt(folder.value)}`, () => setOpenSection(folder.name), iconForSectionName(folder.name, sections).key, () => setIconPickerFor(folder.name)))}
                </div>
            )}

            {/* level 2 (client mode): this client's sections */}
            {openClientId && !openSection && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {clientSections.length === 0 && <p className="text-xs text-slate-400">العميل ده مفيهوش شغل لسه.</p>}
                    {clientSections.map((folder) => folderCard(folder.name, folder.name, `${folder.count} بند · ${fmt(folder.value)}`, () => setOpenSection(folder.name), iconForSectionName(folder.name, sections).key, () => setIconPickerFor(folder.name)))}
                </div>
            )}

            {/* level 3: items */}
            {openSection && (
                <div className="space-y-4">
                    {visibleByClient.length === 0 && <p className="text-xs text-slate-400">القسم ده فاضي لسه. أي بند أو فاتورة تختار لها القسم ده هتظهر هنا.</p>}
                    {visibleByClient.map((group) => (
                        <div key={group.clientId} className="rounded-[22px] bg-white/80 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/10 p-4 shadow-sm">
                            <button type="button" onClick={() => navigate(`/clients/${group.clientId}`)} className="text-sm font-black text-slate-800 dark:text-white mb-3 hover:text-primary-500">
                                {group.clientName}
                            </button>
                            <div className="space-y-2">
                                {group.jobs.map(renderJob)}
                            </div>
                        </div>
                    ))}
                </div>
            )}
            {/* icon picker modal */}
            {iconPickerFor && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setIconPickerFor(null)}>
                    <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 p-4 shadow-xl" onClick={(e) => e.stopPropagation()}>
                        <div className="text-sm font-black text-slate-800 dark:text-white mb-3">أيقونة «{iconPickerFor}»</div>
                        <div className="grid grid-cols-4 gap-2">
                            {SECTION_ICONS.map(({ key, label, Icon }) => {
                                const current = iconForSectionName(iconPickerFor, sections).key === key;
                                return (
                                    <button
                                        key={key}
                                        type="button"
                                        onClick={() => pickIcon(key)}
                                        className={`flex flex-col items-center gap-1 rounded-xl border p-2 active:scale-95 ${current ? 'border-primary-500 bg-primary-500/10 text-primary-600' : 'border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-300'}`}
                                    >
                                        <Icon size={20} />
                                        <span className="text-[10px]">{label}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Explorer;

