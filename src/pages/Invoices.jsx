import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, Eye, Trash2, Receipt, Wallet, AlertTriangle, CheckCircle2, Edit2, LayoutGrid, List, Users, ChevronDown, ChevronUp, Hammer } from 'lucide-react';
import { useData } from '../context/DataContext';
import { WORK_IN_PROGRESS, calculateInvoiceFinancials, calculateInvoiceSections, formatMoney } from '../utils/calculations';
import { GlassCard } from '../components/ui/GlassCard';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { invoiceStatusLabels, invoiceStatusStyles } from '../components/invoices/invoiceLabels';

const statusFilters = [
    { value: 'all', label: 'الكل', active: 'bg-primary-600 border-primary-600 shadow-primary-500/30' },
    { value: 'unpaid', label: 'غير مكتملة', active: 'bg-rose-600 border-rose-600 shadow-rose-500/30' },
    { value: 'overdue', label: 'متأخرة', active: 'bg-amber-600 border-amber-600 shadow-amber-500/30' },
    { value: 'in_progress', label: 'فيها أعمال جارية', active: 'bg-indigo-600 border-indigo-600 shadow-indigo-500/30' },
    { value: 'paid', label: 'مدفوعة كاملة', active: 'bg-emerald-600 border-emerald-600 shadow-emerald-500/30' },
];

const matchesStatusFilter = (invoice, filter) => {
    const { status } = invoice.financials;
    if (filter === 'unpaid') return status !== 'paid';
    if (filter === 'paid') return status === 'paid';
    if (filter === 'overdue') return status === 'overdue';
    if (filter === 'in_progress') return invoice.inProgressCount > 0;
    return true;
};

const StatusChip = ({ status }) => (
    <span className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold ${invoiceStatusStyles[status] || invoiceStatusStyles.unpaid}`}>
        {invoiceStatusLabels[status] || invoiceStatusLabels.unpaid}
    </span>
);

const InProgressChip = ({ count }) => (
    <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
        <Hammer size={11} /> {count} جاري
    </span>
);

const AmountRow = ({ label, value, currency, tone = 'text-slate-800 dark:text-white' }) => (
    <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs text-slate-500 dark:text-slate-400">{label}</span>
        <span className={`tabular whitespace-nowrap text-sm font-extrabold ${tone}`}>
            {formatMoney(value)} <span className="text-[11px] font-semibold opacity-70">{currency}</span>
        </span>
    </div>
);

const getPaidRatio = (fin) => (fin.finalTotal > 0 ? Math.min(100, Math.round((fin.totalPaid / fin.finalTotal) * 100)) : 0);

const getBarColor = (status) => {
    if (status === 'paid') return 'bg-emerald-500';
    if (status === 'partially_paid') return 'bg-amber-500';
    return 'bg-slate-400';
};

const InvoiceCard = ({ invoice, currency, onOpen, showClient = true }) => {
    const fin = invoice.financials;
    const paidRatio = getPaidRatio(fin);

    return (
        <div
            role="button"
            tabIndex={0}
            onClick={() => onOpen(invoice.id)}
            onKeyDown={(event) => event.key === 'Enter' && onOpen(invoice.id)}
            className="entity-card group flex cursor-pointer flex-col justify-between gap-3 p-3 sm:p-4"
        >
            <div>
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span dir="ltr" className="tabular text-xs font-extrabold text-primary-600 dark:text-primary-400">{invoice.invoiceNumber}</span>
                    <StatusChip status={fin.status} />
                </div>

                {showClient ? (
                    <h4 className="mt-2 break-words text-sm font-bold leading-6 text-slate-800 transition-colors group-hover:text-primary-500 dark:text-white">
                        {invoice.client ? invoice.client.name : 'عميل محذوف'}
                    </h4>
                ) : null}
                {invoice.subClientLabel ? (
                    <p className="truncate text-xs font-medium text-primary-500">{invoice.subClientLabel}</p>
                ) : null}

                <div className="mt-3 space-y-1.5 rounded-xl border border-slate-100 bg-slate-50 px-2.5 py-2 dark:border-white/5 dark:bg-slate-800/60">
                    <AmountRow label="الإجمالي" value={fin.finalTotal} currency={currency} />
                    <AmountRow
                        label="المتبقي"
                        value={fin.remainingAmount}
                        currency={currency}
                        tone={fin.remainingAmount > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}
                    />
                </div>

                <div className="mt-2.5">
                    <div className="mb-1 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                        <span>نسبة التحصيل</span>
                        <span className="tabular font-bold text-slate-700 dark:text-slate-200">{paidRatio}%</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                        <div className={`h-full rounded-full ${getBarColor(fin.status)}`} style={{ width: `${paidRatio}%` }} />
                    </div>
                </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-xs text-slate-500 dark:border-white/5 dark:text-slate-400">
                <span dir="ltr" className="tabular whitespace-nowrap">{invoice.issueDate || '-'}</span>
                {invoice.inProgressCount > 0 ? <InProgressChip count={invoice.inProgressCount} /> : null}
            </div>
        </div>
    );
};

const InvoiceRow = ({ invoice, currency, onOpen, onEdit, onDelete, showClient = true }) => {
    const fin = invoice.financials;

    return (
        <div
            role="button"
            tabIndex={0}
            onClick={() => onOpen(invoice.id)}
            onKeyDown={(event) => event.key === 'Enter' && onOpen(invoice.id)}
            className="flex cursor-pointer flex-col gap-2.5 rounded-xl p-3 transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
        >
            <div className="flex min-w-0 flex-1 items-center gap-3">
                <div className="icon-badge h-10 w-10 shrink-0 rounded-xl">
                    <Receipt size={18} />
                </div>
                <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                        <span dir="ltr" className="tabular text-sm font-bold text-slate-800 dark:text-white">{invoice.invoiceNumber}</span>
                        <StatusChip status={fin.status} />
                        {invoice.inProgressCount > 0 ? <InProgressChip count={invoice.inProgressCount} /> : null}
                    </div>
                    <p className="mt-0.5 truncate text-sm text-slate-500 dark:text-slate-400">
                        {showClient ? (invoice.client ? invoice.client.name : 'عميل محذوف') : null}
                        {showClient && invoice.subClientLabel ? ' • ' : ''}
                        {invoice.subClientLabel}
                        {!showClient && !invoice.subClientLabel ? <span dir="ltr" className="tabular">{invoice.issueDate || '-'}</span> : null}
                    </p>
                </div>
            </div>

            <div className="flex shrink-0 items-center justify-between gap-4 border-t border-slate-100 pt-2 dark:border-white/5 sm:justify-end sm:border-t-0 sm:pt-0">
                <div className="grid grid-cols-2 gap-x-5">
                    <div className="sm:w-28 sm:text-left">
                        <div className="text-xs text-slate-500 dark:text-slate-400">الإجمالي</div>
                        <div className="tabular whitespace-nowrap text-sm font-extrabold text-slate-800 dark:text-white">{formatMoney(fin.finalTotal)} <span className="text-[11px] font-semibold opacity-70">{currency}</span></div>
                    </div>
                    <div className="sm:w-28 sm:text-left">
                        <div className="text-xs text-slate-500 dark:text-slate-400">المتبقي</div>
                        <div className={`tabular whitespace-nowrap text-sm font-extrabold ${fin.remainingAmount > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>{formatMoney(fin.remainingAmount)} <span className="text-[11px] font-semibold opacity-70">{currency}</span></div>
                    </div>
                </div>

                <div className="flex items-center gap-1">
                    <button onClick={(event) => { event.stopPropagation(); onOpen(invoice.id); }} className="action-pill rounded-xl p-1.5" title="عرض" aria-label="عرض"><Eye size={14} /></button>
                    <button onClick={(event) => { event.stopPropagation(); onEdit(invoice.id); }} className="action-pill rounded-xl p-1.5" title="تعديل" aria-label="تعديل"><Edit2 size={14} /></button>
                    <button onClick={(event) => { event.stopPropagation(); onDelete(invoice.id); }} className="action-pill rounded-xl p-1.5 hover:text-rose-500" title="حذف" aria-label="حذف"><Trash2 size={14} /></button>
                </div>
            </div>
        </div>
    );
};

const InvoiceCollection = ({ invoices, viewMode, currency, handlers, showClient = true }) =>
    viewMode === 'grid' ? (
        <div className="grid grid-cols-2 gap-2.5 sm:gap-4 xl:grid-cols-3">
            {invoices.map((invoice) => (
                <InvoiceCard key={invoice.id} invoice={invoice} currency={currency} onOpen={handlers.onOpen} showClient={showClient} />
            ))}
        </div>
    ) : (
        <div className="divide-y divide-slate-100 dark:divide-white/5">
            {invoices.map((invoice) => (
                <InvoiceRow key={invoice.id} invoice={invoice} currency={currency} showClient={showClient} {...handlers} />
            ))}
        </div>
    );

const SectionTitle = ({ title, count, amount, currency, tone }) => (
    <div className="mb-3 flex items-center justify-between gap-3 border-b border-slate-200/80 pb-2 dark:border-white/10">
        <h3 className={`text-sm font-extrabold sm:text-base ${tone}`}>
            {title} <span className="tabular text-xs font-bold text-slate-400">({count})</span>
        </h3>
        {amount !== undefined ? (
            <span className={`tabular text-sm font-extrabold ${tone}`}>{formatMoney(amount)} {currency}</span>
        ) : null}
    </div>
);

const SummaryCard = ({ label, value, hint, icon, tone, isActive, onClick }) => (
    <GlassCard
        onClick={onClick}
        className={`premium-card flex min-h-[110px] cursor-pointer flex-col justify-between p-3 transition-all sm:p-4 ${isActive ? 'ring-2 ring-primary-500/60' : ''}`}
    >
        <div className="flex items-start justify-between gap-1">
            <div className="min-w-0">
                <p className="text-xs font-bold leading-5 text-slate-500 dark:text-slate-400 sm:text-sm">{label}</p>
                <p className="tabular mt-1 truncate text-lg font-extrabold text-slate-800 dark:text-white sm:text-2xl">{value}</p>
            </div>
            <div className={`icon-badge h-8 w-8 shrink-0 sm:h-9 sm:w-9 ${tone}`}>
                {icon}
            </div>
        </div>
        <p className="mt-1 truncate text-xs font-medium text-slate-500 dark:text-slate-400">{hint}</p>
    </GlassCard>
);

const Invoices = () => {
    const { invoices, clients, subClients, payments, deleteInvoice, settings } = useData();
    const navigate = useNavigate();
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [viewMode, setViewMode] = useState('grid');
    const [groupByClient, setGroupByClient] = useState(false);
    const [expandedClients, setExpandedClients] = useState({});
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [confirmInvoice, setConfirmInvoice] = useState(null);

    const currency = settings.currency;

    const toggleClientExpand = (key) => {
        setExpandedClients((prev) => ({
            ...prev,
            [key]: prev[key] === false,
        }));
    };

    const enrichedInvoices = useMemo(
        () =>
            invoices.map((invoice) => {
                const client = clients.find((item) => item.id === invoice.clientId);
                const subClient = invoice.subClientId ? subClients.find((item) => item.id === invoice.subClientId) : null;

                return {
                    ...invoice,
                    client,
                    subClientLabel: subClient?.name || invoice.subClientNameSnapshot || '',
                    financials: calculateInvoiceFinancials(invoice, payments),
                    inProgressCount: calculateInvoiceSections(invoice, payments)[WORK_IN_PROGRESS].entries.length,
                };
            }),
        [clients, invoices, payments, subClients]
    );

    const handleDelete = (id) => {
        const inv = enrichedInvoices.find((item) => item.id === id);
        const paymentsCount = payments.filter((payment) => payment.invoiceId === id).length;
        setConfirmInvoice({ ...inv, paymentsCount });
        setConfirmOpen(true);
    };

    const confirmDeleteNow = async () => {
        if (!confirmInvoice) return;
        await deleteInvoice(confirmInvoice.id);
        setConfirmOpen(false);
        setConfirmInvoice(null);
    };

    const handlers = {
        onOpen: (id) => navigate(`/invoices/${id}`),
        onEdit: (id) => navigate(`/invoices/${id}?edit=1`),
        onDelete: handleDelete,
    };

    const summary = useMemo(() => {
        const countBy = (filter) => enrichedInvoices.filter((invoice) => matchesStatusFilter(invoice, filter)).length;
        return {
            totalValue: enrichedInvoices.reduce((sum, invoice) => sum + invoice.financials.finalTotal, 0),
            remaining: enrichedInvoices.reduce((sum, invoice) => sum + invoice.financials.remainingAmount, 0),
            counts: Object.fromEntries(statusFilters.map(({ value }) => [value, countBy(value)])),
        };
    }, [enrichedInvoices]);

    const filteredInvoices = useMemo(() => {
        const query = search.toLowerCase();
        return enrichedInvoices
            .filter((invoice) => {
                const matchesSearch = [
                    invoice.invoiceNumber,
                    invoice.issueDate,
                    invoice.dueDate,
                    invoice.client?.name,
                    invoice.subClientLabel,
                ].some((field) => field?.toLowerCase().includes(query));

                return matchesSearch && matchesStatusFilter(invoice, statusFilter);
            })
            .sort((a, b) => {
                const aFin = a.financials;
                const bFin = b.financials;

                const aIsPaid = aFin.status === 'paid' ? 1 : 0;
                const bIsPaid = bFin.status === 'paid' ? 1 : 0;

                // 1. Unpaid / Partially Paid invoices first (0), Paid invoices second (1)
                if (aIsPaid !== bIsPaid) {
                    return aIsPaid - bIsPaid;
                }

                // 2. For unpaid/partially paid invoices: lowest % paid comes first, then highest remaining
                if (!aIsPaid && !bIsPaid) {
                    const paidRatioDifference = getPaidRatio(aFin) - getPaidRatio(bFin);
                    return paidRatioDifference || bFin.remainingAmount - aFin.remainingAmount;
                }

                // 3. For fully paid invoices: newest date first
                return new Date(b.issueDate || b.createdAt || 0) - new Date(a.issueDate || a.createdAt || 0);
            });
    }, [enrichedInvoices, search, statusFilter]);

    const openInvoices = filteredInvoices.filter((invoice) => invoice.financials.status !== 'paid');
    const paidInvoices = filteredInvoices.filter((invoice) => invoice.financials.status === 'paid');

    const groupedByClientData = useMemo(() => {
        if (!groupByClient) return [];

        const map = new Map();
        filteredInvoices.forEach((invoice) => {
            const key = invoice.clientId || 'no-client';
            if (!map.has(key)) {
                map.set(key, {
                    clientId: key,
                    clientName: invoice.client?.name || 'عميل غير مسجل / محذوف',
                    companyBrand: invoice.client?.companyBrand || '',
                    invoices: [],
                    totalValue: 0,
                    totalRemaining: 0,
                });
            }
            const group = map.get(key);
            group.invoices.push(invoice);
            group.totalValue += invoice.financials.finalTotal;
            group.totalRemaining += invoice.financials.remainingAmount;
        });

        return Array.from(map.values()).sort((a, b) => b.totalRemaining - a.totalRemaining);
    }, [filteredInvoices, groupByClient]);

    return (
        <div className="space-y-5">
            <div className="grid grid-cols-2 gap-2.5 sm:gap-4 xl:grid-cols-4">
                <SummaryCard
                    label="قيمة الفواتير"
                    value={`${formatMoney(summary.totalValue)} ${currency}`}
                    hint={`${enrichedInvoices.length} فاتورة`}
                    icon={<Receipt size={18} />}
                    tone=""
                    isActive={statusFilter === 'all'}
                    onClick={() => setStatusFilter('all')}
                />
                <SummaryCard
                    label="المتبقي للتحصيل"
                    value={`${formatMoney(summary.remaining)} ${currency}`}
                    hint={`${summary.counts.unpaid} فاتورة غير مكتملة`}
                    icon={<Wallet size={18} />}
                    tone="text-rose-500 dark:text-rose-300"
                    isActive={statusFilter === 'unpaid'}
                    onClick={() => setStatusFilter('unpaid')}
                />
                <SummaryCard
                    label="مدفوعة بالكامل"
                    value={summary.counts.paid}
                    hint="فاتورة مسددة بالكامل"
                    icon={<CheckCircle2 size={18} />}
                    tone="text-emerald-500 dark:text-emerald-300"
                    isActive={statusFilter === 'paid'}
                    onClick={() => setStatusFilter('paid')}
                />
                <SummaryCard
                    label="فواتير متأخرة"
                    value={summary.counts.overdue}
                    hint="تجاوزت تاريخ الاستحقاق"
                    icon={<AlertTriangle size={18} />}
                    tone="text-amber-500 dark:text-amber-300"
                    isActive={statusFilter === 'overdue'}
                    onClick={() => setStatusFilter('overdue')}
                />
            </div>

            <div className="flex flex-col items-stretch justify-between gap-2.5 sm:flex-row sm:items-center sm:gap-4">
                <div className="relative flex-1">
                    <Search className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                    <input
                        type="text"
                        placeholder="ابحث برقم الفاتورة أو العميل أو الجهة..."
                        className="w-full rounded-2xl border border-slate-200/80 bg-white/80 py-2.5 pl-4 pr-10 text-sm text-slate-800 outline-none backdrop-blur-md placeholder:text-slate-400 focus:ring-2 focus:ring-primary-500/40 dark:border-white/10 dark:bg-slate-900/60 dark:text-white"
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                    />
                </div>

                <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1 rounded-2xl border border-slate-200/80 bg-white/80 p-1 dark:border-white/10 dark:bg-slate-900/60">
                        {[
                            { mode: 'grid', icon: <LayoutGrid size={16} />, title: 'عرض شبكة' },
                            { mode: 'list', icon: <List size={16} />, title: 'عرض قائمة' },
                        ].map(({ mode, icon, title }) => (
                            <button
                                key={mode}
                                type="button"
                                onClick={() => setViewMode(mode)}
                                className={`rounded-xl p-2 transition-all ${
                                    viewMode === mode ? 'bg-primary-600 text-white shadow-sm' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
                                }`}
                                title={title}
                                aria-label={title}
                            >
                                {icon}
                            </button>
                        ))}
                    </div>

                    <Button onClick={() => setIsModalOpen(true)} className="hidden rounded-2xl py-2.5 shadow-md shadow-primary-500/25 sm:flex">
                        <Plus size={18} />
                        <span>إصدار فاتورة</span>
                    </Button>
                </div>
            </div>

            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1 pt-0.5">
                {statusFilters.map((filter) => (
                    <button
                        key={filter.value}
                        type="button"
                        onClick={() => setStatusFilter(filter.value)}
                        className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-all active:scale-95 ${
                            statusFilter === filter.value
                                ? `${filter.active} text-white shadow-sm`
                                : 'border-slate-200/80 bg-white/80 text-slate-600 hover:bg-slate-100 dark:border-white/10 dark:bg-slate-900/60 dark:text-slate-300 dark:hover:bg-white/5'
                        }`}
                    >
                        {filter.label} <span className="tabular">({summary.counts[filter.value]})</span>
                    </button>
                ))}
                <button
                    type="button"
                    onClick={() => setGroupByClient(!groupByClient)}
                    className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-all active:scale-95 ${
                        groupByClient
                            ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm shadow-indigo-500/30'
                            : 'border-slate-200/80 bg-white/80 text-slate-600 hover:bg-slate-100 dark:border-white/10 dark:bg-slate-900/60 dark:text-slate-300 dark:hover:bg-white/5'
                    }`}
                >
                    <Users size={13} />
                    <span>تجميع حسب العميل</span>
                </button>
            </div>

            {filteredInvoices.length === 0 ? (
                <div className="section-shell p-10 text-center text-slate-500">لا توجد فواتير مطابقة للبحث الحالي.</div>
            ) : groupByClient ? (
                <div className="space-y-4">
                    {groupedByClientData.map((group) => {
                        const isExpanded = expandedClients[group.clientId] !== false;

                        return (
                            <div key={group.clientId} className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white/60 backdrop-blur-sm dark:border-white/10 dark:bg-slate-900/40">
                                <div
                                    onClick={() => toggleClientExpand(group.clientId)}
                                    className="flex cursor-pointer flex-col justify-between gap-3 bg-slate-50/90 p-4 transition-colors hover:bg-slate-100/90 dark:bg-slate-800/60 dark:hover:bg-slate-800 sm:flex-row sm:items-center"
                                >
                                    <div className="flex min-w-0 items-center gap-3">
                                        <div className="icon-badge h-10 w-10 shrink-0 rounded-xl text-base font-extrabold">
                                            {group.clientName?.charAt(0)}
                                        </div>
                                        <div className="min-w-0">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <h4 className="truncate text-sm font-extrabold text-slate-800 dark:text-white sm:text-base">{group.clientName}</h4>
                                                <span className="status-chip bg-primary-100 px-2.5 py-0.5 font-bold text-primary-700 dark:bg-primary-500/20 dark:text-primary-300">
                                                    {group.invoices.length} {group.invoices.length === 1 ? 'فاتورة' : 'فواتير'}
                                                </span>
                                            </div>
                                            {group.companyBrand ? <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">{group.companyBrand}</p> : null}
                                        </div>
                                    </div>

                                    <div className="flex shrink-0 items-center justify-between gap-5 border-t border-slate-200/60 pt-2 dark:border-white/5 sm:justify-end sm:border-t-0 sm:pt-0">
                                        <div>
                                            <div className="text-xs text-slate-500 dark:text-slate-400">الإجمالي</div>
                                            <div className="tabular text-sm font-extrabold text-slate-800 dark:text-white">{formatMoney(group.totalValue)} {currency}</div>
                                        </div>
                                        <div>
                                            <div className="text-xs text-slate-500 dark:text-slate-400">المتبقي</div>
                                            <div className={`tabular text-sm font-extrabold ${group.totalRemaining > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                                                {formatMoney(group.totalRemaining)} {currency}
                                            </div>
                                        </div>
                                        <div className="p-1 text-slate-400">
                                            {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                                        </div>
                                    </div>
                                </div>

                                {isExpanded ? (
                                    <div className="border-t border-slate-200/60 bg-slate-50/40 p-3 dark:border-white/5 dark:bg-slate-900/30 sm:p-4">
                                        <InvoiceCollection invoices={group.invoices} viewMode={viewMode} currency={currency} handlers={handlers} showClient={false} />
                                    </div>
                                ) : null}
                            </div>
                        );
                    })}
                </div>
            ) : (
                <div className="space-y-6">
                    {openInvoices.length > 0 ? (
                        <section>
                            <SectionTitle
                                title="تحتاج تحصيل"
                                count={openInvoices.length}
                                amount={openInvoices.reduce((sum, invoice) => sum + invoice.financials.remainingAmount, 0)}
                                currency={currency}
                                tone="text-rose-600 dark:text-rose-400"
                            />
                            <InvoiceCollection invoices={openInvoices} viewMode={viewMode} currency={currency} handlers={handlers} />
                        </section>
                    ) : null}

                    {paidInvoices.length > 0 ? (
                        <section>
                            <SectionTitle title="مدفوعة بالكامل" count={paidInvoices.length} tone="text-emerald-600 dark:text-emerald-400" />
                            <InvoiceCollection invoices={paidInvoices} viewMode={viewMode} currency={currency} handlers={handlers} />
                        </section>
                    ) : null}
                </div>
            )}

            <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="كيفية إصدار فاتورة">
                <div className="space-y-4 text-slate-700 dark:text-slate-300">
                    <p>الآن يمكنك إصدار فاتورة مستقلة لكل مدرسة أو فرع داخل نفس العميل الرئيسي بدون الحاجة لإنشاء عميل جديد لكل جهة.</p>
                    <ol className="list-decimal list-inside space-y-2 font-medium">
                        <li>ادخل إلى قسم <strong>العملاء</strong>.</li>
                        <li>افتح ملف العميل المطلوب.</li>
                        <li>أضف <strong>جهة تابعة</strong> مثل المدرسة أو الفرع.</li>
                        <li>اربط البنود بهذه الجهة ثم اضغط <strong>إصدار فاتورة</strong> من بطاقتها.</li>
                    </ol>
                    <div className="mt-4 flex justify-end gap-3 pt-4">
                        <Button type="button" variant="ghost" onClick={() => setIsModalOpen(false)}>فهمت</Button>
                        <Button onClick={() => navigate('/clients')}>الانتقال للعملاء</Button>
                    </div>
                </div>
            </Modal>

            <Modal isOpen={confirmOpen} onClose={() => setConfirmOpen(false)} title="تأكيد حذف الفاتورة">
                {confirmInvoice ? (
                    <div className="space-y-3">
                        <div className="text-sm text-slate-700 dark:text-slate-300">سيتم حذف الفاتورة التالية نهائيًا مع نقل/حذف الروابط المرتبطة:</div>
                        <div className="text-sm font-bold">{confirmInvoice.invoiceNumber || confirmInvoice.id}</div>
                        <div className="text-sm text-slate-500">تاريخ الإصدار: {confirmInvoice.issueDate || '-'}</div>
                        <ul className="text-sm list-disc list-inside text-slate-600 dark:text-slate-400">
                            <li>عدد الدفعات المرتبطة: {confirmInvoice.paymentsCount}</li>
                            <li>عدد البنود داخل الفاتورة: {(confirmInvoice.items || []).length}</li>
                        </ul>
                        <div className="text-xs text-rose-500">تنبيه: هذه العملية نهائية وستغيّر الروابط في المستندات المتأثرة.</div>
                        <div className="flex justify-end gap-3 pt-4">
                            <Button variant="ghost" onClick={() => setConfirmOpen(false)}>إلغاء</Button>
                            <Button onClick={confirmDeleteNow} className="bg-rose-500">حذف نهائي</Button>
                        </div>
                    </div>
                ) : null}
            </Modal>
        </div>
    );
};

export default Invoices;
