import React, { useMemo, useState } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { Trash2, ArrowRight, CreditCard, Receipt, Share2, BadgeCheck, Pencil, Eye, Undo2 } from 'lucide-react';
import { useData } from '../context/DataContext';
import {
    ALL_SECTIONS,
    GROUP_NONE,
    SECTION_SETTLED,
    WORK_DONE,
    WORK_IN_PROGRESS,
    calculateInvoiceFinancials,
    calculateInvoiceSections,
    formatMoney,
    getItemTotal,
    listInvoiceGroups,
    roundMoney,
    scopeInvoiceToGroups,
} from '../utils/calculations';
import { GlassCard } from '../components/ui/GlassCard';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import InvoiceSheet from '../components/invoices/InvoiceSheet';
import SettleItemsModal from '../components/invoices/SettleItemsModal';
import InvoiceExportModal from '../components/invoices/InvoiceExportModal';
import InvoiceItemsByMonth from '../components/invoices/InvoiceItemsByMonth';
import JobEditSheet from '../components/jobs/JobEditSheet';
import { collectJobs } from '../utils/reports';
import InvoiceGroupsCard from '../components/invoices/InvoiceGroupsCard';
import { sectionLabels } from '../components/invoices/invoiceLabels';

const VIEW_ALL = 'all';

const sectionTabTones = {
    [WORK_DONE]: 'text-emerald-600 dark:text-emerald-400',
    [WORK_IN_PROGRESS]: 'text-amber-600 dark:text-amber-400',
    [SECTION_SETTLED]: 'text-sky-600 dark:text-sky-400',
};

const InvoiceDetail = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const {
        invoices,
        clients,
        subClients,
        payments,
        clientItems,
        updateJobReporting,
        updateInvoice,
        deletePayment,
        settings,
        deleteInvoice,
        setInvoiceItemWorkStatus,
        settleInvoiceItems,
        unsettleInvoiceItem,
        addInvoiceItem,
        updateInvoiceItem,
        deleteInvoiceItem,
    } = useData();

    const invoice = invoices.find((item) => item.id === id);
    const client = invoice ? clients.find((item) => item.id === invoice.clientId) : null;
    const subClient = invoice?.subClientId ? subClients.find((item) => item.id === invoice.subClientId) : null;
    const fin = useMemo(() => (invoice ? calculateInvoiceFinancials(invoice, payments) : null), [invoice, payments]);
    const sections = useMemo(() => (invoice ? calculateInvoiceSections(invoice, payments) : null), [invoice, payments]);

    const [jobEdit, setJobEdit] = useState(null);
    const [showSheet, setShowSheet] = useState(searchParams.get('edit') === '1' || searchParams.get('edit') === 'true');
    const jobs = useMemo(
        () => (invoice && client ? collectJobs({ clients: [client], invoices: [invoice], clientItems, payments }).filter((job) => job.invoiceId === invoice.id) : []),
        [invoice, client, clientItems, payments]
    );
    const [isSettleModalOpen, setIsSettleModalOpen] = useState(false);
    const [isExportOpen, setIsExportOpen] = useState(false);
    const [isEditing, setIsEditing] = useState(searchParams.get('edit') === '1' || searchParams.get('edit') === 'true');
    const [view, setView] = useState(VIEW_ALL);
    const [groupView, setGroupView] = useState(VIEW_ALL);

    const groupList = useMemo(() => (invoice ? listInvoiceGroups(invoice, payments) : []), [invoice, payments]);
    const activeGroup = groupView !== VIEW_ALL && groupList.some((group) => group.id === groupView) ? groupView : VIEW_ALL;
    const scoped = useMemo(
        () => (invoice ? scopeInvoiceToGroups(invoice, payments, activeGroup === VIEW_ALL ? null : [activeGroup]) : null),
        [invoice, payments, activeGroup]
    );
    const viewFin = useMemo(() => (scoped ? calculateInvoiceFinancials(scoped.invoice, scoped.payments) : null), [scoped]);
    const viewSections = useMemo(() => (scoped ? calculateInvoiceSections(scoped.invoice, scoped.payments) : null), [scoped]);

    if (!invoice || !fin || !scoped) {
        return <div className="text-center p-12 text-slate-500">الفاتورة غير موجودة.</div>;
    }

    const subClientName = subClient?.name || invoice.subClientNameSnapshot || '';
    const wholeInvoiceStamp = invoice.showPaidStamp ?? fin.status === 'paid';
    const viewKeys = view === VIEW_ALL ? ALL_SECTIONS : [view];
    const unsettledCount = sections[WORK_DONE].entries.length + sections[WORK_IN_PROGRESS].entries.length;

    const viewTabs = [
        { value: VIEW_ALL, label: 'الكل', count: (scoped.invoice.items || []).length, total: viewFin.finalTotal, tone: '' },
        ...ALL_SECTIONS.map((key) => ({
            value: key,
            label: sectionLabels[key],
            count: viewSections[key].entries.length,
            total: viewSections[key].finalTotal,
            tone: sectionTabTones[key],
        })),
    ];

    // The sheet may show one category only; its item indexes are mapped back to the whole invoice.
    const realIndex = (index) => scoped.indexMap[index] ?? index;
    const patchInvoice = (updates) => updateInvoice(id, updates);
    const addItem = (workStatus, groupId) =>
        addInvoiceItem(id, workStatus, groupId || (activeGroup !== VIEW_ALL && activeGroup !== GROUP_NONE ? activeGroup : null));
    const updateItem = (index, field, value) => updateInvoiceItem(id, realIndex(index), field, value);
    const deleteItem = (index) => {
        if (window.confirm('حذف البند من الفاتورة؟')) deleteInvoiceItem(id, realIndex(index));
    };
    const moveItem = (index, workStatus) => setInvoiceItemWorkStatus(id, realIndex(index), workStatus);
    const setItemGroup = (index, groupId) => updateInvoiceItem(id, realIndex(index), 'groupId', groupId);
    const setGroupDiscount = (groupId, value) => patchInvoice({ groupDiscounts: { ...(invoice.groupDiscounts || {}), [groupId]: value } });
    // Viewing one category: the discount typed in the sheet belongs to that category. "No category" has none of its own.
    const activeGroupInfo = groupList.find((group) => group.id === activeGroup);
    const discountScope =
        activeGroup === VIEW_ALL
            ? null
            : activeGroup === GROUP_NONE
              ? 'locked'
              : { groupId: activeGroup, name: activeGroupInfo?.name || 'القسم', value: invoice.groupDiscounts?.[activeGroup] ?? '' };
    const sheetSettleItem = (index) => settleInvoiceItems(id, [realIndex(index)]);
    const unsettleItem = (index) => {
        const item = invoice.items?.[index];
        if (window.confirm(`تتراجع عن دفع «${item?.itemName || 'البند'}»؟ قيمته هترجع تاني على المتبقي.`)) {
            unsettleInvoiceItem(id, index);
        }
    };

    const serviceNames = [...new Set((invoice.groups || []).map((group) => String(group.name || '').trim()).filter(Boolean))];
    const saveJobEdit = async (event) => {
        event.preventDefault();
        const { job, service, completedAt } = jobEdit;
        const change = { invoiceId: job.invoiceId, index: job.index, linkedItemId: job.linkedItemId };
        if (service.trim() !== job.service) change.service = service;
        if (completedAt && completedAt !== job.completedAt) change.completedAt = completedAt;
        if (change.service !== undefined || change.completedAt !== undefined) await updateJobReporting(change);
        setJobEdit(null);
    };
    const toggleJobWork = (job, workStatus) => setInvoiceItemWorkStatus(id, job.index, workStatus);
    const settleJob = (job) => settleInvoiceItems(id, [job.index]);
    const unsettleJob = (job) => unsettleItem(job.index);

    const handleDeletePayment = (paymentId) => {
        if (window.confirm('حذف هذه الدفعة؟ المبلغ هيرجع تاني على المتبقي في الفاتورة.')) {
            deletePayment(paymentId);
        }
    };

    const handleUndoInvoicing = () => {
        if (
            window.confirm(
                'هل أنت متأكد من التراجع عن هذه الفاتورة؟ سيتم حذف الفاتورة وإعادة البنود لحالتها الأصلية غير المفوترة.'
            )
        ) {
            deleteInvoice(invoice.id);
            alert('تم التراجع عن الفاتورة بنجاح.');
            navigate(`/clients/${invoice.clientId}`);
        }
    };

    const ratio = fin.subtotal > 0 ? fin.finalTotal / fin.subtotal : 1;
    const settledLog = [...sections[SECTION_SETTLED].entries].sort((a, b) => (b.item.settledAt || '').localeCompare(a.item.settledAt || ''));

    return (
        <div className="space-y-4 lg:space-y-6">
            <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-3">
                    <button
                        onClick={() => navigate('/invoices')}
                        className="text-slate-500 hover:text-slate-800 dark:hover:text-white flex items-center gap-2 transition-colors"
                    >
                        <ArrowRight size={20} />
                        <span>عودة للفواتير</span>
                    </button>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => { setIsEditing((prev) => !prev); setShowSheet(true); }}
                            className={`action-pill rounded-xl px-3 py-2 ${isEditing ? 'border-primary-200 text-primary-600 dark:border-primary-500/30 dark:text-primary-300' : ''}`}
                        >
                            {isEditing ? <Eye size={16} /> : <Pencil size={16} />}
                            <span>{isEditing ? 'إنهاء التعديل' : 'تعديل'}</span>
                        </button>
                        <button
                            onClick={handleUndoInvoicing}
                            className="p-2.5 rounded-xl text-rose-500 bg-rose-50 dark:bg-rose-900/15 hover:bg-rose-100 dark:hover:bg-rose-900/25 transition-colors"
                            aria-label="التراجع عن الفاتورة"
                        >
                            <Trash2 size={18} />
                        </button>
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-2 lg:flex lg:flex-wrap lg:gap-3">
                    <Button onClick={() => setIsSettleModalOpen(true)} disabled={unsettledCount === 0} className="min-h-12 lg:px-6 disabled:opacity-50">
                        <BadgeCheck size={18} /> محاسبة على بنود
                    </Button>
                    <Button variant="secondary" className="min-h-12 justify-center" onClick={() => setIsExportOpen(true)}>
                        <Share2 size={18} /> تصدير وإرسال
                    </Button>
                </div>

                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                    {[
                        { label: 'إجمالي الفاتورة', value: fin.finalTotal, tone: '' },
                        { label: 'محاسب كبند', value: fin.settledAmount, tone: 'text-sky-600 dark:text-sky-400' },
                        { label: 'دفعات حرة (مش على بنود)', value: fin.cashPaid, tone: 'text-emerald-600 dark:text-emerald-400' },
                        { label: 'المتبقي', value: fin.remainingAmount, tone: fin.remainingAmount > 0 ? 'text-rose-500' : 'text-emerald-600' },
                    ].map((box) => (
                        <div key={box.label} className="min-w-0 rounded-xl border border-slate-200/80 bg-white/70 px-2 py-2 text-center dark:border-white/10 dark:bg-slate-900/50">
                            <div className="truncate text-[10px] font-bold text-slate-400">{box.label}</div>
                            <div className={`tabular truncate text-sm font-black ${box.tone}`}>{formatMoney(box.value)} {settings.currency}</div>
                        </div>
                    ))}
                </div>

                <GlassCard className="p-3 hover:translate-y-0">
                    <div className="mb-2 flex items-center justify-between">
                        <h3 className="text-sm font-black text-slate-800 dark:text-white">بنود الفاتورة ({jobs.length})</h3>
                        <span className="text-[10px] text-slate-400">القيمة بعد حصة البند من الخصم والضريبة والرسوم</span>
                    </div>
                    <InvoiceItemsByMonth
                        jobs={jobs}
                        currency={settings.currency}
                        onToggleWork={toggleJobWork}
                        onSettle={settleJob}
                        onUnsettle={unsettleJob}
                        onEdit={(job) => setJobEdit({ job, service: job.service, completedAt: job.completedAt || '' })}
                    />
                </GlassCard>

                <button
                    type="button"
                    onClick={() => setShowSheet((prev) => !prev)}
                    className="flex w-full items-center justify-between rounded-2xl border border-slate-200/80 bg-white/70 px-4 py-3 text-sm font-bold text-slate-700 dark:border-white/10 dark:bg-slate-900/50 dark:text-slate-200"
                >
                    <span>{showSheet ? 'إخفاء الفاتورة (شكل الإرسال والتعديل)' : 'عرض الفاتورة (شكل الإرسال والتعديل)'}</span>
                    <span className="text-xs text-slate-400">{showSheet ? '▲' : '▼'}</span>
                </button>

                {showSheet && groupList.length > 0 && invoice.groups?.length ? (
                    <div className="flex gap-1.5 overflow-x-auto rounded-2xl border border-violet-200/80 bg-violet-50/50 p-1.5 dark:border-violet-500/20 dark:bg-violet-500/5">
                        {[{ id: VIEW_ALL, name: 'كل الأقسام', entries: invoice.items || [], finalTotal: fin.finalTotal }, ...groupList].map((group) => (
                            <button
                                key={group.id}
                                type="button"
                                onClick={() => setGroupView(group.id)}
                                className={`shrink-0 rounded-xl px-3 py-1.5 text-center transition-colors ${
                                    activeGroup === group.id
                                        ? 'bg-violet-600 text-white shadow-sm'
                                        : 'text-violet-700 hover:bg-violet-100 dark:text-violet-300 dark:hover:bg-white/5'
                                }`}
                            >
                                <div className="whitespace-nowrap text-xs font-bold">{group.name} ({group.entries.length})</div>
                                <div className="tabular whitespace-nowrap text-xs opacity-90">{formatMoney(group.finalTotal)}</div>
                            </button>
                        ))}
                    </div>
                ) : null}

                {showSheet ? (
                <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-200/80 bg-white/70 p-1.5 dark:border-white/10 dark:bg-slate-900/50 sm:grid-cols-4" role="tablist">
                    {viewTabs.map((tab) => (
                        <button
                            key={tab.value}
                            type="button"
                            role="tab"
                            aria-selected={view === tab.value}
                            onClick={() => setView(tab.value)}
                            className={`min-w-0 rounded-xl px-1.5 py-2 text-center transition-colors ${
                                view === tab.value
                                    ? 'bg-primary-600 text-white shadow-sm'
                                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5'
                            }`}
                        >
                            <div className="truncate text-xs font-bold sm:text-sm">{tab.label} ({tab.count})</div>
                            <div className={`tabular mt-0.5 truncate text-xs font-bold ${view === tab.value ? 'opacity-90' : tab.tone || 'opacity-80'}`}>
                                {formatMoney(tab.total)} {settings.currency}
                            </div>
                        </button>
                    ))}
                </div>
                ) : null}
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 lg:gap-6">
                <div className={`xl:col-span-2 min-w-0 ${showSheet ? '' : 'hidden'}`}>
                    <InvoiceSheet
                        invoice={scoped.invoice}
                        client={client}
                        subClientName={subClientName}
                        fin={viewFin}
                        sections={viewSections}
                        settings={settings}
                        sectionKeys={viewKeys}
                        isEditing={isEditing}
                        showStatusTotals
                        showPaidStamp={view === VIEW_ALL && activeGroup === VIEW_ALL ? wholeInvoiceStamp : false}
                        scopeLabel={activeGroup === VIEW_ALL ? '' : groupList.find((group) => group.id === activeGroup)?.name || ''}
                        onUpdateInvoice={patchInvoice}
                        onUpdateItem={updateItem}
                        onDeleteItem={deleteItem}
                        onAddItem={addItem}
                        onMoveItem={moveItem}
                        onSettleItem={sheetSettleItem}
                        onUnsettleItem={(index) => unsettleItem(realIndex(index))}
                        onSetItemGroup={setItemGroup}
                        discountScope={discountScope}
                        onUpdateGroupDiscount={setGroupDiscount}
                    />
                </div>

                <div className={`col-span-1 space-y-4 lg:space-y-6 ${showSheet ? '' : 'xl:col-span-3 xl:grid xl:grid-cols-2 xl:items-start xl:gap-6 xl:space-y-0'}`}>
                    <GlassCard className="p-4 lg:p-6 hover:translate-y-0">
                        <h3 className="font-bold mb-4 flex items-center gap-2">
                            <CreditCard size={18} className="text-primary-500" /> سجل المحاسبة
                        </h3>

                        <div className="space-y-2.5 mb-4">
                            {settledLog.length === 0 && fin.relatedPayments.length === 0 ? (
                                <p className="text-sm text-slate-500 text-center py-4 bg-slate-50 dark:bg-white/5 rounded-xl">
                                    لسه مفيش بنود اتحاسب عليها
                                </p>
                            ) : null}

                            {settledLog.map(({ item, index }) => (
                                <div key={`settled-${index}`} className="flex justify-between items-start gap-3 p-3 bg-sky-50/70 dark:bg-sky-500/10 rounded-xl border border-sky-100 dark:border-sky-500/20">
                                    <div className="min-w-0">
                                        <div className="break-words text-sm font-bold text-slate-800 dark:text-white">{item.itemName || 'بند'}</div>
                                        <div className="tabular font-bold text-sm text-sky-700 dark:text-sky-300">
                                            {formatMoney(roundMoney(getItemTotal(item) * ratio))} {settings.currency}
                                        </div>
                                        <div className="text-xs text-slate-500 mt-0.5">
                                            <span dir="ltr" className="inline-block">{item.settledAt || '-'}</span>
                                            {item.settleMethod ? ` • ${item.settleMethod}` : ''}
                                        </div>
                                        {item.settleNotes ? <div className="text-xs text-slate-400 mt-1 break-words">{item.settleNotes}</div> : null}
                                    </div>
                                    <button onClick={() => unsettleItem(index)} className="flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-slate-500 hover:bg-rose-50 hover:text-rose-600" aria-label="تراجع عن الدفع">
                                        <Undo2 size={14} /> تراجع
                                    </button>
                                </div>
                            ))}

                            {fin.relatedPayments.map((payment) => (
                                <div key={payment.id} className="flex justify-between items-start gap-3 p-3 bg-slate-50 dark:bg-white/5 rounded-xl border border-slate-100 dark:border-white/10">
                                    <div className="min-w-0">
                                        <div className="text-xs font-semibold text-slate-500">دفعة بمبلغ (قديمة)</div>
                                        <div className="tabular font-bold text-sm text-emerald-600 dark:text-emerald-400">
                                            {formatMoney(payment.amount)} {settings.currency}
                                        </div>
                                        <div className="text-xs text-slate-500 mt-0.5">
                                            <span dir="ltr" className="inline-block">{payment.paymentDate}</span> • {payment.method}
                                        </div>
                                        {payment.notes ? <div className="text-xs text-slate-400 mt-1 break-words">{payment.notes}</div> : null}
                                    </div>
                                    <button onClick={() => handleDeletePayment(payment.id)} className="flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-slate-500 hover:bg-rose-50 hover:text-rose-600" aria-label="حذف الدفعة">
                                        <Undo2 size={14} /> تراجع
                                    </button>
                                </div>
                            ))}
                        </div>

                        {fin.remainingAmount > 0 ? (
                            <Button className="w-full" onClick={() => setIsSettleModalOpen(true)} disabled={unsettledCount === 0}>
                                <BadgeCheck size={16} /> محاسبة على بنود
                            </Button>
                        ) : (
                            <div className="w-full text-center p-3 bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 rounded-xl font-bold text-sm flex justify-center items-center gap-2">
                                <Receipt size={16} /> مدفوعة بالكامل
                            </div>
                        )}
                    </GlassCard>

                    {showSheet ? <InvoiceGroupsCard
                        invoice={invoice}
                        groupList={groupList}
                        currency={settings.currency}
                        onChangeGroups={(groups) => patchInvoice({ groups })}
                        onChangeGroupDiscount={setGroupDiscount}
                    /> : null}

                    <GlassCard className="p-4 lg:p-6 hover:translate-y-0">
                        <h3 className="font-bold mb-4 text-sm">إعدادات سريعة للفاتورة</h3>
                        <div className="space-y-4">
                            <Input label="تاريخ الاستحقاق" type="date" value={invoice.dueDate || ''} onChange={(e) => patchInvoice({ dueDate: e.target.value })} />
                            <Input label="رسوم إضافية" type="number" step="any" value={invoice.additionalFees || ''} onChange={(e) => patchInvoice({ additionalFees: e.target.value })} />
                            <Input label="نسبة الضريبة (%)" type="number" step="any" value={invoice.taxRate || ''} onChange={(e) => patchInvoice({ taxRate: e.target.value })} />
                            <button
                                type="button"
                                onClick={() => patchInvoice({ showPaidStamp: !wholeInvoiceStamp })}
                                className={`w-full flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 transition-colors ${
                                    wholeInvoiceStamp
                                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300'
                                        : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-300'
                                }`}
                            >
                                <div className="flex items-center gap-2">
                                    <BadgeCheck size={18} />
                                    <span className="text-sm font-semibold">ختم الدفع</span>
                                </div>
                                <span className="text-xs font-bold">{wholeInvoiceStamp ? 'ظاهر' : 'مخفي'}</span>
                            </button>
                        </div>
                    </GlassCard>
                </div>
            </div>

            <JobEditSheet state={jobEdit} setState={setJobEdit} serviceNames={serviceNames} currency={settings.currency} onSave={saveJobEdit} />

            {isSettleModalOpen ? (
                <SettleItemsModal invoice={invoice} fin={fin} sections={sections} isOpen onClose={() => setIsSettleModalOpen(false)} />
            ) : null}

            {isExportOpen ? (
                <InvoiceExportModal
                    invoice={invoice}
                    client={client}
                    subClientName={subClientName}
                    payments={payments}
                    settings={settings}
                    showPaidStamp={wholeInvoiceStamp}
                    onClose={() => setIsExportOpen(false)}
                />
            ) : null}
        </div>
    );
};

export default InvoiceDetail;

