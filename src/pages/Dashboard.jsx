import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useData } from '../context/DataContext';
import { calculateClientOutstanding, calculateInvoiceFinancials, getDebtFigures } from '../utils/calculations';
import { collectServiceStats, currentMonth, shiftMonth, monthLabelAr } from '../utils/reports';
import { iconForSectionName } from '../utils/sectionIcons';
import { GlassCard } from '../components/ui/GlassCard';
import { Modal } from '../components/ui/Modal';
import { 
    Wallet, 
    Users, 
    FileText, 
    TrendingUp, 
    AlertCircle, 
    ArrowUpRight, 
    CheckCircle2, 
    HandCoins, 
    UserPlus, 
    Receipt, 
    MessagesSquare, 
    PlusCircle,
    ArrowUpLeft,
    Sparkles,
    ChevronRight,
    ChevronLeft
} from 'lucide-react';

const Dashboard = () => {
    const navigate = useNavigate();
    const { clients, invoices, clientItems, payments, settings, debts, sections } = useData();

    const currency = settings.currency || 'EGP';
    const formatCurrency = (value) => `${Number(value || 0).toLocaleString()} ${currency}`;

    const clientIds = new Set(clients.map((client) => client.id));
    const globalStats = calculateClientOutstanding(null, { clients, invoices, clientItems, payments });

    // Manual debts totals
    const manualReceivableTotal = debts.filter(d => d.type === 'receivable').reduce((s, d) => s + getDebtFigures(d).remaining, 0);
    const manualPayableTotal = debts.filter(d => d.type === 'payable').reduce((s, d) => s + getDebtFigures(d).remaining, 0);

    // Net outstanding = invoices outstanding + manual receivables - manual payables
    const netOutstanding = (globalStats.total || 0) + manualReceivableTotal - manualPayableTotal;

    const totalCollected = payments
        .filter((payment) => {
            const invoice = invoices.find((item) => item.id === payment.invoiceId);
            return invoice && clientIds.has(invoice.clientId);
        })
        .reduce((sum, payment) => sum + Number(payment.amount), 0) +
        invoices
            .filter((invoice) => clientIds.has(invoice.clientId))
            .reduce((sum, invoice) => sum + calculateInvoiceFinancials(invoice, payments).settledAmount, 0);

    const unpaidInvoices = invoices
        .filter((invoice) => clientIds.has(invoice.clientId))
        .map((invoice) => ({
            ...invoice,
            financials: calculateInvoiceFinancials(invoice, payments),
        }))
        .filter((invoice) => invoice.financials.remainingAmount > 0);

    const overdueInvoices = unpaidInvoices.filter((invoice) => invoice.financials.status === 'overdue').length;
    const paidInvoicesCount = invoices.filter(
        (invoice) => calculateInvoiceFinancials(invoice, payments).remainingAmount === 0
    ).length;

    const [statsMonth, setStatsMonth] = React.useState(currentMonth());
    const [showDueBreakdown, setShowDueBreakdown] = React.useState(false);
    const [overallMonth, setOverallMonth] = React.useState(null); // null = every month
    const monthServices = collectServiceStats({ month: statsMonth, clients, invoices, clientItems, payments, sections });
    const overallServices = collectServiceStats({ month: overallMonth, clients, invoices, clientItems, payments, sections });

    const renderServiceStats = (stats, emptyText) => stats.rows.length === 0 ? (
        <p className="text-xs text-slate-400">{emptyText}</p>
    ) : (
        <div className="space-y-2">
            {stats.rows.map((row) => (
                <div key={row.name} className="flex items-center justify-between rounded-xl bg-slate-100/70 dark:bg-white/5 px-3 py-2">
                    <div className="flex items-center gap-2 min-w-0">
                        {(() => { const RowIcon = iconForSectionName(row.name, sections).Icon; return <RowIcon size={15} className="text-amber-400 shrink-0" />; })()}
                        <span className="text-sm font-bold text-slate-700 dark:text-slate-200 truncate">{row.name}</span>
                        <span className="text-[11px] text-slate-400 shrink-0">{row.count} شغلانة</span>
                    </div>
                    <div className="text-left shrink-0">
                        <div className="text-sm font-black text-slate-800 dark:text-white tabular">{formatCurrency(row.value)}</div>
                        {row.value > 0 && (
                            <div className="text-[11px] text-slate-400 tabular">
                                <span className="text-emerald-600 font-bold">مدفوع {formatCurrency(row.paid)}</span>
                                {' · '}
                                <span>مش محاسب كبند {formatCurrency(row.unpaid)}</span>
                            </div>
                        )}
                    </div>
                </div>
            ))}
            <div className="flex items-center justify-between px-3 pt-2 border-t border-slate-200/80 dark:border-white/10">
                <span className="text-xs font-bold text-slate-500">الإجمالي</span>
                <div className="text-left">
                    <div className="text-sm font-black text-slate-800 dark:text-white tabular">{formatCurrency(stats.total)}</div>
                    <div className="text-[11px] text-slate-400 tabular">
                        <span className="text-emerald-600 font-bold">مدفوع {formatCurrency(stats.paidTotal)}</span>
                        {' · '}
                        <span>مش محاسب كبند {formatCurrency(stats.unpaidTotal)}</span>
                    </div>
                </div>
            </div>
            <p className="text-[11px] text-slate-400 pt-1">المدفوع = بنود اتحاسب عليها لوحدها. الدفعات اللي على فاتورة كاملة مش بتتوزع على البنود، فبتفضل ضمن «مش محاسب كبند».</p>
        </div>
    );

    const today = new Date().toISOString().split('T')[0];
    // Settled lines count at their share of the invoice total, discount and tax included.
    const settledToday = invoices.reduce((sum, invoice) => {
        const fin = calculateInvoiceFinancials(invoice, payments);
        const ratio = fin.subtotal > 0 ? fin.finalTotal / fin.subtotal : 1;
        return sum + (invoice.items || [])
            .filter((item) => item.settled && item.settledAt === today)
            .reduce((lineSum, item) => lineSum + Number(item.quantity) * Number(item.unitPrice) * ratio, 0);
    }, 0);
    const todayCollected = payments
        .filter((payment) => payment.paymentDate === today)
        .reduce((sum, payment) => sum + Number(payment.amount), 0) + settledToday;

    const debtors = clients
        .map((client) => {
            const outstanding = calculateClientOutstanding(client.id, { invoices, clientItems, payments });
            return {
                ...client,
                outstandingTotal: outstanding.total,
                invoiceBalance: outstanding.fromInvoices,
                openItemsBalance: outstanding.fromUnbilled,
            };
        })
        .filter((client) => client.outstandingTotal > 0)
        .sort((a, b) => b.outstandingTotal - a.outstandingTotal)
        .slice(0, 5);

    const quickActions = [
        { label: 'عميل جديد', icon: UserPlus, color: 'from-blue-500 to-indigo-600', path: '/clients' },
        { label: 'فاتورة جديدة', icon: Receipt, color: 'from-primary-600 to-violet-600', path: '/invoices' },
        { label: 'عرض سعر', icon: MessagesSquare, color: 'from-emerald-500 to-teal-600', path: '/negotiations' },
        { label: 'تسجيل دين', icon: HandCoins, color: 'from-amber-500 to-rose-600', path: '/debts' },
    ];

    const invoiceCoverage = invoices.filter((invoice) => clientIds.has(invoice.clientId)).length || 1;
    const paidRate = Math.round((paidInvoicesCount / invoiceCoverage) * 100);
    const unpaidRate = Math.round((unpaidInvoices.length / invoiceCoverage) * 100);

    return (
        <div className="space-y-5 sm:space-y-7 pb-6">
            {/* 1. Hero Financial Overview Card */}
            <div className="relative overflow-hidden rounded-[28px] sm:rounded-[32px] bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950 text-white p-5 sm:p-7 border border-white/10 shadow-2xl">
                <div className="absolute top-0 right-0 w-64 h-64 bg-primary-500/20 rounded-full blur-3xl pointer-events-none" />
                <div className="absolute bottom-0 left-0 w-64 h-64 bg-emerald-500/15 rounded-full blur-3xl pointer-events-none" />

                <div className="relative z-10 space-y-4 sm:space-y-6">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-400 animate-pulse" />
                            <span className="text-xs font-bold text-slate-300">الموقف المالي العام</span>
                        </div>
                        <span className="text-[11px] px-2.5 py-1 rounded-full bg-white/10 text-slate-300 font-semibold border border-white/10">
                            {currency}
                        </span>
                    </div>

                    <div>
                        <p className="text-xs sm:text-sm text-slate-400 font-semibold mb-1">صافي الرصيد والمستحقات المتبقية</p>
                        <h2 className="text-2xl sm:text-4xl lg:text-5xl font-black tracking-tight text-white">
                            {formatCurrency(netOutstanding)}
                        </h2>
                    </div>

                    {/* Financial Pillars Strip */}
                    <div className="grid grid-cols-3 gap-2 sm:gap-3 pt-3 border-t border-white/10">
                        <button type="button" onClick={() => setShowDueBreakdown(true)} title="اضغط لمعرفة الرقم ده جاي منين" className="bg-white/5 rounded-2xl p-2.5 sm:p-3.5 border border-white/5 text-right transition-colors hover:bg-white/10 active:scale-[0.98]">
                            <p className="text-[10px] sm:text-xs text-slate-400 font-bold mb-0.5">مستحق لك</p>
                            <p className="text-xs sm:text-sm font-black text-rose-300 truncate">
                                {formatCurrency((globalStats.total || 0) + manualReceivableTotal)}
                            </p>
                        </button>
                        <div className="bg-white/5 rounded-2xl p-2.5 sm:p-3.5 border border-white/5">
                            <p className="text-[10px] sm:text-xs text-slate-400 font-bold mb-0.5">تم تحصيله</p>
                            <p className="text-xs sm:text-sm font-black text-emerald-300 truncate">
                                {formatCurrency(totalCollected)}
                            </p>
                        </div>
                        <div className="bg-white/5 rounded-2xl p-2.5 sm:p-3.5 border border-white/5">
                            <p className="text-[10px] sm:text-xs text-slate-400 font-bold mb-0.5">مديونيات عليك</p>
                            <p className="text-xs sm:text-sm font-black text-sky-300 truncate">
                                {formatCurrency(manualPayableTotal)}
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            {/* 2. Quick Actions Grid (Touch-friendly 4-button dock) */}
            <div>
                <div className="flex items-center justify-between mb-3 px-1">
                    <h3 className="text-xs sm:text-sm font-black text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                        <Sparkles size={15} className="text-primary-500" />
                        إجراءات سريعة
                    </h3>
                </div>
                <div className="grid grid-cols-4 gap-2 sm:gap-3">
                    {quickActions.map((action) => {
                        const Icon = action.icon;
                        return (
                            <button
                                key={action.label}
                                onClick={() => navigate(action.path)}
                                className="group flex flex-col items-center justify-center p-2.5 sm:p-4 rounded-2xl sm:rounded-3xl bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/10 shadow-sm hover:shadow-md transition-all active:scale-95 text-center"
                            >
                                <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-gradient-to-tr ${action.color} text-white flex items-center justify-center shadow-md mb-1.5 group-hover:scale-105 transition-transform`}>
                                    <Icon size={19} />
                                </div>
                                <span className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-200 truncate w-full">
                                    {action.label}
                                </span>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* 3. Secondary Stats Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
                <div className="p-3.5 sm:p-4 rounded-2xl bg-white/80 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/10 shadow-sm flex items-center gap-3">
                    <div className="p-2.5 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 shrink-0">
                        <Users size={18} />
                    </div>
                    <div className="min-w-0">
                        <p className="text-[11px] text-slate-400 font-bold">العملاء النشطون</p>
                        <p className="text-sm sm:text-lg font-black text-slate-800 dark:text-white truncate">{clients.length} عميل</p>
                    </div>
                </div>

                <div className="p-3.5 sm:p-4 rounded-2xl bg-white/80 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/10 shadow-sm flex items-center gap-3">
                    <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 shrink-0">
                        <CheckCircle2 size={18} />
                    </div>
                    <div className="min-w-0">
                        <p className="text-[11px] text-slate-400 font-bold">تحصيل اليوم</p>
                        <p className="text-sm sm:text-lg font-black text-emerald-600 dark:text-emerald-400 truncate">{formatCurrency(todayCollected)}</p>
                    </div>
                </div>

                <div className="p-3.5 sm:p-4 rounded-2xl bg-white/80 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/10 shadow-sm flex items-center gap-3">
                    <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 shrink-0">
                        <AlertCircle size={18} />
                    </div>
                    <div className="min-w-0">
                        <p className="text-[11px] text-slate-400 font-bold">فواتير متأخرة</p>
                        <p className="text-sm sm:text-lg font-black text-amber-600 dark:text-amber-400 truncate">{overdueInvoices} فاتورة</p>
                    </div>
                </div>

                <div className="p-3.5 sm:p-4 rounded-2xl bg-white/80 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/10 shadow-sm flex items-center gap-3">
                    <div className="p-2.5 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 shrink-0">
                        <FileText size={18} />
                    </div>
                    <div className="min-w-0">
                        <p className="text-[11px] text-slate-400 font-bold">غير مدفوعة</p>
                        <p className="text-sm sm:text-lg font-black text-rose-600 dark:text-rose-400 truncate">{unpaidInvoices.length} فاتورة</p>
                    </div>
                </div>
            </div>

            {/* 3.5 Work by section: current month (navigable) + overall total (default all months, navigable) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="rounded-[26px] bg-white/80 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/10 p-4 sm:p-6 shadow-sm">
                    <h3 className="font-bold text-sm sm:text-base text-slate-800 dark:text-white flex items-center gap-2 mb-3">
                        <Sparkles size={17} className="text-primary-500" />
                        شغل الشهر حسب القسم
                    </h3>
                    <div className="flex items-center justify-between mb-4">
                        <button type="button" onClick={() => setStatsMonth(shiftMonth(statsMonth, 1))} className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-white/5 active:scale-90" aria-label="الشهر التالي">
                            <ChevronLeft size={16} />
                        </button>
                        <button type="button" onClick={() => setStatsMonth(currentMonth())} className="text-sm font-black text-slate-800 dark:text-white active:scale-95">
                            {monthLabelAr(statsMonth)}
                        </button>
                        <button type="button" onClick={() => setStatsMonth(shiftMonth(statsMonth, -1))} className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-white/5 active:scale-90" aria-label="الشهر السابق">
                            <ChevronRight size={16} />
                        </button>
                    </div>
                    {renderServiceStats(monthServices, 'مفيش شغل منتهي في الشهر ده.')}
                </div>

                <div className="rounded-[26px] bg-white/80 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/10 p-4 sm:p-6 shadow-sm">
                    <h3 className="font-bold text-sm sm:text-base text-slate-800 dark:text-white flex items-center gap-2 mb-3">
                        <TrendingUp size={17} className="text-amber-500" />
                        إجمالي الشغل حسب القسم
                    </h3>
                    <div className="flex items-center justify-between mb-4">
                        <button type="button" onClick={() => setOverallMonth(shiftMonth(overallMonth || currentMonth(), 1))} className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-white/5 active:scale-90" aria-label="الشهر التالي">
                            <ChevronLeft size={16} />
                        </button>
                        <button type="button" onClick={() => setOverallMonth(null)} className="text-sm font-black text-slate-800 dark:text-white active:scale-95">
                            {overallMonth ? monthLabelAr(overallMonth) : 'كل الشهور'}
                        </button>
                        <button type="button" onClick={() => setOverallMonth(shiftMonth(overallMonth || currentMonth(), -1))} className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-white/5 active:scale-90" aria-label="الشهر السابق">
                            <ChevronRight size={16} />
                        </button>
                    </div>
                    {renderServiceStats(overallServices, 'مفيش شغل منتهي لسه.')}
                </div>
            </div>

            {/* 4. Top Debtors & Invoices Breakdown */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                {/* Debtors List */}
                <div className="lg:col-span-2 rounded-[26px] bg-white/80 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/10 p-4 sm:p-6 shadow-sm">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="font-bold text-sm sm:text-base text-slate-800 dark:text-white flex items-center gap-2">
                            <AlertCircle size={17} className="text-rose-500" />
                            العملاء الأعلى مديونية
                        </h3>
                        <button
                            onClick={() => navigate('/clients')}
                            className="text-xs font-bold text-primary-500 hover:text-primary-600 flex items-center gap-1 active:scale-95"
                        >
                            كل العملاء <ArrowUpLeft size={14} />
                        </button>
                    </div>

                    {debtors.length === 0 ? (
                        <div className="py-8 text-center text-slate-400 text-xs sm:text-sm">
                            لا توجد مديونيات متأخرة حالياً. عمل ممتاز!
                        </div>
                    ) : (
                        <div className="space-y-2.5">
                            {debtors.map((client) => (
                                <button
                                    key={client.id}
                                    onClick={() => navigate(`/clients/${client.id}`)}
                                    className="w-full flex items-center justify-between gap-3 p-3 sm:p-3.5 rounded-2xl bg-slate-50/80 dark:bg-white/5 hover:bg-slate-100/80 dark:hover:bg-white/10 border border-slate-100 dark:border-white/5 transition-all text-right active:scale-[0.98]"
                                >
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-rose-500 to-amber-500 text-white font-black text-sm flex items-center justify-center shrink-0 shadow-sm">
                                            {client.name?.charAt(0)}
                                        </div>
                                        <div className="min-w-0">
                                            <p className="font-bold text-xs sm:text-sm text-slate-800 dark:text-white truncate">{client.name}</p>
                                            <p className="text-[11px] text-slate-400 truncate mt-0.5">
                                                {client.companyBrand || client.phone || 'عميل'}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="text-left shrink-0">
                                        <p className="text-xs sm:text-sm font-black text-rose-500">
                                            {formatCurrency(client.outstandingTotal)}
                                        </p>
                                        <div className="flex justify-end gap-1 mt-0.5">
                                            {client.invoiceBalance > 0 && (
                                                <span className="text-[9px] px-1.5 py-0.5 rounded-md bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 font-bold">فواتير</span>
                                            )}
                                            {client.openItemsBalance > 0 && (
                                                <span className="text-[9px] px-1.5 py-0.5 rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-300 font-bold">بنود</span>
                                            )}
                                        </div>
                                    </div>
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                {/* Invoices Status Progress */}
                <div className="rounded-[26px] bg-white/80 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/10 p-4 sm:p-6 shadow-sm flex flex-col justify-between space-y-4">
                    <div>
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="font-bold text-sm sm:text-base text-slate-800 dark:text-white flex items-center gap-2">
                                <Receipt size={17} className="text-primary-500" />
                                كفاءة التحصيل
                            </h3>
                            <button
                                onClick={() => navigate('/invoices')}
                                className="text-xs font-bold text-primary-500 hover:text-primary-600 flex items-center gap-1 active:scale-95"
                            >
                                الفواتير <ArrowUpLeft size={14} />
                            </button>
                        </div>

                        <div className="space-y-3">
                            <div className="flex items-center justify-between text-xs font-bold">
                                <span className="text-slate-500 dark:text-slate-400">مدفوعة بالكامل</span>
                                <span className="text-emerald-500 font-black">{paidInvoicesCount} ({paidRate}%)</span>
                            </div>
                            <div className="flex items-center justify-between text-xs font-bold">
                                <span className="text-slate-500 dark:text-slate-400">غير مسددة</span>
                                <span className="text-rose-500 font-black">{unpaidInvoices.length} ({unpaidRate}%)</span>
                            </div>
                            <div className="flex items-center justify-between text-xs font-bold">
                                <span className="text-slate-500 dark:text-slate-400">تجاوزت تاريخ الاستحقاق</span>
                                <span className="text-amber-500 font-black">{overdueInvoices}</span>
                            </div>

                            {/* Multi-segment Progress Bar */}
                            <div className="h-2.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden flex p-0.5">
                                <div className="h-full bg-emerald-500 rounded-full transition-all duration-500" style={{ width: `${paidRate}%` }} />
                                <div className="h-full bg-rose-500 rounded-full transition-all duration-500" style={{ width: `${unpaidRate}%` }} />
                            </div>
                        </div>
                    </div>

                    <button
                        onClick={() => navigate('/invoices')}
                        className="w-full py-3 rounded-2xl bg-primary-600 hover:bg-primary-700 text-white text-xs font-bold shadow-md shadow-primary-500/25 flex items-center justify-center gap-2 active:scale-95 transition-all"
                    >
                        <Receipt size={16} /> فتح شاشة الفواتير
                    </button>
                </div>
            </div>

            {/* «مستحق لك» جاي منين: تلات مصادر منفصلة، لا تداخل بينها */}
            <Modal isOpen={showDueBreakdown} onClose={() => setShowDueBreakdown(false)} title="مستحق لك — التفصيل">
                <div className="space-y-3">
                    <div className="flex items-center justify-between rounded-xl border border-indigo-200 px-3 py-2.5 text-sm dark:border-indigo-500/20">
                        <span className="font-bold text-indigo-700 dark:text-indigo-300">فواتير عليها متبقي</span>
                        <span className="tabular font-extrabold text-slate-800 dark:text-white">{formatCurrency(globalStats.fromInvoices || 0)}</span>
                    </div>
                    <div className="flex items-center justify-between rounded-xl border border-amber-200 px-3 py-2.5 text-sm dark:border-amber-500/20">
                        <span className="font-bold text-amber-700 dark:text-amber-300">بنود لسه مفوترةش</span>
                        <span className="tabular font-extrabold text-slate-800 dark:text-white">{formatCurrency(globalStats.fromUnbilled || 0)}</span>
                    </div>
                    <div className="flex items-center justify-between rounded-xl border border-sky-200 px-3 py-2.5 text-sm dark:border-sky-500/20">
                        <span className="font-bold text-sky-700 dark:text-sky-300">مديونيات مستحقة (يدوية)</span>
                        <span className="tabular font-extrabold text-slate-800 dark:text-white">{formatCurrency(manualReceivableTotal)}</span>
                    </div>
                    <p className="text-xs leading-5 text-slate-400">التلات مصادر منفصلين: البند المفوتر بيتعد ضمن فاتورته بس، والبند غير المفوتر بيتعد لوحده بس، فمفيش حاجة بتتحسب مرتين.</p>
                </div>
            </Modal>
        </div>
    );
};

export default Dashboard;



