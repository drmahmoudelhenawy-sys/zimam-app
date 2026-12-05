import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, ChevronLeft, ChevronRight, ChevronDown, Edit2, Pencil, Plus, Repeat, Trash2, Wallet, Layers } from 'lucide-react';
import { useData } from '../context/DataContext';
import { formatMoney, todayIso } from '../utils/calculations';
import { buildGlobalReceivables, buildMonthlyReport, currentMonth, shiftMonth } from '../utils/reports';
import { GlassCard } from '../components/ui/GlassCard';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import JobEditSheet from '../components/jobs/JobEditSheet';

const MONTH_NAMES = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const monthLabel = (month) => {
    const [year, mon] = month.split('-').map(Number);
    return `${MONTH_NAMES[mon - 1]} ${year}`;
};

const emptyForm = () => ({ name: '', amount: '', date: todayIso(), recurring: true, endDate: '' });

const Chip = ({ active, onClick, children }) => (
    <button
        type="button"
        onClick={onClick}
        className={`px-3 py-1.5 rounded-full text-[11px] font-bold shrink-0 border transition-all active:scale-95 ${
            active
                ? 'bg-primary-600 text-white border-primary-600'
                : 'bg-white/80 dark:bg-slate-900/60 text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-white/10'
        }`}
    >
        {children}
    </button>
);

const Row = ({ label, value, currency, tone = '', bold = false, sign = '' }) => (
    <div className="flex items-center justify-between gap-3 py-1.5">
        <span className={`text-xs ${bold ? 'font-black text-slate-800 dark:text-white' : 'font-semibold text-slate-500 dark:text-slate-400'}`}>{label}</span>
        <span dir="ltr" className={`tabular text-sm ${bold ? 'font-black' : 'font-bold'} ${tone}`}>
            {sign}{formatMoney(value)} {currency}
        </span>
    </div>
);

const Reports = () => {
    const navigate = useNavigate();
    const { clients, invoices, clientItems, payments, debts, expenses, addExpense, updateExpense, deleteExpense, updateJobReporting, settings } = useData();
    const currency = settings.currency || 'EGP';

    const [month, setMonth] = useState(currentMonth());
    const [workFilter, setWorkFilter] = useState('all'); // all | done | in_progress
    const [payFilter, setPayFilter] = useState('all'); // all | paid | unpaid
    const [open, setOpen] = useState({});
    const [jobEdit, setJobEdit] = useState(null); // { job, service, completedAt }
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState(emptyForm());

    const report = useMemo(
        () => buildMonthlyReport({ month, clients, invoices, clientItems, payments, debts, expenses }),
        [month, clients, invoices, clientItems, payments, debts, expenses]
    );

    const globalFigure = useMemo(
        () => buildGlobalReceivables({ clients, invoices, clientItems, payments, debts }),
        [clients, invoices, clientItems, payments, debts]
    );

    const serviceNames = useMemo(() => {
        const names = new Set();
        invoices.forEach((invoice) => (invoice.groups || []).forEach((group) => group?.name && names.add(String(group.name).trim())));
        return [...names];
    }, [invoices]);

    const openJobEdit = (job) => setJobEdit({ job, service: job.service, completedAt: job.completedAt || '' });
    const saveJobEdit = async (event) => {
        event.preventDefault();
        const { job, service, completedAt } = jobEdit;
        const change = { invoiceId: job.invoiceId, index: job.index, linkedItemId: job.linkedItemId };
        if (job.kind === 'invoice' && service.trim() !== job.service) change.service = service;
        if (completedAt && completedAt !== job.completedAt) change.completedAt = completedAt;
        if (change.service !== undefined || change.completedAt !== undefined) await updateJobReporting(change);
        setJobEdit(null);
    };

    const filtered = workFilter !== 'all' || payFilter !== 'all';
    const services = useMemo(() => {
        return report.services
            .map((service) => {
                const lines = service.lines.filter(
                    (line) =>
                        (workFilter === 'all' || line.work === workFilter) &&
                        (payFilter === 'all' || (payFilter === 'paid' ? line.paid : !line.paid))
                );
                return { ...service, lines, count: lines.length, value: lines.reduce((sum, line) => sum + line.line, 0) };
            })
            .filter((service) => service.lines.length > 0);
    }, [report, workFilter, payFilter]);

    const openModal = (expense = null) => {
        if (expense) {
            setEditing(expense);
            setForm({
                name: expense.name || '',
                amount: expense.amount || '',
                date: expense.date || todayIso(),
                recurring: !!expense.recurring,
                endDate: expense.endDate || '',
            });
        } else {
            setEditing(null);
            setForm({ ...emptyForm(), date: `${month}-${month === currentMonth() ? todayIso().slice(8) : '01'}` });
        }
        setModalOpen(true);
    };

    const saveExpense = async (event) => {
        event.preventDefault();
        const payload = {
            name: form.name.trim(),
            amount: Number(form.amount) || 0,
            date: form.date,
            recurring: !!form.recurring,
            endDate: form.recurring ? form.endDate || '' : '',
        };
        if (!payload.name || payload.amount <= 0 || !payload.date) return;
        if (editing) await updateExpense(editing.id, payload);
        else await addExpense(payload);
        setModalOpen(false);
    };

    const removeExpense = (expense) => {
        if (window.confirm(`حذف اشتراك «${expense.name}»؟ هيتشال من كل الشهور.`)) deleteExpense(expense.id);
    };

    const netTone = (value) => (value >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500');
    const hasAnything = report.jobValue > 0 || report.subscriptions > 0;

    return (
        <div className="space-y-5 pb-24 lg:pb-6">
            {/* Month switcher */}
            <div className="flex items-center justify-between rounded-2xl bg-white/90 dark:bg-slate-900/70 border border-slate-200/80 dark:border-white/10 p-2 shadow-sm">
                <button type="button" onClick={() => setMonth(shiftMonth(month, -1))} className="p-2.5 rounded-xl text-slate-500 active:scale-90" aria-label="الشهر السابق">
                    <ChevronRight size={20} />
                </button>
                <div className="text-center">
                    <p className="text-base font-black text-slate-800 dark:text-white">{monthLabel(month)}</p>
                    {month !== currentMonth() ? (
                        <button type="button" onClick={() => setMonth(currentMonth())} className="text-[11px] font-bold text-primary-600">
                            الرجوع للشهر الحالي
                        </button>
                    ) : (
                        <p className="text-[11px] text-slate-400">الشهر الحالي</p>
                    )}
                </div>
                <button type="button" onClick={() => setMonth(shiftMonth(month, 1))} className="p-2.5 rounded-xl text-slate-500 active:scale-90" aria-label="الشهر التالي">
                    <ChevronLeft size={20} />
                </button>
            </div>

            {!hasAnything ? (
                <p className="text-center text-xs text-slate-400">مفيش شغل ولا اشتراكات متسجلة في الشهر ده.</p>
            ) : null}

            {/* Figure 1: work value minus subscriptions */}
            <GlassCard className="p-4 hover:translate-y-0">
                <h3 className="mb-1 text-sm font-black text-slate-800 dark:text-white">صافي شغل الشهر بعد الاشتراكات</h3>
                <p className="mb-2 text-[11px] text-slate-400">قيمة الشغل بتاريخ إنهاء كل شغلانة، اتدفعت ولا لأ، ومش بتتأثر بصرف الفلوس. الاشتراكات بتتخصم من الشهر بتاعها بس.</p>
                <Row label="قيمة شغل الشهر (اللي اتنفذ في الشهر)" value={report.jobValue} currency={currency} bold />
                <p className="pb-1 text-[10px] text-slate-400">
                    منها بنود اتحاسب عليها كبند: {formatMoney(report.settledValue)} {currency}. الدفعات الحرة على الفواتير مش متوزعة على بنود (تحت).
                </p>
                <Row label={report.scheduledSubscriptions > 0 ? 'الاشتراكات (الشهرية مجدولة، مش دفع مؤكد)' : 'الاشتراكات'} value={report.subscriptions} currency={currency} tone="text-rose-500" sign="−" />
                <div className="border-t border-slate-100 dark:border-white/10 my-1" />
                <Row label="الصافي" value={report.netIncome} currency={currency} bold tone={netTone(report.netIncome)} />
            </GlassCard>

            {/* Figure 2: global, not month-scoped */}
            <GlassCard className="p-4 hover:translate-y-0">
                <h3 className="mb-1 text-sm font-black text-slate-800 dark:text-white">صافي المستحقات بعد المديونيات (كل الشهور)</h3>
                <p className="mb-2 text-[11px] text-slate-400">مش مربوط بالشهر المختار. المديونية بتتخصم مرة واحدة من إجمالي اللي لسه ليك عند العملاء. من غير الاشتراكات.</p>
                <Row label="لسه ليك عند العملاء (فواتير وبنود)" value={globalFigure.fromInvoices + globalFigure.fromLooseItems} currency={currency} tone="text-amber-600 dark:text-amber-400" />
                {globalFigure.manualReceivables > 0 ? (
                    <Row label="مبالغ مديونة ليك (قسم المديونية)" value={globalFigure.manualReceivables} currency={currency} tone="text-amber-600 dark:text-amber-400" />
                ) : null}
                <Row label="مديونيات عليك" value={globalFigure.ownDebts} currency={currency} tone="text-rose-500" sign="−" />
                <div className="border-t border-slate-100 dark:border-white/10 my-1" />
                <Row label="الصافي" value={globalFigure.net} currency={currency} bold tone={netTone(globalFigure.net)} />
                <button type="button" onClick={() => navigate('/debts')} className="mt-1 text-[11px] font-bold text-primary-600">
                    فتح قسم المديونية
                </button>
            </GlassCard>

            {/* Free payments on the invoices touched this month: kept at invoice level */}
            {report.invoiceRows.length > 0 ? (
                <GlassCard className="p-4 hover:translate-y-0">
                    <h3 className="mb-1 text-sm font-black text-slate-800 dark:text-white">دفعات فواتير الشهر (مش موزعة على بنود)</h3>
                    <p className="mb-2 text-[11px] text-slate-400">
                        المقدم والدفعات الحرة بتتسجل على الفاتورة كلها، فمعرضتهاش على شغلانة بعينها ولا في شهر بعينه لحد ما تقرر طريقة التوزيع.
                    </p>
                    <div className="space-y-1.5">
                        {report.invoiceRows.map((row) => (
                            <button key={row.invoiceId} type="button" onClick={() => navigate(`/invoices/${row.invoiceId}`)} className="w-full rounded-lg bg-white/70 p-2 text-right dark:bg-slate-900/50">
                                <p className="truncate text-xs font-bold text-slate-800 dark:text-white">{row.clientName} · {row.packageLabel}</p>
                                <p className="tabular text-[10px] text-slate-500">
                                    شغل الشهر في الفاتورة {formatMoney(row.monthValue)} · إجمالي الفاتورة {formatMoney(row.invoiceTotal)} · دفعات حرة {formatMoney(row.unallocatedPayments)} · متبقي على الفاتورة {formatMoney(row.invoiceRemaining)}
                                </p>
                            </button>
                        ))}
                    </div>
                </GlassCard>
            ) : null}

            {/* Cash received */}
            <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white/70 dark:bg-slate-900/50 px-4 py-3">
                <span className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300">
                    <Wallet size={16} className="text-emerald-500" /> اتقبض فعليًا خلال الشهر (بتاريخ كل دفعة)
                </span>
                <span dir="ltr" className="tabular text-sm font-black text-emerald-600 dark:text-emerald-400">{formatMoney(report.cashReceived)} {currency}</span>
            </div>

            {/* Subscriptions */}
            <GlassCard className="p-4 hover:translate-y-0">
                <div className="mb-2 flex items-center justify-between">
                    <h3 className="text-sm font-black text-slate-800 dark:text-white">الاشتراكات</h3>
                    <Button onClick={() => openModal()} className="py-2 px-3 rounded-xl text-xs">
                        <Plus size={15} /> <span>اشتراك</span>
                    </Button>
                </div>
                {expenses.length === 0 ? (
                    <p className="py-4 text-center text-xs text-slate-400">لسه مسجلتش اشتراكات. الاشتراك الشهري بيتحسب في كل شهر من تاريخ بدايته.</p>
                ) : (
                    <div className="space-y-2">
                        {[...expenses]
                            .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
                            .map((expense) => {
                                const inMonth = report.expenseRows.find((row) => row.expense.id === expense.id);
                                return (
                                    <div key={expense.id} className={`flex items-center gap-2 rounded-xl border p-2.5 ${inMonth ? 'border-rose-200 bg-rose-50/60 dark:border-rose-500/20 dark:bg-rose-500/10' : 'border-slate-200/70 dark:border-white/10 opacity-60'}`}>
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-sm font-bold text-slate-800 dark:text-white">{expense.name}</p>
                                            <p className="flex items-center gap-1 text-[10px] text-slate-400">
                                                {expense.recurring ? <Repeat size={11} /> : null}
                                                {expense.recurring ? 'شهري مجدول من ' : 'مرة واحدة '}
                                                <span dir="ltr" className="tabular">{expense.date}</span>
                                                {expense.recurring && expense.endDate ? <> لحد <span dir="ltr" className="tabular">{expense.endDate}</span></> : null}
                                            </p>
                                        </div>
                                        <span dir="ltr" className="tabular text-sm font-black text-rose-500">{formatMoney(expense.amount)}</span>
                                        <button type="button" onClick={() => openModal(expense)} className="p-1.5 text-slate-400" aria-label="تعديل"><Edit2 size={15} /></button>
                                        <button type="button" onClick={() => removeExpense(expense)} className="p-1.5 text-slate-400 hover:text-rose-500" aria-label="حذف"><Trash2 size={15} /></button>
                                    </div>
                                );
                            })}
                        <p className="text-[10px] text-slate-400">المعلّم بالأحمر هو اللي بيتحسب في {monthLabel(month)}.</p>
                    </div>
                )}
            </GlassCard>

            {/* App-wide services */}
            <GlassCard className="p-4 hover:translate-y-0">
                <h3 className="mb-1 flex items-center gap-2 text-sm font-black text-slate-800 dark:text-white">
                    <Layers size={17} className="text-violet-500" /> الخدمات (كل العملاء)
                </h3>
                <p className="mb-3 text-[11px] text-slate-400">
                    كل بند مسعّر لوحده. الخدمة = اسم القسم في الفاتورة (نفس الاسم بيتجمع من كل العملاء). التنفيذ والدفع حاجتين منفصلتين.
                </p>
                <div className="mb-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                    <Chip active={workFilter === 'all'} onClick={() => setWorkFilter('all')}>كل التنفيذ</Chip>
                    <Chip active={workFilter === 'done'} onClick={() => setWorkFilter('done')}>خلصان</Chip>
                    <Chip active={workFilter === 'in_progress'} onClick={() => setWorkFilter('in_progress')}>جاري</Chip>
                </div>
                <div className="mb-3 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                    <Chip active={payFilter === 'all'} onClick={() => setPayFilter('all')}>كل الدفع</Chip>
                    <Chip active={payFilter === 'paid'} onClick={() => setPayFilter('paid')}>اتحاسب كبند</Chip>
                    <Chip active={payFilter === 'unpaid'} onClick={() => setPayFilter('unpaid')}>مش محاسب كبند</Chip>
                </div>

                {services.length === 0 ? (
                    <p className="py-4 text-center text-xs text-slate-400">مفيش بنود مطابقة في الشهر ده.</p>
                ) : (
                    <div className="space-y-2">
                        {services.map((service) => {
                            const isOpen = !!open[service.name];
                            return (
                                <div key={service.name} className="rounded-xl border border-violet-100 bg-violet-50/50 dark:border-violet-500/20 dark:bg-violet-500/10">
                                    <button
                                        type="button"
                                        onClick={() => setOpen({ ...open, [service.name]: !isOpen })}
                                        className="flex w-full items-center gap-2 p-2.5 text-right"
                                    >
                                        <ChevronDown size={16} className={`shrink-0 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                                        <span className="min-w-0 flex-1 truncate text-sm font-black text-slate-800 dark:text-white">{service.name}</span>
                                        <span className="text-[11px] text-slate-400">({service.count})</span>
                                        <span dir="ltr" className="tabular text-sm font-black text-violet-700 dark:text-violet-300">{formatMoney(service.value)} {currency}</span>
                                    </button>
                                    {isOpen ? (
                                        <div className="space-y-1.5 border-t border-violet-100 p-2 dark:border-violet-500/20">
                                            {service.lines.map((line) => (
                                                <div key={line.key} className="flex w-full items-center gap-2 rounded-lg bg-white/80 p-2 dark:bg-slate-900/60">
                                                    <button
                                                        type="button"
                                                        onClick={() => (line.invoiceId ? navigate(`/invoices/${line.invoiceId}`) : navigate(`/clients/${line.clientId}`))}
                                                        className="min-w-0 flex-1 text-right"
                                                    >
                                                        <p className="truncate text-xs font-bold text-slate-800 dark:text-white">{line.itemName}</p>
                                                        <p className="truncate text-[10px] text-slate-400">{line.clientName} · {line.packageLabel} · أنجز <span dir="ltr" className="tabular">{line.completedAt}</span></p>
                                                        <div className="mt-1 flex gap-1">
                                                            <span className={`rounded-md px-1.5 text-[9px] font-bold ${line.work === 'done' ? 'bg-sky-500/10 text-sky-600' : 'bg-amber-500/10 text-amber-600'}`}>
                                                                {line.work === 'done' ? 'خلصان' : 'جاري'}
                                                            </span>
                                                            <span className={`rounded-md px-1.5 text-[9px] font-bold ${line.paid ? 'bg-emerald-500/10 text-emerald-600' : 'bg-slate-500/10 text-slate-500'}`}>
                                                                {line.paid ? 'اتحاسب عليه كبند' : 'مش محاسب كبند'}
                                                            </span>
                                                        </div>
                                                    </button>
                                                    <span dir="ltr" className="tabular text-xs font-black text-slate-700 dark:text-slate-200">{formatMoney(line.line)}</span>
                                                    <button type="button" onClick={() => openJobEdit(line)} className="p-1.5 text-slate-400" aria-label="تعديل القسم وشهر الإنجاز"><Pencil size={15} /></button>
                                                </div>
                                            ))}
                                        </div>
                                    ) : null}
                                </div>
                            );
                        })}
                        {!filtered && report.adjustments !== 0 ? (
                            <div className="flex items-center justify-between px-2 pt-1 text-[11px] text-slate-500">
                                <span>خصم / ضريبة / رسوم على الفواتير</span>
                                <span dir="ltr" className="tabular font-bold">{report.adjustments > 0 ? '+' : '−'}{formatMoney(Math.abs(report.adjustments))}</span>
                            </div>
                        ) : null}
                        {!filtered ? (
                            <div className="flex items-center justify-between border-t border-slate-100 px-2 pt-2 text-xs font-black text-slate-800 dark:border-white/10 dark:text-white">
                                <span>إجمالي قيمة الشغل</span>
                                <span dir="ltr" className="tabular">{formatMoney(report.jobValue)} {currency}</span>
                            </div>
                        ) : (
                            <p className="px-2 pt-1 text-[10px] text-slate-400">الفلتر شغال، فالمجاميع دي مش إجمالي الشهر.</p>
                        )}
                        <p className="px-2 text-[10px] text-slate-400">
                            "اتحاسب كبند" معناها البند اتسدد لوحده. "مش محاسب كبند" مش معناها غير مدفوع، لأن الدفعات الحرة على الفاتورة مش متوزعة على بنود.
                        </p>
                    </div>
                )}
            </GlassCard>

            {report.missingDate.length > 0 ? (
                <GlassCard className="border-amber-300/60 bg-amber-50/60 p-4 hover:translate-y-0 dark:border-amber-500/30 dark:bg-amber-500/10">
                    <h3 className="mb-1 flex items-center gap-2 text-sm font-black text-amber-700 dark:text-amber-300">
                        <AlertTriangle size={16} /> شغل خلصان من غير تاريخ إنهاء ({report.missingDate.length})
                    </h3>
                    <p className="mb-2 text-[11px] text-amber-700/80 dark:text-amber-300/80">
                        مش داخل في أي شهر لحد ما تحدد له تاريخ ({formatMoney(report.missingDateValue)} {currency}). دوس على القلم وحدد تاريخ إنهائه.
                    </p>
                    <div className="space-y-1.5">
                        {report.missingDate.map((job) => (
                            <div key={job.key} className="flex items-center gap-2 rounded-lg bg-white/80 p-2 dark:bg-slate-900/60">
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-xs font-bold text-slate-800 dark:text-white">{job.itemName}</p>
                                    <p className="truncate text-[10px] text-slate-400">{job.clientName} · {job.packageLabel} · {job.service}</p>
                                </div>
                                <span dir="ltr" className="tabular text-xs font-black">{formatMoney(job.net)}</span>
                                <button type="button" onClick={() => openJobEdit(job)} className="p-1.5 text-slate-400" aria-label="تحديد تاريخ الإنهاء"><Pencil size={15} /></button>
                            </div>
                        ))}
                    </div>
                </GlassCard>
            ) : null}
            {report.inProgress.length > 0 ? (
                <p className="px-1 text-[11px] text-slate-500">
                    فيه {report.inProgress.length} شغلانة جاري تنفيذها ({formatMoney(report.inProgressValue)} {currency}) هتدخل في شهر إنهائها.
                </p>
            ) : null}

            <p className="px-1 text-[10px] leading-relaxed text-slate-400">
                الشغل بيتحسب في شهر تاريخ إنهاء كل شغلانة، اتدفع ولا لأ. الاشتراك الشهري بيتحسب كل شهر من بدايته. 
            </p>

            <JobEditSheet state={jobEdit} setState={setJobEdit} serviceNames={serviceNames} currency={currency} onSave={saveJobEdit} />

            <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'تعديل اشتراك' : 'اشتراك جديد'}>
                <form onSubmit={saveExpense} className="space-y-4 p-1">
                    <Input label="اسم الاشتراك" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="مثال: Claude" required />
                    <Input label={`المبلغ (${currency})`} type="number" step="any" inputMode="decimal" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required />
                    <Input label={form.recurring ? 'بيبدأ من تاريخ' : 'التاريخ'} type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required />
                    <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-300">
                        <input type="checkbox" checked={form.recurring} onChange={(e) => setForm({ ...form, recurring: e.target.checked })} />
                        اشتراك شهري (بيتحسب كل شهر)
                    </label>
                    {form.recurring ? (
                        <Input label="لحد تاريخ (اختياري، سيبه فاضي لو لسه شغال)" type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
                    ) : null}
                    <div className="flex gap-2 pt-1">
                        <Button type="submit" className="flex-1">حفظ</Button>
                        <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>إلغاء</Button>
                    </div>
                </form>
            </Modal>
        </div>
    );
};

export default Reports;
