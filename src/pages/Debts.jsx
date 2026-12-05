import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUpLeft, BanknoteArrowDown, BanknoteArrowUp, Calendar, Edit2, FileText, HandCoins, Plus, Trash2, UserRound, CheckCircle2, AlertCircle } from 'lucide-react';
import { useData } from '../context/DataContext';
import { calculateClientOutstanding, formatMoney, getDebtFigures } from '../utils/calculations';
import { GlassCard } from '../components/ui/GlassCard';
import { Button } from '../components/ui/Button';
import { Input, Select } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import DebtDocumentModal from '../components/debts/DebtDocumentModal';
import DebtPaymentsModal from '../components/debts/DebtPaymentsModal';

const PaymentsButton = ({ onClick }) => (
    <button
        type="button"
        onClick={onClick}
        className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-700 active:scale-90 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
        aria-label="دفعات المديونية"
    >
        <HandCoins size={13} /> <span className="hidden sm:inline">دفعة</span>
    </button>
);

// The amount still owed, with "X paid of Y" under it once payments were recorded.
const DebtAmount = ({ debt, currency, tone }) => {
    const figures = getDebtFigures(debt);
    return (
        <div className="text-left">
            <p className={`text-xs sm:text-sm font-black ${figures.isPaid ? 'text-emerald-500' : tone}`}>
                {formatMoney(figures.isPaid ? figures.amount : figures.remaining)} {currency}
            </p>
            {figures.paid > 0 && !figures.isPaid ? (
                <p className="tabular text-[10px] text-slate-400">اتدفع {formatMoney(figures.paid)} من {formatMoney(figures.amount)}</p>
            ) : null}
            {figures.isPaid ? <span className="text-[9px] font-bold px-1.5 rounded-md bg-emerald-500/10 text-emerald-500">مسددة</span> : null}
        </div>
    );
};

const DocumentButton = ({ onClick }) => (
    <button
        type="button"
        onClick={onClick}
        className="inline-flex items-center gap-1 rounded-lg border border-primary-200 bg-primary-50 px-2 py-1 text-[11px] font-bold text-primary-700 active:scale-90 dark:border-primary-500/30 dark:bg-primary-500/10 dark:text-primary-300"
        aria-label="فاتورة المديونية"
    >
        <FileText size={13} /> <span className="hidden sm:inline">فاتورة</span>
    </button>
);

const debtTypeOptions = [
    { label: 'مديون عليا (التزام)', value: 'payable' },
    { label: 'مديون ليا (مستحق)', value: 'receivable' },
];

const statusOptions = [
    { label: 'مفتوحة (غير مسددة)', value: 'open' },
    { label: 'مسددة بالكامل', value: 'paid' },
];

const Debts = () => {
    const navigate = useNavigate();
    const { clients, invoices, clientItems, payments, debts, addDebt, updateDebt, deleteDebt, settings } = useData();
    const [activeTab, setActiveTab] = useState('all'); // 'all' | 'receivable' | 'payable'
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingDebt, setEditingDebt] = useState(null);
    const [documentDebt, setDocumentDebt] = useState(null);
    const [paymentsDebtId, setPaymentsDebtId] = useState(null);
    const [formData, setFormData] = useState({
        partyName: '',
        clientId: '',
        amount: '',
        dueDate: '',
        type: 'payable',
        status: 'open',
        notes: '',
    });

    const receivables = useMemo(
        () =>
            clients
                .map((client) => {
                    const invoiceOutstanding = calculateClientOutstanding(client.id, { invoices, clientItems, payments }).total;
                    const manualForClient = debts
                        .filter(d => d.type === 'receivable' && d.clientId === client.id)
                        .reduce((s, d) => s + getDebtFigures(d).remaining, 0);
                    return {
                        ...client,
                        outstanding: invoiceOutstanding + manualForClient,
                        manualReceivable: manualForClient,
                    };
                })
                .filter((client) => client.outstanding > 0)
                .sort((a, b) => b.outstanding - a.outstanding),
        [clientItems, clients, invoices, payments, debts]
    );

    const isOpenDebt = (debt) => !getDebtFigures(debt).isPaid;
    const manualDebts = useMemo(
        () =>
            [...debts].sort((a, b) => {
                const aOpen = !getDebtFigures(a).isPaid;
                const bOpen = !getDebtFigures(b).isPaid;
                return aOpen === bOpen ? (b.updatedAt || '').localeCompare(a.updatedAt || '') : aOpen ? -1 : 1;
            }),
        [debts]
    );

    const payableOpen = manualDebts.filter((debt) => debt.type === 'payable' && isOpenDebt(debt));
    // Receivables tied to a client are already counted in that client's row above.
    const receivableManualOpen = manualDebts.filter((debt) => debt.type === 'receivable' && isOpenDebt(debt));
    const receivableManualUnlinked = receivableManualOpen.filter((debt) => !clients.some((client) => client.id === debt.clientId));

    const totalReceivable = receivables.reduce((sum, item) => sum + item.outstanding, 0) + receivableManualUnlinked.reduce((sum, item) => sum + getDebtFigures(item).remaining, 0);
    const totalPayable = payableOpen.reduce((sum, item) => sum + getDebtFigures(item).remaining, 0);
    const netReceivable = totalReceivable - totalPayable;

    const openModal = (debt = null) => {
        if (debt) {
            setEditingDebt(debt);
            setFormData({
                partyName: debt.partyName || '',
                clientId: debt.clientId || '',
                amount: debt.amount || '',
                dueDate: debt.dueDate || '',
                type: debt.type || 'payable',
                status: debt.status || 'open',
                notes: debt.notes || '',
            });
        } else {
            setEditingDebt(null);
            setFormData({
                partyName: '',
                clientId: '',
                amount: '',
                dueDate: '',
                type: 'payable',
                status: 'open',
                notes: '',
            });
        }
        setIsModalOpen(true);
    };

    const handleSave = (e) => {
        e.preventDefault();
        const payload = {
            partyName: formData.partyName.trim(),
            clientId: formData.clientId || '',
            amount: Number(formData.amount) || 0,
            dueDate: formData.dueDate,
            type: formData.type,
            status: formData.status,
            notes: formData.notes.trim(),
        };
        // Recorded payments decide the status, unless it is marked paid by hand.
        if (editingDebt?.payments?.length && formData.status !== 'paid') {
            payload.status = getDebtFigures({ ...payload, payments: editingDebt.payments }).isPaid ? 'paid' : 'open';
        }

        if (!payload.partyName || !payload.amount) return;

        if (editingDebt) {
            updateDebt(editingDebt.id, payload);
        } else {
            addDebt(payload);
        }
        setIsModalOpen(false);
    };

    const handleDelete = (id) => {
        if (window.confirm('هل أنت متأكد من حذف هذا السجل؟')) {
            deleteDebt(id);
        }
    };

    return (
        <div className="space-y-4 sm:space-y-6 pb-12">
            {/* Top Financial Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-4">
                <div className="p-3.5 sm:p-4 rounded-2xl bg-white/80 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/10 shadow-sm">
                    <p className="text-[10px] sm:text-xs text-slate-400 font-bold">مديون ليا (مستحق)</p>
                    <p className="text-sm sm:text-xl font-black text-emerald-500 mt-0.5 truncate">
                        {formatMoney(totalReceivable)} {settings.currency}
                    </p>
                </div>
                <div className="p-3.5 sm:p-4 rounded-2xl bg-white/80 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/10 shadow-sm">
                    <p className="text-[10px] sm:text-xs text-slate-400 font-bold">مديون عليا (التزامات)</p>
                    <p className="text-sm sm:text-xl font-black text-rose-500 mt-0.5 truncate">
                        {formatMoney(totalPayable)} {settings.currency}
                    </p>
                </div>
                <div className="col-span-2 sm:col-span-1 p-3.5 sm:p-4 rounded-2xl bg-gradient-to-tr from-primary-600 to-indigo-700 text-white shadow-md shadow-primary-500/25">
                    <p className="text-[10px] sm:text-xs text-primary-100 font-bold">صافي الموقف</p>
                    <p className="text-sm sm:text-xl font-black mt-0.5 truncate">
                        {netReceivable >= 0 ? `+${formatMoney(netReceivable)}` : `-${formatMoney(-netReceivable)}`} {settings.currency}
                    </p>
                </div>
            </div>

            {/* Controls & Tab Bar */}
            <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                    <button
                        type="button"
                        onClick={() => setActiveTab('all')}
                        className={`px-4 py-2 rounded-full text-xs font-bold shrink-0 transition-all active:scale-95 border ${
                            activeTab === 'all'
                                ? 'bg-primary-600 text-white border-primary-600 shadow-sm'
                                : 'bg-white/80 dark:bg-slate-900/60 text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-white/10'
                        }`}
                    >
                        الكل
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab('receivable')}
                        className={`px-4 py-2 rounded-full text-xs font-bold shrink-0 transition-all active:scale-95 border ${
                            activeTab === 'receivable'
                                ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                                : 'bg-white/80 dark:bg-slate-900/60 text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-white/10'
                        }`}
                    >
                        مديون ليا ({receivables.length + receivableManualOpen.length})
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab('payable')}
                        className={`px-4 py-2 rounded-full text-xs font-bold shrink-0 transition-all active:scale-95 border ${
                            activeTab === 'payable'
                                ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                                : 'bg-white/80 dark:bg-slate-900/60 text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-white/10'
                        }`}
                    >
                        مديون عليا ({payableOpen.length})
                    </button>
                </div>

                <Button onClick={() => openModal()} className="hidden sm:flex py-2.5 rounded-2xl shadow-md shadow-primary-500/25">
                    <Plus size={18} />
                    <span>إضافة سجل</span>
                </Button>
            </div>

            {/* Debts Content Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
                {/* 1. Receivable Box */}
                {(activeTab === 'all' || activeTab === 'receivable') && (
                    <div className="rounded-3xl bg-white/90 dark:bg-slate-900/70 border border-slate-200/80 dark:border-white/10 p-4 sm:p-5 shadow-sm space-y-3">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-white/5">
                            <h3 className="font-black text-sm sm:text-base text-slate-800 dark:text-white flex items-center gap-2">
                                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                                مديون ليا (مستحق)
                            </h3>
                            <span className="text-xs font-black text-emerald-500">{formatMoney(totalReceivable)} {settings.currency}</span>
                        </div>

                        {receivables.length === 0 && receivableManualOpen.length === 0 ? (
                            <div className="py-8 text-center text-slate-400 text-xs">لا توجد مبالغ مستحقة لك حالياً.</div>
                        ) : (
                            <div className="space-y-2.5">
                                {receivables.map((client) => (
                                    <button
                                        key={client.id}
                                        onClick={() => navigate(`/clients/${client.id}`)}
                                        className="w-full flex items-center justify-between gap-3 p-3 rounded-2xl bg-slate-50/80 dark:bg-white/5 hover:bg-slate-100/80 dark:hover:bg-white/10 border border-slate-100 dark:border-white/5 transition-all text-right active:scale-[0.98]"
                                    >
                                        <div className="flex items-center gap-3 min-w-0">
                                            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 font-black text-xs flex items-center justify-center shrink-0">
                                                {client.name?.charAt(0)}
                                            </div>
                                            <div className="min-w-0">
                                                <p className="font-bold text-xs sm:text-sm text-slate-800 dark:text-white truncate">{client.name}</p>
                                                <p className="text-[10px] text-slate-400 truncate mt-0.5">{client.companyBrand || 'عميل مسجل'}</p>
                                            </div>
                                        </div>
                                        <div className="text-left shrink-0">
                                            <p className="text-xs sm:text-sm font-black text-emerald-600 dark:text-emerald-400">
                                                {formatMoney(client.outstanding)} {settings.currency}
                                            </p>
                                            <span className="text-[9px] text-primary-500 font-bold">عرض الحساب ←</span>
                                        </div>
                                    </button>
                                ))}

                                {receivableManualOpen.map((debt) => (
                                    <div
                                        key={debt.id}
                                        className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-slate-50/80 dark:bg-white/5 border border-slate-100 dark:border-white/5 text-right"
                                    >
                                        <div className="flex items-center gap-3 min-w-0">
                                            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 flex items-center justify-center shrink-0">
                                                <UserRound size={16} />
                                            </div>
                                            <div className="min-w-0">
                                                <p className="font-bold text-xs sm:text-sm text-slate-800 dark:text-white truncate">{debt.partyName}</p>
                                                <p className="text-[10px] text-slate-400 truncate mt-0.5">{debt.notes || 'سجل يدوي'}</p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2 shrink-0">
                                            <DebtAmount debt={debt} currency={settings.currency} tone="text-emerald-600 dark:text-emerald-400" />
                                            <PaymentsButton onClick={() => setPaymentsDebtId(debt.id)} />
                                            <DocumentButton onClick={() => setDocumentDebt(debt)} />
                                            <button onClick={() => openModal(debt)} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 active:scale-90"><Edit2 size={13} /></button>
                                            <button onClick={() => handleDelete(debt.id)} className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 active:scale-90"><Trash2 size={13} /></button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* 2. Payable Box */}
                {(activeTab === 'all' || activeTab === 'payable') && (
                    <div className="rounded-3xl bg-white/90 dark:bg-slate-900/70 border border-slate-200/80 dark:border-white/10 p-4 sm:p-5 shadow-sm space-y-3">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-white/5">
                            <h3 className="font-black text-sm sm:text-base text-slate-800 dark:text-white flex items-center gap-2">
                                <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                                مديون عليا (التزامات)
                            </h3>
                            <span className="text-xs font-black text-rose-500">{formatMoney(totalPayable)} {settings.currency}</span>
                        </div>

                        {manualDebts.filter((d) => d.type === 'payable').length === 0 ? (
                            <div className="py-8 text-center text-slate-400 text-xs">لا توجد التزامات مسجلة عليك حالياً.</div>
                        ) : (
                            <div className="space-y-2.5">
                                {manualDebts.filter((d) => d.type === 'payable').map((debt) => (
                                    <div
                                        key={debt.id}
                                        className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-slate-50/80 dark:bg-white/5 border border-slate-100 dark:border-white/5 text-right"
                                    >
                                        <div className="flex items-center gap-3 min-w-0">
                                            <div className="w-9 h-9 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-300 flex items-center justify-center shrink-0">
                                                <BanknoteArrowUp size={16} />
                                            </div>
                                            <div className="min-w-0">
                                                <p className="font-bold text-xs sm:text-sm text-slate-800 dark:text-white truncate">{debt.partyName}</p>
                                                <p className="text-[10px] text-slate-400 truncate mt-0.5">
                                                    {debt.dueDate ? `استحقاق: ${debt.dueDate}` : debt.notes || 'التزام يدوي'}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-2 shrink-0">
                                            <DebtAmount debt={debt} currency={settings.currency} tone="text-rose-500" />
                                            <PaymentsButton onClick={() => setPaymentsDebtId(debt.id)} />
                                            <DocumentButton onClick={() => setDocumentDebt(debt)} />
                                            <button onClick={() => openModal(debt)} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 active:scale-90"><Edit2 size={13} /></button>
                                            <button onClick={() => handleDelete(debt.id)} className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 active:scale-90"><Trash2 size={13} /></button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Mobile Floating Action Button */}
            <button
                onClick={() => openModal()}
                className="sm:hidden fixed bottom-20 left-4 z-40 w-14 h-14 rounded-full bg-gradient-to-tr from-rose-500 to-amber-600 text-white shadow-xl shadow-rose-500/40 flex items-center justify-center active:scale-90 transition-transform"
                aria-label="إضافة مديونية"
            >
                <Plus size={24} className="stroke-[2.5px]" />
            </button>

            {paymentsDebtId && debts.some((debt) => debt.id === paymentsDebtId) ? (
                <DebtPaymentsModal debt={debts.find((debt) => debt.id === paymentsDebtId)} onClose={() => setPaymentsDebtId(null)} />
            ) : null}

            {documentDebt ? (
                <DebtDocumentModal
                    debt={debts.find((debt) => debt.id === documentDebt.id) || documentDebt}
                    client={clients.find((client) => client.id === documentDebt.clientId)}
                    settings={settings}
                    onClose={() => setDocumentDebt(null)}
                />
            ) : null}

            {/* Modal / Bottom Sheet */}
            <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editingDebt ? 'تعديل سجل المديونية' : 'إضافة سجل مديونية'}>
                <form onSubmit={handleSave} className="space-y-3.5">
                    <Input label="الاسم / الجهة *" required value={formData.partyName} onChange={(e) => setFormData({ ...formData, partyName: e.target.value })} />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <Input label={`القيمة (${settings.currency}) *`} type="number" required value={formData.amount} onChange={(e) => setFormData({ ...formData, amount: e.target.value })} />
                        <Input label="تاريخ الاستحقاق" type="date" value={formData.dueDate} onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })} />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <Select label="نوع السجل" options={debtTypeOptions} value={formData.type} onChange={(e) => setFormData({ ...formData, type: e.target.value })} />
                        <Select label="الحالة" options={statusOptions} value={formData.status} onChange={(e) => setFormData({ ...formData, status: e.target.value })} />
                    </div>
                    <Select label="ربط بعميل (اختياري)" options={[{label: 'بدون عميل محدد', value: ''}].concat(clients.map(c => ({ label: c.name, value: c.id })))} value={formData.clientId} onChange={(e) => setFormData({ ...formData, clientId: e.target.value })} />
                    <Input label="ملاحظات" as="textarea" rows="3" value={formData.notes} onChange={(e) => setFormData({ ...formData, notes: e.target.value })} />

                    <div className="pt-4 flex justify-end gap-2.5">
                        <Button type="button" variant="ghost" onClick={() => setIsModalOpen(false)}>إلغاء</Button>
                        <Button type="submit" className="px-6">{editingDebt ? 'تحديث' : 'حفظ'}</Button>
                    </div>
                </form>
            </Modal>
        </div>
    );
};

export default Debts;

