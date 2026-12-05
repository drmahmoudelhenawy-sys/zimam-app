import React, { useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import {
    SECTION_SETTLED,
    WORK_DONE,
    WORK_IN_PROGRESS,
    calculateInvoiceFinancials,
    calculateInvoiceSections,
    formatMoney,
    getWorkStatus,
} from '../utils/calculations';
import {
    ArrowRight,
    Check,
    CheckSquare,
    Square,
    ChevronLeft,
    ChevronRight,
    Plus,
    Trash2,
    Edit2,
    Receipt,
    RotateCcw,
    Phone,
    Mail,
    CheckCircle,
    Circle,
    Building,
    GitBranch,
    Wallet,
} from 'lucide-react';
import { useData } from '../context/DataContext';
import { GlassCard } from '../components/ui/GlassCard';
import { Button } from '../components/ui/Button';
import { Input, Select } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import SettleItemsModal from '../components/invoices/SettleItemsModal';
import { currentMonth, shiftMonth, monthLabelAr, monthOf } from '../utils/reports';
import { invoiceStatusLabels, invoiceStatusStyles } from '../components/invoices/invoiceLabels';

const ROOT_SUBCLIENT_VALUE = '__root__';

const workStatusOptions = [
    { label: 'خلصان', value: WORK_DONE },
    { label: 'جاري التنفيذ', value: WORK_IN_PROGRESS },
];

const itemFilters = [
    { label: 'الكل', value: 'all' },
    { label: 'جاهز للمحاسبة', value: 'ready' },
    { label: 'جاري التنفيذ', value: WORK_IN_PROGRESS },
    { label: 'خلصان', value: WORK_DONE },
    { label: 'اتحاسب', value: SECTION_SETTLED },
];

// Paid items get their own filter, so the filters never overlap. "جاهز للمحاسبة" is
// finished work not yet invoiced or settled - the items waiting for a billing decision.
const matchesFilter = (item, filter) => {
    if (filter === 'all') return true;
    if (filter === SECTION_SETTLED) return !!item.isPaid;
    if (filter === 'ready') return !item.isPaid && !item.invoiceId && getWorkStatus(item) === WORK_DONE;
    return !item.isPaid && getWorkStatus(item) === filter;
};

// Order inside every list: جاري first, then خلصان ولسه متحاسبش, then اتحاسب last.
const statusRank = (item) => (item.isPaid ? 2 : getWorkStatus(item) === WORK_IN_PROGRESS ? 0 : 1);

const getItemNet = (item) => Number(item.quantity) * Number(item.unitPrice) - Number(item.discount || 0);

const StatBox = ({ label, value, currency, tone = 'text-slate-800 dark:text-white' }) => (
    <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-slate-900/50 sm:p-4">
        <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 sm:text-sm">{label}</div>
        <div className={`tabular mt-1 truncate text-lg font-extrabold sm:text-2xl ${tone}`}>
            {value} {currency ? <span className="text-xs font-semibold sm:text-sm">{currency}</span> : null}
        </div>
    </div>
);

const WorkStatusButton = ({ item, onToggle }) =>
    getWorkStatus(item) === WORK_IN_PROGRESS ? (
        <button
            type="button"
            onClick={() => onToggle(item, WORK_DONE)}
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-amber-300 bg-amber-50 px-2 py-1 text-xs font-bold text-amber-700 transition-colors hover:bg-emerald-50 hover:text-emerald-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
            title="اضغط لما يخلص، هينتقل للمنتهية"
        >
            <Check size={13} /> جاري، خلص؟
        </button>
    ) : (
        <button
            type="button"
            onClick={() => onToggle(item, WORK_IN_PROGRESS)}
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-bold text-emerald-700 transition-colors hover:bg-amber-50 hover:text-amber-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
            title="إرجاعه لجاري التنفيذ"
        >
            <RotateCcw size={12} /> خلصان
        </button>
    );

const PaymentStateButton = ({ item, onToggle }) => {
    if (item.isPaid) {
        return (
            <button type="button" onClick={() => onToggle(item)} title="اضغط للتراجع عن الدفع" className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-sky-200 bg-sky-50 px-2 py-1 text-xs font-bold text-sky-700 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 dark:border-sky-800/50 dark:bg-sky-900/20 dark:text-sky-300">
                <CheckCircle size={13} /> اتحاسب
            </button>
        );
    }
    if (item.invoiceId) {
        return (
            <button type="button" onClick={() => onToggle(item)} title="اضغط لو العميل دفع البند ده" className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-1 text-xs font-bold text-indigo-700 transition-colors hover:bg-sky-50 hover:text-sky-700 dark:border-indigo-800/50 dark:bg-indigo-900/20 dark:text-indigo-400">
                <Receipt size={13} /> مفوتر، اتدفع؟
            </button>
        );
    }
    return (
        <button type="button" onClick={() => onToggle(item)} className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-500 transition-colors hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700">
            <Circle size={13} /> متحاسبش
        </button>
    );
};

const ItemActions = ({ item, onEdit, onDelete }) => (
        <div className="flex items-center gap-1.5">
            <button onClick={() => onEdit(item)} className="rounded-md bg-slate-100 p-1.5 text-slate-400 transition-colors hover:text-primary-500 dark:bg-slate-800" aria-label="تعديل البند">
                <Edit2 size={15} />
            </button>
            <button onClick={() => onDelete(item.id)} className="rounded-md bg-slate-100 p-1.5 text-slate-400 transition-colors hover:text-rose-500 dark:bg-slate-800" aria-label="حذف البند">
                <Trash2 size={15} />
            </button>
        </div>
    );

const ClientDetail = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const {
        clients,
        subClients,
        clientItems,
        addClientItem,
        updateClientItem,
        deleteClientItem,
        addInvoice,
        invoices,
        settings,
        addSubClient,
        updateSubClient,
        deleteSubClient,
        payments,
        setClientItemWorkStatus,
        setClientItemSettled,
        editClientItemEverywhere,
        deleteClientItemEverywhere,
        sections,
        addSection,
        updateInvoice,
        updateInvoiceItem,
    } = useData();

    const client = clients.find((item) => item.id === id);
    const currency = settings.currency;

    const clientSubClients = useMemo(
        () => subClients.filter((item) => item.clientId === id).sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ar')),
        [id, subClients]
    );
    const items = useMemo(
        () => clientItems.filter((item) => item.clientId === id).sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)),
        [clientItems, id]
    );

    // Invoices belonging to this client with computed financials (total, paid, remaining)
    const clientInvoices = useMemo(
        () =>
            invoices
                .filter((inv) => inv.clientId === id)
                .map((inv) => ({
                    ...inv,
                    financials: calculateInvoiceFinancials(inv, payments),
                    sections: calculateInvoiceSections(inv, payments),
                }))
                .sort((a, b) => (b.issueDate || b.createdAt || '').localeCompare(a.issueDate || a.createdAt || '')),
        [invoices, id, payments]
    );

    const [isItemModalOpen, setIsItemModalOpen] = useState(false);
    const [editingItem, setEditingItem] = useState(null);
    const [isSubClientModalOpen, setIsSubClientModalOpen] = useState(false);
    const [editingSubClient, setEditingSubClient] = useState(null);
    const [paymentInvoiceId, setPaymentInvoiceId] = useState(null);
    const [issueTarget, setIssueTarget] = useState(null); // { id: subClientId|null } when the picker is open
    const [issuePicked, setIssuePicked] = useState(() => new Set());
    const [showDueBreakdown, setShowDueBreakdown] = useState(false);
    const [itemFilter, setItemFilter] = useState('all');
    const [itemMonth, setItemMonth] = useState(null); // null = كل الشهور
    const [formData, setFormData] = useState({
        itemName: '',
        quantity: 1,
        unitPrice: '',
        discount: 0,
        isPaid: false,
        subClientId: ROOT_SUBCLIENT_VALUE,
        workStatus: WORK_DONE,
        plannedMonth: '',
        service: '',
    });
    const [subClientForm, setSubClientForm] = useState({
        name: '',
        address: '',
        notes: '',
    });

    if (!client) return <div className="p-8 text-center text-slate-500">العميل غير موجود.</div>;

    const getTargetLabel = (subClientId) => {
        if (!subClientId) return 'العميل الرئيسي';
        return clientSubClients.find((item) => item.id === subClientId)?.name || 'جهة تابعة';
    };

    const groupedTargets = [
        {
            id: null,
            name: 'العميل الرئيسي',
            hint: 'بنود مباشرة بدون مدرسة أو فرع',
        },
        ...clientSubClients.map((item) => ({
            id: item.id,
            name: item.name,
            hint: item.address || item.notes || 'جهة تابعة مستقلة',
        })),
    ].map((target) => {
        const pendingItems = items.filter((item) => (item.subClientId || null) === target.id && !item.isPaid && !item.invoiceId);
        const targetInvoices = clientInvoices.filter((invoice) => (invoice.subClientId || null) === target.id);

        return {
            ...target,
            pendingItems,
            pendingTotal: pendingItems.reduce((sum, item) => sum + getItemNet(item), 0),
            outstandingTotal: targetInvoices.reduce((sum, invoice) => sum + invoice.financials.remainingAmount, 0),
            invoiceCount: targetInvoices.length,
        };
    });

    const totalUnbilled = groupedTargets.reduce((sum, target) => sum + target.pendingTotal, 0);
    const totalInvoicedRemaining = clientInvoices.reduce((sum, invoice) => sum + invoice.financials.remainingAmount, 0);
    const totalPaid = clientInvoices.reduce((sum, invoice) => sum + invoice.financials.totalPaid, 0);

    const pendingItemsByStatus = (status) =>
        groupedTargets.flatMap((target) => target.pendingItems).filter((item) => getWorkStatus(item) === status);
    const workTotal = (status) =>
        clientInvoices.reduce((sum, invoice) => sum + invoice.sections[status].finalTotal, 0) +
        pendingItemsByStatus(status).reduce((sum, item) => sum + getItemNet(item), 0);

    // Done and paid: settled invoice lines, plus items paid directly without an invoice.
    const settledTotal =
        clientInvoices.reduce((sum, invoice) => sum + invoice.sections[SECTION_SETTLED].finalTotal, 0) +
        items.filter((item) => item.isPaid && !item.invoiceId).reduce((sum, item) => sum + getItemNet(item), 0);

    // Items grouped by work month, same basis as the monthly report: a finished item belongs
    // to the month it was COMPLETED (completedAt); an in-progress item to its creation month.
    const itemMonthKey = (item) => {
        if (getWorkStatus(item) === WORK_DONE) return monthOf(item.completedAt) || 'nodate';
        // An in-progress item with a planned month (شهر التسليم المتوقع) sits in that month.
        if (/^\d{4}-\d{2}$/.test(item.plannedMonth || '')) return item.plannedMonth;
        return monthOf(item.createdAt) || 'nodate';
    };
    const itemDisplayDate = (item) => {
        if (getWorkStatus(item) === WORK_DONE && monthOf(item.completedAt)) return item.completedAt;
        if (getWorkStatus(item) !== WORK_DONE && /^\d{4}-\d{2}$/.test(item.plannedMonth || '')) return `${item.plannedMonth}-01T12:00:00`;
        return item.createdAt;
    };
    const monthItems = itemMonth ? items.filter((item) => itemMonthKey(item) === itemMonth) : items;

    const visibleItems = monthItems.filter((item) => matchesFilter(item, itemFilter));
    const countItems = (filter) => monthItems.filter((item) => matchesFilter(item, filter)).length;

    // "كل الشهور" shows the items under month headers (newest first); a picked month shows one flat list.
    const visibleGroups = (() => {
        if (itemMonth) return [{ key: itemMonth, items: visibleItems }];
        const map = new Map();
        visibleItems.forEach((item) => {
            const key = itemMonthKey(item);
            if (!map.has(key)) map.set(key, []);
            map.get(key).push(item);
        });
        return [...map.entries()].map(([key, groupItems]) => ({ key, items: groupItems }));
    })();
    // R1: inside every month group - جاري first, then خلصان ولسه متحاسبش, اتحاسب last.
    // The sort is stable, so the existing newest-first order stays inside each status.
    visibleGroups.forEach((group) => group.items.sort((a, b) => statusRank(a) - statusRank(b)));

    const groupTotal = (groupItems) => groupItems.reduce((sum, item) => sum + getItemNet(item), 0);
    const groupLabel = (key) => (key === 'nodate' ? 'بدون تاريخ' : monthLabelAr(key));

    // اتحاسب items collapse by default so finished history does not crowd the list.
    // A picked filter (e.g. اتحاسب itself) always shows its matches expanded.
    const [paidOpen, setPaidOpen] = useState({});
    const splitGroup = (group) => {
        if (itemFilter !== 'all') return { openItems: group.items, paidItems: [] };
        return {
            openItems: group.items.filter((item) => !item.isPaid),
            paidItems: group.items.filter((item) => item.isPaid),
        };
    };
    const togglePaidGroup = (key) => setPaidOpen((current) => ({ ...current, [key]: !current[key] }));

    const renderMobileItem = (item) => (
        <div key={item.id} className="space-y-2.5 p-4">
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <p className="break-words text-sm font-bold leading-6 text-slate-800 dark:text-white">{item.itemName}</p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{getTargetLabel(item.subClientId)}</p>
                </div>
                <div className="tabular shrink-0 whitespace-nowrap text-left text-sm font-extrabold text-slate-800 dark:text-white">
                    {formatMoney(getItemNet(item))} <span className="text-xs font-semibold">{currency}</span>
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        {Number(item.quantity).toLocaleString('en-US')} × {formatMoney(item.unitPrice)}
                    </div>
                </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                    <WorkStatusButton item={item} onToggle={toggleWorkStatus} />
                    <PaymentStateButton item={item} onToggle={togglePaid} />
                </div>
                <ItemActions item={item} onEdit={openItemModal} onDelete={handleDeleteItem} />
            </div>
        </div>
    );

    const renderTableRow = (item) => (
        <tr key={item.id} className="transition-colors hover:bg-slate-50 dark:hover:bg-white/5">
            <td className="p-3">
                <p className="break-words font-bold leading-6 text-slate-800 dark:text-white">{item.itemName}</p>
                <div dir="ltr" className="tabular text-right text-xs text-slate-400">{itemDisplayDate(item) ? format(new Date(itemDisplayDate(item)), 'yyyy/MM/dd') : '-'}</div>
            </td>
            <td className="p-3">
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-primary-50 px-2.5 py-1 text-xs font-semibold text-primary-700 dark:bg-primary-500/10 dark:text-primary-300">
                    <GitBranch size={12} />
                    {getTargetLabel(item.subClientId)}
                </span>
            </td>
            <td className="tabular p-3 text-center text-slate-600 dark:text-slate-300">{Number(item.quantity).toLocaleString('en-US')}</td>
            <td className="tabular p-3 text-center text-slate-600 dark:text-slate-300">{formatMoney(item.unitPrice)}</td>
            <td className="tabular p-3 text-center text-emerald-600 dark:text-emerald-400">{Number(item.discount) > 0 ? formatMoney(item.discount) : '-'}</td>
            <td className="tabular whitespace-nowrap p-3 text-left font-bold">{formatMoney(getItemNet(item))} {currency}</td>
            <td className="p-3"><WorkStatusButton item={item} onToggle={toggleWorkStatus} /></td>
            <td className="p-3"><PaymentStateButton item={item} onToggle={togglePaid} /></td>
            <td className="p-3"><ItemActions item={item} onEdit={openItemModal} onDelete={handleDeleteItem} /></td>
        </tr>
    );

    const paymentInvoice = clientInvoices.find((invoice) => invoice.id === paymentInvoiceId);

    const subClientOptions = [
        { label: 'العميل الرئيسي', value: ROOT_SUBCLIENT_VALUE },
        ...clientSubClients.map((item) => ({ label: item.name, value: item.id })),
    ];

    const openItemModal = (item = null) => {
        if (item) {
            setEditingItem(item);
            setFormData({
                itemName: item.itemName || '',
                quantity: item.quantity || 1,
                unitPrice: item.unitPrice || '',
                discount: item.discount || 0,
                isPaid: !!item.isPaid,
                subClientId: item.subClientId || ROOT_SUBCLIENT_VALUE,
                workStatus: getWorkStatus(item),
                plannedMonth: item.plannedMonth || '',
                service: item.invoiceId ? itemSectionName(item) : (item.service || ''),
            });
        } else {
            setEditingItem(null);
            setFormData({
                itemName: '',
                quantity: 1,
                unitPrice: '',
                discount: 0,
                isPaid: false,
                subClientId: clientSubClients[0]?.id || ROOT_SUBCLIENT_VALUE,
                workStatus: WORK_DONE,
                plannedMonth: '',
                service: '',
            });
        }
        setIsItemModalOpen(true);
    };

    const openSubClientModal = (subClient = null) => {
        if (subClient) {
            setEditingSubClient(subClient);
            setSubClientForm({
                name: subClient.name || '',
                address: subClient.address || '',
                notes: subClient.notes || '',
            });
        } else {
            setEditingSubClient(null);
            setSubClientForm({
                name: '',
                address: '',
                notes: '',
            });
        }
        setIsSubClientModalOpen(true);
    };

    const itemSectionName = (item) => {
        const inv = invoices.find((entry) => entry.id === item?.invoiceId);
        const line = inv?.items?.find((l) => l.linkedItemId === item.id);
        const group = inv?.groups?.find((g) => g.id === line?.groupId);
        return group?.name || '';
    };

    const handleSaveItem = async (e) => {
        e.preventDefault();
        let resolvedService = (formData.service || '').replace(/\s+/g, ' ').trim();
        if (formData.service === '__new__') {
            resolvedService = (formData.newService || '').replace(/\s+/g, ' ').trim();
            if (!resolvedService) return;
            await addSection(resolvedService);
        }

        // An item on an invoice takes its section from that invoice's own groups; a new name
        // creates the group in THIS invoice only (nothing historical is reorganized). The
        // group change rides along with the line edit as ONE composed invoice write, so
        // the two can't clobber each other from the same pre-submit snapshot.
        let invoiceSectionExtras = null;
        if (editingItem?.invoiceId) {
            const inv = invoices.find((entry) => entry.id === editingItem.invoiceId);
            const lineIndex = inv?.items?.findIndex((line) => line.linkedItemId === editingItem.id);
            if (inv && lineIndex >= 0) {
                let groups = Array.isArray(inv.groups) ? [...inv.groups] : [];
                let groupId = null;
                let groupsChanged = false;
                if (resolvedService) {
                    const found = groups.find((group) => String(group.name || '').trim() === resolvedService);
                    if (found) groupId = found.id;
                    else {
                        groupId = `g${Date.now().toString(36)}`;
                        groups = [...groups, { id: groupId, name: resolvedService }];
                        groupsChanged = true;
                    }
                }
                invoiceSectionExtras = { groupId, ...(groupsChanged ? { groups } : {}) };
            }
        }
        const normalizedSubClientId = formData.subClientId === ROOT_SUBCLIENT_VALUE ? null : formData.subClientId;
        const itemPayload = {
            clientId: client.id,
            subClientId: normalizedSubClientId,
            itemName: formData.itemName,
            quantity: Number(formData.quantity) || 1,
            unitPrice: Number(formData.unitPrice) || 0,
            discount: Number(formData.discount) || 0,
            isPaid: formData.isPaid,
            invoiceId: editingItem ? editingItem.invoiceId : null,
            workStatus: formData.workStatus,
            plannedMonth: formData.plannedMonth || null,
            service: resolvedService || null,
        };

        if (editingItem?.invoiceId) {
            // On an invoice: the branch and paid state follow the invoice, the rest is changed on both.
            const { itemName, quantity, unitPrice, discount, workStatus, plannedMonth } = itemPayload;
            editClientItemEverywhere(editingItem.id, { itemName, quantity, unitPrice, discount, workStatus, plannedMonth }, invoiceSectionExtras || {});
        } else if (editingItem) updateClientItem(editingItem.id, itemPayload);
        else addClientItem(itemPayload);

        setIsItemModalOpen(false);
    };

    const handleSaveSubClient = (e) => {
        e.preventDefault();
        if (!subClientForm.name.trim()) return;

        const payload = {
            clientId: client.id,
            name: subClientForm.name.trim(),
            address: subClientForm.address.trim(),
            notes: subClientForm.notes.trim(),
        };

        if (editingSubClient) updateSubClient(editingSubClient.id, payload);
        else addSubClient(payload);

        setIsSubClientModalOpen(false);
    };

    const handleDeleteItem = (itemId) => {
        const item = items.find((entry) => entry.id === itemId);
        if (item?.invoiceId) {
            const invoiceNumber = invoices.find((invoice) => invoice.id === item.invoiceId)?.invoiceNumber || '';
            if (window.confirm(`البند ده على الفاتورة ${invoiceNumber}. حذفه هيشيله من الفاتورة كمان. متأكد؟`)) deleteClientItemEverywhere(itemId);
            return;
        }
        if (window.confirm('حذف هذا البند؟')) deleteClientItem(itemId);
    };

    const handleDeleteSubClient = (subClientId) => {
        const hasLinkedItems = items.some((item) => item.subClientId === subClientId);
        const hasLinkedInvoices = clientInvoices.some((invoice) => invoice.subClientId === subClientId);

        if (hasLinkedItems || hasLinkedInvoices) {
            alert('لا يمكن حذف الجهة التابعة لأنها مرتبطة ببنود أو فواتير حالية.');
            return;
        }

        if (window.confirm('حذف هذه الجهة التابعة؟')) {
            deleteSubClient(subClientId);
        }
    };

    const togglePaid = async (item) => {
        if (item.isPaid && !window.confirm(`تتراجع عن دفع «${item.itemName || 'البند'}»؟`)) return;
        const result = await setClientItemSettled(item.id, !item.isPaid);
        if (result?.reason === 'paid_by_payments') {
            alert('البند ده اتدفع ضمن دفعات بمبلغ على الفاتورة. افتح الفاتورة وتراجع عن الدفعة من سجل المحاسبة.');
        }
    };

    const toggleWorkStatus = (item, workStatus) => setClientItemWorkStatus(item.id, workStatus);

    const pendingForTarget = (subClientId) =>
        items.filter((item) => (item.subClientId || null) === subClientId && !item.isPaid && !item.invoiceId);

    // Opens the per-item picker: كل البنود الجاهزة متعلم عليها، وهو يشيل اللي مش عايزه.
    const openIssueModal = (subClientId = null) => {
        const pending = pendingForTarget(subClientId);
        if (pending.length === 0) {
            alert('لا توجد بنود غير مدفوعة لهذه الجهة لإصدار فاتورة.');
            return;
        }
        setIssuePicked(new Set(pending.map((item) => item.id)));
        setIssueTarget({ id: subClientId });
    };

    const issueInvoiceForTarget = async (subClientId = null, pickedIds = null) => {
        const targetItems = pendingForTarget(subClientId).filter(
            (item) => !pickedIds || pickedIds.includes(item.id)
        );

        if (targetItems.length === 0) {
            alert('اختار بند واحد على الأقل لإصدار الفاتورة.');
            return;
        }

        const invoiceId = crypto.randomUUID();
        const year = new Date().getFullYear();
        const prefix = `${settings.invoicePrefix || 'INV-'}${year}-`;
        // Based on the highest number used, because counting invoices repeats a number after a deletion.
        const lastNumber = invoices.reduce((highest, invoice) => {
            if (!(invoice.invoiceNumber || '').startsWith(prefix)) return highest;
            return Math.max(highest, parseInt(invoice.invoiceNumber.slice(prefix.length), 10) || 0);
        }, 0);
        const invNum = `${prefix}${String(lastNumber + 1).padStart(3, '0')}`;
        const totalDiscount = targetItems.reduce((sum, item) => sum + Number(item.discount), 0);

        const invoiceItems = targetItems.map((item) => ({
            itemName: item.itemName,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            linkedItemId: item.id,
            workStatus: getWorkStatus(item),
            ...(item.completedAt ? { completedAt: item.completedAt } : {}),
        }));

        const subClientNameSnapshot = subClientId ? getTargetLabel(subClientId) : '';

        await addInvoice({
            id: invoiceId,
            clientId: client.id,
            subClientId,
            subClientNameSnapshot,
            invoiceNumber: invNum,
            issueDate: new Date().toISOString().split('T')[0],
            dueDate: '',
            items: invoiceItems,
            discountType: 'fixed',
            discountValue: totalDiscount,
            taxRate: settings.defaultTaxRate || 0,
            additionalFees: 0,
            advancePayment: 0,
            createdAt: new Date().toISOString(),
        });

        await Promise.all(
            targetItems.map((item) => updateClientItem(item.id, { invoiceId }))
        );

        setIssueTarget(null);
        alert(`تم إصدار فاتورة مستقلة لجهة "${subClientId ? subClientNameSnapshot : 'العميل الرئيسي'}" بنجاح.`);
        navigate(`/invoices/${invoiceId}`);
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center gap-3">
                <button onClick={() => navigate('/clients')} className="text-slate-500 hover:text-slate-800 dark:hover:text-white transition-colors" aria-label="عودة للعملاء">
                    <ArrowRight size={20} />
                </button>
                <h2 className="text-xl font-bold sm:text-2xl">ملف العميل المالي</h2>
            </div>

            <GlassCard className="space-y-5 p-4 hover:translate-y-0 sm:p-6">
                <div className="flex items-center gap-4">
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-primary-100 text-2xl font-extrabold text-primary-600 dark:bg-primary-900/30 dark:text-primary-400 sm:h-16 sm:w-16 sm:text-3xl">
                        {client.name.charAt(0)}
                    </div>
                    <div className="min-w-0">
                        <h3 className="break-words text-lg font-extrabold text-slate-800 dark:text-white sm:text-xl">{client.name}</h3>
                        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-500 dark:text-slate-400">
                            {client.companyBrand ? <span className="flex items-center gap-1"><Building size={14} /> {client.companyBrand}</span> : null}
                            <span className="flex items-center gap-1"><Phone size={14} /> <span dir="ltr">{client.phone || '-'}</span></span>
                            {client.email ? <span className="flex items-center gap-1"><Mail size={14} /> {client.email}</span> : null}
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-5 sm:gap-3">
                    <button type="button" onClick={() => setShowDueBreakdown(true)} title="اضغط لمعرفة الرقم ده جاي منين" className="text-right transition-transform hover:scale-[1.03] active:scale-95">
                        <StatBox label="المتبقي عليه" value={formatMoney(totalInvoicedRemaining + totalUnbilled)} currency={currency} tone="text-rose-600 dark:text-rose-400" />
                    </button>
                    <StatBox label="إجمالي المدفوع" value={formatMoney(totalPaid)} currency={currency} tone="text-emerald-600 dark:text-emerald-400" />
                    <StatBox label="توتال الخلصان" value={formatMoney(workTotal(WORK_DONE))} currency={currency} />
                    <StatBox label="توتال الجاري" value={formatMoney(workTotal(WORK_IN_PROGRESS))} currency={currency} tone="text-amber-600 dark:text-amber-400" />
                    <div className="col-span-2 lg:col-span-1">
                        <StatBox label="خلصان واتدفع" value={formatMoney(settledTotal)} currency={currency} tone="text-sky-600 dark:text-sky-400" />
                    </div>
                </div>
            </GlassCard>

            <GlassCard className="overflow-hidden p-0 hover:translate-y-0">
                <div className="flex items-center justify-between gap-3 border-b border-slate-200 p-4 dark:border-white/10">
                    <h3 className="flex items-center gap-2 font-bold"><Receipt size={18} className="text-primary-500" /> فواتير العميل <span className="tabular text-xs text-slate-400">({clientInvoices.length})</span></h3>
                    <button onClick={() => navigate('/invoices')} className="text-sm font-bold text-primary-500 hover:underline">عرض كل الفواتير</button>
                </div>

                {clientInvoices.length === 0 ? (
                    <div className="p-8 text-center text-slate-500">لا توجد فواتير مسجلة لهذا العميل.</div>
                ) : (
                    <div className="divide-y divide-slate-100 dark:divide-white/5">
                        {clientInvoices.map((inv) => {
                            const fin = inv.financials;
                            const inProgressCount = inv.sections[WORK_IN_PROGRESS].entries.length;
                            return (
                                <div key={inv.id} className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
                                    <button onClick={() => navigate(`/invoices/${inv.id}`)} className="min-w-0 flex-1 text-right">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span dir="ltr" className="tabular font-bold text-slate-800 hover:text-primary-500 dark:text-white">{inv.invoiceNumber || '—'}</span>
                                            <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${invoiceStatusStyles[fin.status]}`}>{invoiceStatusLabels[fin.status]}</span>
                                            {inProgressCount > 0 ? (
                                                <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-300">{inProgressCount} جاري التنفيذ</span>
                                            ) : null}
                                        </div>
                                        <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                                            <span dir="ltr" className="tabular inline-block">{inv.issueDate || '-'}</span>
                                            {inv.subClientNameSnapshot ? ` • ${inv.subClientNameSnapshot}` : ''}
                                        </div>
                                    </button>

                                    <div className="flex items-center justify-between gap-4 lg:justify-end">
                                        <div className="grid grid-cols-3 gap-x-4 text-left">
                                            {[
                                                { label: 'الإجمالي', value: fin.finalTotal, tone: 'text-slate-800 dark:text-white' },
                                                { label: 'مدفوع', value: fin.totalPaid, tone: 'text-emerald-600 dark:text-emerald-400' },
                                                { label: 'متبقي', value: fin.remainingAmount, tone: fin.remainingAmount > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400' },
                                            ].map((figure) => (
                                                <div key={figure.label} className="lg:w-20">
                                                    <div className="text-xs text-slate-500 dark:text-slate-400">{figure.label}</div>
                                                    <div className={`tabular whitespace-nowrap text-sm font-extrabold ${figure.tone}`}>{formatMoney(figure.value)}</div>
                                                </div>
                                            ))}
                                        </div>
                                        {fin.remainingAmount > 0 ? (
                                            <button onClick={() => setPaymentInvoiceId(inv.id)} className="action-pill shrink-0 rounded-xl">
                                                <Wallet size={14} /> محاسبة
                                            </button>
                                        ) : null}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </GlassCard>

            <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h3 className="text-lg font-bold">بنود وخدمات العميل</h3>
                        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">حدد كل بند منتهي ولا جاري التنفيذ، ولما العميل يدفع بند اضغط «اتدفع؟» يتنقل لتم المحاسبة عليه.</p>
                    </div>
                    <Button onClick={() => openItemModal()} variant="secondary"><Plus size={16} /> إضافة بند جديد</Button>
                </div>

                <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
                    {itemFilters.map((filter) => (
                        <button
                            key={filter.value}
                            type="button"
                            onClick={() => setItemFilter(filter.value)}
                            className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-all active:scale-95 ${
                                itemFilter === filter.value
                                    ? 'border-primary-600 bg-primary-600 text-white shadow-sm shadow-primary-500/30'
                                    : 'border-slate-200/80 bg-white/80 text-slate-600 hover:bg-slate-100 dark:border-white/10 dark:bg-slate-900/60 dark:text-slate-300 dark:hover:bg-white/5'
                            }`}
                        >
                            {filter.label} <span className="tabular">({countItems(filter.value)})</span>
                        </button>
                    ))}
                </div>

                <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white/80 px-2 py-1 dark:border-white/10 dark:bg-slate-900/60">
                    <button type="button" onClick={() => setItemMonth(shiftMonth(itemMonth || currentMonth(), 1))} className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-white/5 active:scale-90" aria-label="الشهر التالي">
                        <ChevronLeft size={16} />
                    </button>
                    <button type="button" onClick={() => setItemMonth(null)} className="text-sm font-black text-slate-800 dark:text-white active:scale-95">
                        {itemMonth ? monthLabelAr(itemMonth) : 'كل الشهور'}
                    </button>
                    <button type="button" onClick={() => setItemMonth(shiftMonth(itemMonth || currentMonth(), -1))} className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-white/5 active:scale-90" aria-label="الشهر السابق">
                        <ChevronRight size={16} />
                    </button>
                </div>

                <GlassCard className="overflow-hidden p-0 hover:translate-y-0">
                    {visibleItems.length === 0 ? (
                        <div className="p-8 text-center text-slate-500">{itemMonth ? 'لا يوجد بنود في الشهر ده.' : 'لا يوجد بنود هنا.'}</div>
                    ) : (
                        <>
                            {/* Phones: one card per item */}
                            <div className="divide-y divide-slate-100 dark:divide-white/5 lg:hidden">
                                {visibleGroups.map((group) => {
                                    const { openItems, paidItems } = splitGroup(group);
                                    const isPaidOpen = !!paidOpen[group.key];
                                    return (
                                    <React.Fragment key={group.key}>
                                        {!itemMonth && (
                                            <div className="flex items-center justify-between bg-slate-50 px-4 py-2 text-xs font-bold text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
                                                <span>{groupLabel(group.key)}</span>
                                                <span className="tabular">{group.items.length} بند · {formatMoney(groupTotal(group.items))} {currency}</span>
                                            </div>
                                        )}
                                        {openItems.map(renderMobileItem)}
                                        {paidItems.length > 0 && (
                                            <button type="button" onClick={() => togglePaidGroup(group.key)} className="flex w-full items-center justify-between bg-sky-50/60 px-4 py-2 text-xs font-bold text-sky-700 transition-colors hover:bg-sky-100/70 dark:bg-sky-500/10 dark:text-sky-300 dark:hover:bg-sky-500/20">
                                                <span>اتحاسب — {paidItems.length} بند · {formatMoney(groupTotal(paidItems))} {currency}</span>
                                                <span>{isPaidOpen ? 'إخفاء' : 'عرض'}</span>
                                            </button>
                                        )}
                                        {isPaidOpen && <div className="opacity-75">{paidItems.map(renderMobileItem)}</div>}
                                    </React.Fragment>
                                    );
                                })}
                            </div>

                            {/* Larger screens: aligned table */}
                            <div className="hidden lg:block">
                                <table className="w-full text-right text-sm">
                                    <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-white/10 dark:bg-slate-800/50 dark:text-slate-400">
                                        <tr>
                                            <th className="p-3 font-semibold">البند / الخدمة</th>
                                            <th className="p-3 font-semibold">الجهة</th>
                                            <th className="p-3 text-center font-semibold">الكمية</th>
                                            <th className="p-3 text-center font-semibold">السعر</th>
                                            <th className="p-3 text-center font-semibold">الخصم</th>
                                            <th className="p-3 text-left font-semibold">الصافي</th>
                                            <th className="p-3 font-semibold">التنفيذ</th>
                                            <th className="p-3 font-semibold">الدفع</th>
                                            <th className="w-20 p-3" />
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                                        {visibleGroups.map((group) => {
                                            const { openItems, paidItems } = splitGroup(group);
                                            const isPaidOpen = !!paidOpen[group.key];
                                            return (
                                            <React.Fragment key={group.key}>
                                                {!itemMonth && (
                                                    <tr className="bg-slate-50 dark:bg-slate-800/60">
                                                        <td colSpan={9} className="px-3 py-2 text-xs font-bold text-slate-500 dark:text-slate-400">
                                                            {groupLabel(group.key)} <span className="tabular font-semibold">— {group.items.length} بند · {formatMoney(groupTotal(group.items))} {currency}</span>
                                                        </td>
                                                    </tr>
                                                )}
                                                {openItems.map(renderTableRow)}
                                                {paidItems.length > 0 && (
                                                    <tr className="bg-sky-50/60 dark:bg-sky-500/10">
                                                        <td colSpan={9} className="p-0">
                                                            <button type="button" onClick={() => togglePaidGroup(group.key)} className="flex w-full items-center justify-between px-3 py-2 text-xs font-bold text-sky-700 transition-colors hover:bg-sky-100/70 dark:text-sky-300 dark:hover:bg-sky-500/20">
                                                                <span>اتحاسب — {paidItems.length} بند · {formatMoney(groupTotal(paidItems))} {currency}</span>
                                                                <span>{isPaidOpen ? 'إخفاء' : 'عرض'}</span>
                                                            </button>
                                                        </td>
                                                    </tr>
                                                )}
                                                {isPaidOpen && paidItems.map(renderTableRow)}
                                            </React.Fragment>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        </>
                    )}
                </GlassCard>
            </section>

            <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h3 className="text-lg font-bold">الجهات التابعة والفوترة</h3>
                        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">أضف كل مدرسة أو فرع كجهة مستقلة، وأصدر فاتورة للبنود الجاهزة.</p>
                    </div>
                    <Button onClick={() => openSubClientModal()} variant="secondary">
                        <Plus size={16} /> إضافة جهة تابعة
                    </Button>
                </div>

                <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                    {groupedTargets.map((target) => (
                        <GlassCard key={target.id || 'root'} className="space-y-4 p-4 hover:translate-y-0 sm:p-5">
                            <div className="flex items-start justify-between gap-4">
                                <div className="flex min-w-0 items-center gap-2.5">
                                    <div className="icon-badge shrink-0">
                                        <GitBranch size={18} />
                                    </div>
                                    <div className="min-w-0">
                                        <h4 className="break-words font-bold text-slate-800 dark:text-white">{target.name}</h4>
                                        <p className="break-words text-sm text-slate-500 dark:text-slate-400">{target.hint}</p>
                                    </div>
                                </div>

                                {target.id ? (
                                    <div className="flex shrink-0 items-center gap-2">
                                        <button onClick={() => openSubClientModal(clientSubClients.find((item) => item.id === target.id))} className="action-pill rounded-xl p-2" aria-label="تعديل الجهة">
                                            <Edit2 size={16} />
                                        </button>
                                        <button onClick={() => handleDeleteSubClient(target.id)} className="action-pill rounded-xl p-2 hover:text-rose-500" aria-label="حذف الجهة">
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                ) : null}
                            </div>

                            <div className="grid grid-cols-3 gap-2 text-center sm:gap-3">
                                <div className="rounded-xl border border-slate-200 bg-slate-50 px-2 py-2.5 dark:border-white/10 dark:bg-white/5">
                                    <div className="text-xs text-slate-500 dark:text-slate-400">بنود معلقة</div>
                                    <div className="tabular mt-1 font-bold text-slate-800 dark:text-white">{target.pendingItems.length}</div>
                                </div>
                                <div className="rounded-xl border border-slate-200 bg-slate-50 px-2 py-2.5 dark:border-white/10 dark:bg-white/5">
                                    <div className="text-xs text-slate-500 dark:text-slate-400">فواتير</div>
                                    <div className="tabular mt-1 font-bold text-slate-800 dark:text-white">{target.invoiceCount}</div>
                                </div>
                                <div className="rounded-xl border border-slate-200 bg-slate-50 px-2 py-2.5 dark:border-white/10 dark:bg-white/5">
                                    <div className="text-xs text-slate-500 dark:text-slate-400">رصيد قائم</div>
                                    <div className="tabular mt-1 truncate font-bold text-rose-600 dark:text-rose-400">{formatMoney(target.outstandingTotal)}</div>
                                </div>
                            </div>

                            <div className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-primary-200 bg-primary-50/80 px-4 py-3 dark:border-primary-500/20 dark:bg-primary-500/5">
                                <div className="min-w-0">
                                    <div className="text-xs text-slate-500 dark:text-slate-400">بنود لسه مفوترةش</div>
                                    <div className="tabular mt-1 truncate font-bold text-primary-600 dark:text-primary-300">
                                        {formatMoney(target.pendingTotal)} {currency}
                                    </div>
                                </div>
                                <Button onClick={() => openIssueModal(target.id)} disabled={target.pendingItems.length === 0} className="shrink-0 disabled:opacity-50">
                                    <Receipt size={16} /> إصدار فاتورة
                                </Button>
                            </div>
                        </GlassCard>
                    ))}
                </div>
            </section>

            <Modal isOpen={isSubClientModalOpen} onClose={() => setIsSubClientModalOpen(false)} title={editingSubClient ? 'تعديل الجهة التابعة' : 'إضافة جهة تابعة'}>
                <form onSubmit={handleSaveSubClient} className="space-y-4">
                    <Input label="اسم الجهة *" required value={subClientForm.name} onChange={(e) => setSubClientForm({ ...subClientForm, name: e.target.value })} placeholder="مثال: مدرسة الأمل" />
                    <Input label="العنوان أو الوصف" value={subClientForm.address} onChange={(e) => setSubClientForm({ ...subClientForm, address: e.target.value })} placeholder="مثال: فرع مدينة نصر" />
                    <Input label="ملاحظات" as="textarea" rows="3" value={subClientForm.notes} onChange={(e) => setSubClientForm({ ...subClientForm, notes: e.target.value })} placeholder="أي تفاصيل إضافية عن هذه الجهة" />

                    <div className="pt-4 flex justify-end gap-3">
                        <Button type="button" variant="ghost" onClick={() => setIsSubClientModalOpen(false)}>إلغاء</Button>
                        <Button type="submit">{editingSubClient ? 'تحديث الجهة' : 'إضافة الجهة'}</Button>
                    </div>
                </form>
            </Modal>

            <Modal isOpen={isItemModalOpen} onClose={() => setIsItemModalOpen(false)} title={editingItem ? 'تعديل البند' : 'إضافة بند للعميل'}>
                <form onSubmit={handleSaveItem} className="space-y-4">
                    <Input label="اسم البند / الخدمة" required value={formData.itemName} onChange={(e) => setFormData({ ...formData, itemName: e.target.value })} placeholder="مثال: تصميم مطبوعات شهرية" />

                    {editingItem?.invoiceId ? (
                        <p className="rounded-xl bg-indigo-50 px-3 py-2 text-xs leading-5 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300">
                            البند ده على فاتورة، فأي تعديل هنا هيتعدل في الفاتورة كمان.
                        </p>
                    ) : null}

                    <div className="grid grid-cols-2 gap-4">
                        <Select label="الجهة التابعة" options={subClientOptions} value={formData.subClientId} disabled={!!editingItem?.invoiceId} onChange={(e) => setFormData({ ...formData, subClientId: e.target.value })} />
                        <Select label="حالة التنفيذ" options={workStatusOptions} value={formData.workStatus} onChange={(e) => setFormData({ ...formData, workStatus: e.target.value })} />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <Input label="شهر التسليم المتوقع (اختياري)" type="month" value={formData.plannedMonth || ''} onChange={(e) => setFormData({ ...formData, plannedMonth: e.target.value })} />
                        <Select
                            label="القسم (اختياري)"
                            options={[
                                { label: 'بدون قسم', value: '' },
                                ...[...new Set([
                                    ...(editingItem?.invoiceId
                                        ? (invoices.find((entry) => entry.id === editingItem.invoiceId)?.groups || []).map((group) => group.name)
                                        : []),
                                    ...sections.map((s) => s.name),
                                ].filter(Boolean))].map((name) => ({ label: name, value: name })),
                                { label: '➕ قسم جديد...', value: '__new__' },
                            ]}
                            value={formData.service || ''}
                            onChange={(e) => setFormData({ ...formData, service: e.target.value, newService: '' })}
                        />
                    </div>

                    {formData.service === '__new__' && (
                        <Input label="اسم القسم الجديد" placeholder="مثال: مونتاج" required value={formData.newService || ''} onChange={(e) => setFormData({ ...formData, newService: e.target.value })} />
                    )}

                    <div className="grid grid-cols-2 gap-4">
                        <Input label="سعر الوحدة" type="number" step="any" required value={formData.unitPrice || ''} onChange={(e) => setFormData({ ...formData, unitPrice: e.target.value })} />
                        <Input label="الكمية" type="number" step="any" min="0" required value={formData.quantity || ''} onChange={(e) => setFormData({ ...formData, quantity: e.target.value })} />
                    </div>

                    <Input label="قيمة الخصم الثابت على البند" type="number" step="any" value={formData.discount || ''} onChange={(e) => setFormData({ ...formData, discount: e.target.value })} />

                    <div className={`flex items-center gap-2 pt-2 ${editingItem?.invoiceId ? 'hidden' : ''}`}>
                        <input type="checkbox" id="isPaid" className="w-4 h-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500" checked={formData.isPaid} onChange={(e) => setFormData({ ...formData, isPaid: e.target.checked })} />
                        <label htmlFor="isPaid" className="text-sm font-medium text-slate-700 dark:text-slate-300">تم استلام قيمة هذا البند مباشرة ولا يحتاج إضافته لفاتورة</label>
                    </div>

                    <div className="pt-4 flex justify-end gap-3">
                        <Button type="button" variant="ghost" onClick={() => setIsItemModalOpen(false)}>إلغاء</Button>
                        <Button type="submit">{editingItem ? 'تحديث البند' : 'إضافة البند'}</Button>
                    </div>
                </form>
            </Modal>

            {/* منين جاي رقم «المتبقي عليه»: فواتير عليها متبقي + بنود لسه مفوترةش (مجموعتان منفصلتان، لا تداخل) */}
            <Modal isOpen={showDueBreakdown} onClose={() => setShowDueBreakdown(false)} title="المتبقي عليه — التفصيل">
                <div className="space-y-4">
                    <div className="rounded-xl border border-indigo-200 dark:border-indigo-500/20">
                        <div className="flex items-center justify-between border-b border-indigo-100 px-3 py-2 text-sm font-bold text-indigo-700 dark:border-indigo-500/10 dark:text-indigo-300">
                            <span>فواتير عليها متبقي</span>
                            <span className="tabular">{formatMoney(totalInvoicedRemaining)} {currency}</span>
                        </div>
                        {clientInvoices.filter((invoice) => invoice.financials.remainingAmount > 0).length === 0 ? (
                            <p className="px-3 py-3 text-sm text-slate-500">مفيش فواتير عليها متبقي.</p>
                        ) : (
                            clientInvoices.filter((invoice) => invoice.financials.remainingAmount > 0).map((invoice) => (
                                <button key={invoice.id} type="button" onClick={() => { setShowDueBreakdown(false); navigate(`/invoices/${invoice.id}`); }} className="flex w-full items-center justify-between px-3 py-2 text-sm transition-colors hover:bg-slate-50 dark:hover:bg-white/5">
                                    <span className="font-semibold text-slate-700 dark:text-slate-200">{invoice.invoiceNumber} · {getTargetLabel(invoice.subClientId)}</span>
                                    <span className="tabular font-bold text-slate-700 dark:text-slate-200">{formatMoney(invoice.financials.remainingAmount)} {currency}</span>
                                </button>
                            ))
                        )}
                    </div>
                    <div className="rounded-xl border border-amber-200 dark:border-amber-500/20">
                        <div className="flex items-center justify-between border-b border-amber-100 px-3 py-2 text-sm font-bold text-amber-700 dark:border-amber-500/10 dark:text-amber-300">
                            <span>بنود لسه مفوترةش</span>
                            <span className="tabular">{formatMoney(totalUnbilled)} {currency}</span>
                        </div>
                        {groupedTargets.flatMap((target) => target.pendingItems).length === 0 ? (
                            <p className="px-3 py-3 text-sm text-slate-500">مفيش بنود منتظرة الفوترة.</p>
                        ) : (
                            groupedTargets.flatMap((target) => target.pendingItems).map((item) => (
                                <div key={item.id} className="flex items-center justify-between px-3 py-2 text-sm">
                                    <span className="min-w-0 break-words font-semibold text-slate-700 dark:text-slate-200">{item.itemName} · {getTargetLabel(item.subClientId)}</span>
                                    <span className="tabular shrink-0 font-bold text-slate-700 dark:text-slate-200">{formatMoney(getItemNet(item))} {currency}</span>
                                </div>
                            ))
                        )}
                    </div>
                    <p className="text-xs leading-5 text-slate-400">المجموعتان منفصلتان تمامًا: البند المفوتر يظهر ضمن الفاتورة فقط، والبند غير المفوتر يظهر في القائمة الثانية فقط.</p>
                </div>
            </Modal>

            {/* إصدار فاتورة ببنود مختارة: اختيار بند بند بدل أخذ كل الجاهز */}
            {issueTarget ? (
                <Modal isOpen onClose={() => setIssueTarget(null)} title={`إصدار فاتورة — ${getTargetLabel(issueTarget.id)}`}>
                    <div className="space-y-4">
                        <p className="rounded-xl bg-primary-50 px-3 py-2.5 text-sm leading-6 text-primary-800 dark:bg-primary-500/10 dark:text-primary-200">
                            اختار البنود اللي تظهر في الفاتورة دي بس. اللي هتسيبه بره يفضل منتظر لحد ما تفوتره بعدين.
                        </p>
                        <div className="max-h-[45vh] space-y-1 overflow-y-auto rounded-xl border border-slate-200 dark:border-white/10">
                            <button
                                type="button"
                                onClick={() => {
                                    const pending = pendingForTarget(issueTarget.id);
                                    setIssuePicked((current) => (current.size === pending.length ? new Set() : new Set(pending.map((item) => item.id))));
                                }}
                                className="flex w-full items-center justify-between gap-2 border-b border-slate-100 px-3 py-2 text-sm font-bold dark:border-white/5"
                            >
                                <span className="flex items-center gap-2">
                                    {issuePicked.size === pendingForTarget(issueTarget.id).length ? <CheckSquare size={16} className="text-primary-600" /> : <Square size={16} className="text-slate-400" />}
                                    كل البنود غير المفوترة ({pendingForTarget(issueTarget.id).length})
                                </span>
                                <span className="text-xs font-semibold text-primary-600">اختيار / إلغاء الكل</span>
                            </button>
                            {pendingForTarget(issueTarget.id).map((item) => {
                                const isPicked = issuePicked.has(item.id);
                                return (
                                    <label key={item.id} className={`flex cursor-pointer items-start justify-between gap-3 px-3 py-2.5 text-sm transition-colors ${isPicked ? 'bg-primary-50 dark:bg-primary-500/10' : 'hover:bg-slate-50 dark:hover:bg-white/5'}`}>
                                        <span className="flex min-w-0 items-start gap-2">
                                            <input
                                                type="checkbox"
                                                className="mt-1 h-4 w-4 shrink-0 rounded border-slate-300 text-primary-600"
                                                checked={isPicked}
                                                onChange={() =>
                                                    setIssuePicked((current) => {
                                                        const next = new Set(current);
                                                        if (next.has(item.id)) next.delete(item.id);
                                                        else next.add(item.id);
                                                        return next;
                                                    })
                                                }
                                            />
                                            <span className="min-w-0 break-words font-semibold leading-6 text-slate-800 dark:text-white">
                                                {item.itemName}
                                                <span className={`mr-2 inline-block rounded-full px-2 py-0.5 text-[11px] font-bold ${getWorkStatus(item) === WORK_IN_PROGRESS ? 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300' : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'}`}>
                                                    {getWorkStatus(item) === WORK_IN_PROGRESS ? 'جاري التنفيذ' : 'خلصان'}
                                                </span>
                                            </span>
                                        </span>
                                        <span className="tabular shrink-0 whitespace-nowrap font-bold text-slate-700 dark:text-slate-200">{formatMoney(getItemNet(item))} {currency}</span>
                                    </label>
                                );
                            })}
                        </div>
                        <div className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5 text-sm dark:border-white/10">
                            <span className="text-slate-500 dark:text-slate-400">إجمالي المختار</span>
                            <span className="tabular font-extrabold text-slate-800 dark:text-white">
                                {formatMoney(pendingForTarget(issueTarget.id).filter((item) => issuePicked.has(item.id)).reduce((sum, item) => sum + getItemNet(item), 0))} {currency}
                            </span>
                        </div>
                        <div className="flex justify-end gap-3">
                            <Button type="button" variant="ghost" onClick={() => setIssueTarget(null)}>إلغاء</Button>
                            <Button type="button" disabled={issuePicked.size === 0} className="disabled:opacity-50" onClick={() => issueInvoiceForTarget(issueTarget.id, [...issuePicked])}>
                                <Receipt size={16} /> إصدار الفاتورة ({issuePicked.size})
                            </Button>
                        </div>
                    </div>
                </Modal>
            ) : null}

            {paymentInvoice ? (
                <SettleItemsModal
                    invoice={paymentInvoice}
                    fin={paymentInvoice.financials}
                    sections={paymentInvoice.sections}
                    isOpen
                    onClose={() => setPaymentInvoiceId(null)}
                />
            ) : null}
        </div>
    );
};

export default ClientDetail;


