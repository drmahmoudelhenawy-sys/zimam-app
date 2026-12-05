import React, { useMemo, useState } from 'react';
import { BadgeCheck, CheckCircle2, ChevronLeft, ChevronRight, Circle, Layers, CalendarDays, Pencil, Undo2 } from 'lucide-react';
import { WORK_DONE, WORK_IN_PROGRESS, formatMoney } from '../../utils/calculations';
import { monthLabelAr, monthOf } from '../../utils/reports';

/**
 * Invoice jobs split the way the monthly report reads: months, and inside each month one
 * block per service (كتب / موشن / أي قسم تاني) with its count and subtotal. Two ways to look:
 *  - all: every month stacked under the other, newest first
 *  - month: one month at a time, arrows flip between months
 * Every row keeps its actions: execution status (جاري/خلصان), settle as a line, and edit.
 * `jobs` come from collectJobs (one invoice).
 */
const InvoiceItemsByMonth = ({ jobs, currency, onToggleWork, onSettle, onUnsettle, onEdit }) => {
    const [mode, setMode] = useState('all'); // 'all' | 'month'
    const [monthIndex, setMonthIndex] = useState(0);

    // Same month basis as the client page and the monthly report: a finished job belongs to the
    // month it was completed; an in-progress job to its planned month, else its creation month.
    const monthKeyOf = (job) => {
        if (job.work === WORK_DONE) return monthOf(job.completedAt) || 'nodate';
        if (job.plannedMonth) return job.plannedMonth;
        return monthOf(job.createdAt) || 'nodate';
    };

    const months = useMemo(() => {
        const map = new Map();
        jobs.forEach((job) => {
            const key = monthKeyOf(job);
            if (!map.has(key)) map.set(key, []);
            map.get(key).push(job);
        });
        return [...map.entries()]
            .map(([key, items]) => ({ key, items }))
            .sort((a, b) => (a.key === 'nodate' ? 1 : b.key === 'nodate' ? -1 : b.key.localeCompare(a.key)));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [jobs]);

    const activeIndex = Math.min(monthIndex, Math.max(months.length - 1, 0));
    const visibleMonths = mode === 'month' && months.length ? [months[activeIndex]] : months;

    const total = (list) => list.reduce((sum, job) => sum + job.net, 0);
    // جاري first, then خلصان ولسه متحاسبش, اتحاسب last — نفس ترتيب صفحة العميل.
    const jobRank = (job) => (job.paid ? 2 : job.work === WORK_IN_PROGRESS ? 0 : 1);

    const sectionsOf = (items) => {
        const map = new Map();
        items.forEach((job) => {
            if (!map.has(job.service)) map.set(job.service, []);
            map.get(job.service).push(job);
        });
        return [...map.entries()]
            .map(([service, list]) => ({
                service,
                list: [...list].sort((a, b) => jobRank(a) - jobRank(b)),
            }))
            .sort((a, b) => b.list.length - a.list.length || a.service.localeCompare(b.service, 'ar'));
    };

    const monthLabel = (key) => (key === 'nodate' ? 'بدون تاريخ' : monthLabelAr(key));

    const renderJob = (job) => (
        <div key={job.key} className="flex items-center gap-2 px-3 py-2">
            <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-slate-800 dark:text-white">{job.itemName}</p>
                <p className="tabular truncate text-[10px] text-slate-400">
                    {job.quantity} × {formatMoney(job.unitPrice)}
                    {job.completedAt ? <> · أنجز <span dir="ltr">{job.completedAt}</span></> : job.work === WORK_DONE ? ' · من غير تاريخ إنهاء' : ''}
                </p>
                <div className="mt-1 flex flex-wrap gap-1">
                    <button
                        type="button"
                        onClick={() => onToggleWork(job, job.work === WORK_DONE ? WORK_IN_PROGRESS : WORK_DONE)}
                        className={`flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold ${job.work === WORK_DONE ? 'bg-sky-500/10 text-sky-600' : 'bg-amber-500/10 text-amber-600'}`}
                        aria-label="تغيير حالة التنفيذ"
                    >
                        {job.work === WORK_DONE ? <CheckCircle2 size={11} /> : <Circle size={11} />}
                        {job.work === WORK_DONE ? 'خلصان' : 'جاري'}
                    </button>
                    {job.paid ? (
                        <button type="button" onClick={() => onUnsettle(job)} className="flex items-center gap-1 rounded-md bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-bold text-emerald-600" aria-label="تراجع عن المحاسبة على البند">
                            <Undo2 size={11} /> اتحاسب كبند
                        </button>
                    ) : (
                        <button type="button" onClick={() => onSettle(job)} className="flex items-center gap-1 rounded-md bg-slate-500/10 px-1.5 py-0.5 text-[10px] font-bold text-slate-500" aria-label="محاسبة على البند">
                            <BadgeCheck size={11} /> محاسبة
                        </button>
                    )}
                </div>
            </div>
            <span dir="ltr" className="tabular text-xs font-black text-slate-700 dark:text-slate-200">{formatMoney(job.net)}</span>
            <button type="button" onClick={() => onEdit(job)} className="p-1.5 text-slate-400" aria-label="تعديل القسم وشهر الإنجاز"><Pencil size={15} /></button>
        </div>
    );

    const renderMonth = (month) => (
        <div key={month.key} className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white/80 dark:border-white/10 dark:bg-slate-900/50">
            <div className="flex items-center justify-between gap-2 bg-primary-50/70 px-3 py-2 text-xs font-black text-primary-700 dark:bg-primary-500/10 dark:text-primary-300">
                <span>{monthLabel(month.key)}</span>
                <span className="tabular">{month.items.length} بند · {formatMoney(total(month.items))} {currency}</span>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-white/5">
                {sectionsOf(month.items).map((section) => (
                    <div key={section.service}>
                        <div className="flex items-center justify-between gap-2 bg-slate-50 px-3 py-1.5 text-[11px] font-bold text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
                            <span className="truncate">{section.service}</span>
                            <span className="tabular shrink-0">{section.list.length} بند · {formatMoney(total(section.list))} {currency}</span>
                        </div>
                        <div className="divide-y divide-slate-100 dark:divide-white/5">
                            {section.list.map(renderJob)}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );

    const currentMonthJobs = mode === 'month' && months.length ? months[activeIndex].items : jobs;

    return (
        <div className="space-y-2.5">
            <div className="flex items-center gap-2">
                <div className="flex flex-1 items-center gap-1 rounded-2xl border border-slate-200/80 bg-white/70 p-1 dark:border-white/10 dark:bg-slate-900/50">
                    <button
                        type="button"
                        onClick={() => setMode('all')}
                        className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2 py-1.5 text-xs font-bold transition-all active:scale-95 ${
                            mode === 'all' ? 'bg-primary-600 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5'
                        }`}
                    >
                        <Layers size={14} /> كل الشهور
                    </button>
                    <button
                        type="button"
                        onClick={() => setMode('month')}
                        className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2 py-1.5 text-xs font-bold transition-all active:scale-95 ${
                            mode === 'month' ? 'bg-primary-600 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5'
                        }`}
                    >
                        <CalendarDays size={14} /> شهر بشهر
                    </button>
                </div>
            </div>

            {mode === 'month' && months.length > 0 && (
                <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white/80 px-2 py-1 dark:border-white/10 dark:bg-slate-900/60">
                    <button
                        type="button"
                        onClick={() => setMonthIndex((index) => Math.min(index + 1, months.length - 1))}
                        disabled={activeIndex === months.length - 1}
                        className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 active:scale-90 disabled:opacity-30 dark:hover:bg-white/5"
                        aria-label="الشهر الأقدم"
                    >
                        <ChevronRight size={16} />
                    </button>
                    <span className="text-sm font-black text-slate-800 dark:text-white">{monthLabel(months[activeIndex].key)}</span>
                    <button
                        type="button"
                        onClick={() => setMonthIndex((index) => Math.max(index - 1, 0))}
                        disabled={activeIndex === 0}
                        className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 active:scale-90 disabled:opacity-30 dark:hover:bg-white/5"
                        aria-label="الشهر الأحدث"
                    >
                        <ChevronLeft size={16} />
                    </button>
                </div>
            )}

            {visibleMonths.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-400">مفيش بنود هنا.</p>
            ) : (
                <div className="space-y-3">{visibleMonths.map(renderMonth)}</div>
            )}

            <div className="flex items-center justify-between px-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                <span>{mode === 'month' ? 'إجمالي الشهر' : 'إجمالي البنود'}</span>
                <span dir="ltr" className="tabular">{formatMoney(total(currentMonthJobs))} {currency}</span>
            </div>
        </div>
    );
};

export default InvoiceItemsByMonth;
