import React, { useMemo, useState } from 'react';
import { BadgeCheck, CheckCircle2, Circle, Pencil, Undo2 } from 'lucide-react';
import { WORK_DONE, WORK_IN_PROGRESS, formatMoney } from '../../utils/calculations';

const Chip = ({ active, onClick, children }) => (
    <button
        type="button"
        onClick={onClick}
        className={`rounded-full border px-3 py-1.5 text-[11px] font-bold transition-all active:scale-95 ${
            active
                ? 'border-primary-600 bg-primary-600 text-white'
                : 'border-slate-200/80 bg-white/80 text-slate-600 dark:border-white/10 dark:bg-slate-900/60 dark:text-slate-300'
        }`}
    >
        {children}
    </button>
);

const FilterRow = ({ title, children }) => (
    <div className="flex items-center gap-1.5">
        <span className="w-12 shrink-0 text-[10px] font-bold text-slate-400">{title}</span>
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">{children}</div>
    </div>
);

/**
 * Compact administrative view of an invoice's jobs. Service, execution and payment are three separate things,
 * each with its own filter and its own tag on every row:
 *  - service: the invoice section (category)
 *  - execution: finished / in progress
 *  - payment: settled as a line ("اتحاسب كبند") or not. Free invoice payments are not tied to a line.
 * `jobs` come from collectJobs (one invoice).
 */
const InvoiceItemsCompact = ({ jobs, currency, onToggleWork, onSettle, onUnsettle, onEdit }) => {
    const [service, setService] = useState('all');
    const [work, setWork] = useState('all');
    const [pay, setPay] = useState('all');

    const services = useMemo(() => [...new Set(jobs.map((job) => job.service))], [jobs]);
    const matches = (job, skip) =>
        (skip === 'service' || service === 'all' || job.service === service) &&
        (skip === 'work' || work === 'all' || job.work === work) &&
        (skip === 'pay' || pay === 'all' || (pay === 'paid' ? job.paid : !job.paid));
    const total = (list) => list.reduce((sum, job) => sum + job.net, 0);
    // R1: نفس ترتيب صفحة العميل — جاري أولاً، ثم خلصان، واتحاسب في الآخر.
    const jobRank = (job) => (job.paid ? 2 : job.work === WORK_IN_PROGRESS ? 0 : 1);
    const shown = jobs.filter((job) => matches(job)).sort((a, b) => jobRank(a) - jobRank(b));

    return (
        <div className="space-y-2.5">
            <div className="space-y-1.5">
                <FilterRow title="الخدمة">
                    <Chip active={service === 'all'} onClick={() => setService('all')}>الكل ({jobs.length})</Chip>
                    {services.map((name) => (
                        <Chip key={name} active={service === name} onClick={() => setService(name)}>
                            {name} ({jobs.filter((job) => job.service === name).length})
                        </Chip>
                    ))}
                </FilterRow>
                <FilterRow title="التنفيذ">
                    <Chip active={work === 'all'} onClick={() => setWork('all')}>الكل</Chip>
                    <Chip active={work === WORK_IN_PROGRESS} onClick={() => setWork(WORK_IN_PROGRESS)}>جاري ({jobs.filter((job) => job.work === WORK_IN_PROGRESS).length})</Chip>
                    <Chip active={work === WORK_DONE} onClick={() => setWork(WORK_DONE)}>خلصان ({jobs.filter((job) => job.work === WORK_DONE).length})</Chip>
                </FilterRow>
                <FilterRow title="الدفع">
                    <Chip active={pay === 'all'} onClick={() => setPay('all')}>الكل</Chip>
                    <Chip active={pay === 'paid'} onClick={() => setPay('paid')}>اتحاسب كبند ({jobs.filter((job) => job.paid).length})</Chip>
                    <Chip active={pay === 'unpaid'} onClick={() => setPay('unpaid')}>مش محاسب كبند ({jobs.filter((job) => !job.paid).length})</Chip>
                </FilterRow>
            </div>

            {shown.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-400">مفيش بنود مطابقة للفلاتر.</p>
            ) : (
                <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/80 bg-white/80 dark:divide-white/5 dark:border-white/10 dark:bg-slate-900/50">
                    {shown.map((job) => (
                        <div key={job.key} className="flex items-center gap-2 px-3 py-2">
                            <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-bold text-slate-800 dark:text-white">{job.itemName}</p>
                                <p className="tabular truncate text-[10px] text-slate-400">
                                    {job.service} · {job.quantity} × {formatMoney(job.unitPrice)}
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
                    ))}
                </div>
            )}
            <div className="flex items-center justify-between px-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                <span>{shown.length === jobs.length ? 'إجمالي البنود' : 'إجمالي المعروض'}</span>
                <span dir="ltr" className="tabular">{formatMoney(total(shown))} {currency}</span>
            </div>
        </div>
    );
};

export default InvoiceItemsCompact;

