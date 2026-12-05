import React, { useState } from 'react';
import { Undo2 } from 'lucide-react';
import { useData } from '../../context/DataContext';
import { formatMoney, getDebtFigures, roundMoney, todayIso } from '../../utils/calculations';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';

/** Records payments on one debt: each one is saved as "a payment of X on date Y" and taken off what is left. */
export const DebtPaymentsModal = ({ debt, onClose }) => {
    const { addDebtPayment, deleteDebtPayment, settings } = useData();
    const [form, setForm] = useState({ amount: '', date: todayIso(), notes: '' });
    const [isSaving, setIsSaving] = useState(false);

    if (!debt) return null;
    const figures = getDebtFigures(debt);
    const amount = Number(form.amount) || 0;
    const isOver = amount > figures.remaining;
    const currency = settings.currency;
    const isPayable = debt.type === 'payable';

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (amount <= 0 || isOver || isSaving) return;
        setIsSaving(true);
        try {
            await addDebtPayment(debt.id, { amount: roundMoney(amount), date: form.date, notes: form.notes.trim() });
            setForm({ amount: '', date: todayIso(), notes: '' });
        } catch (error) {
            console.error('Debt payment error:', error);
            alert('تعذر تسجيل الدفعة، حاول مرة أخرى.');
        } finally {
            setIsSaving(false);
        }
    };

    const handleUndo = (payment) => {
        if (window.confirm(`تتراجع عن دفعة ${formatMoney(payment.amount)} ${currency} يوم ${payment.date}؟ المبلغ هيرجع على المديونية.`)) {
            deleteDebtPayment(debt.id, payment.id);
        }
    };

    return (
        <Modal isOpen onClose={onClose} title={`دفعات — ${debt.partyName || ''}`}>
            <div className="space-y-4">
                <div className="grid grid-cols-3 gap-2 text-center">
                    {[
                        { label: 'قيمة المديونية', value: figures.amount, tone: 'text-slate-800 dark:text-white' },
                        { label: isPayable ? 'دفعت' : 'اتدفع', value: figures.paid, tone: 'text-emerald-600 dark:text-emerald-400' },
                        { label: 'المتبقي', value: figures.remaining, tone: figures.remaining > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400' },
                    ].map((box) => (
                        <div key={box.label} className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-2 py-2.5 dark:border-white/10 dark:bg-white/5">
                            <div className="text-xs text-slate-500 dark:text-slate-400">{box.label}</div>
                            <div className={`tabular mt-1 truncate text-sm font-extrabold ${box.tone}`}>{formatMoney(box.value)}</div>
                        </div>
                    ))}
                </div>

                <div className="space-y-2">
                    <div className="text-sm font-bold">سجل الدفعات</div>
                    {figures.payments.length === 0 ? (
                        <p className="rounded-xl bg-slate-50 py-4 text-center text-sm text-slate-500 dark:bg-white/5">
                            {debt.status === 'paid' ? 'المديونية متعلمة مسددة يدويًا ومفيش دفعات مسجلة.' : 'لسه مفيش دفعات.'}
                        </p>
                    ) : (
                        figures.payments.map((payment) => (
                            <div key={payment.id} className="flex items-start justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3 dark:border-white/10 dark:bg-white/5">
                                <div className="min-w-0 text-sm">
                                    <div className="font-bold text-slate-800 dark:text-white">
                                        دفعة قدرها <span className="tabular text-emerald-600 dark:text-emerald-400">{formatMoney(payment.amount)} {currency}</span>
                                    </div>
                                    <div className="mt-0.5 text-xs text-slate-500">
                                        يوم <span dir="ltr" className="inline-block">{payment.date}</span>
                                        {payment.notes ? ` • ${payment.notes}` : ''}
                                    </div>
                                </div>
                                <button type="button" onClick={() => handleUndo(payment)} className="flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-slate-500 hover:bg-rose-50 hover:text-rose-600">
                                    <Undo2 size={14} /> تراجع
                                </button>
                            </div>
                        ))
                    )}
                </div>

                {figures.remaining > 0 ? (
                    <form onSubmit={handleSubmit} className="space-y-3 rounded-2xl border border-slate-200 p-3 dark:border-white/10">
                        <div className="text-sm font-bold">{isPayable ? 'سجّل دفعة دفعتها' : 'سجّل دفعة استلمتها'}</div>
                        <div className="grid grid-cols-2 gap-3">
                            <Input
                                label={`المبلغ (${currency})`}
                                type="number"
                                inputMode="decimal"
                                step="any"
                                min="0.01"
                                required
                                className="tabular font-bold"
                                value={form.amount}
                                onChange={(event) => setForm({ ...form, amount: event.target.value })}
                            />
                            <Input label="التاريخ" type="date" required value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} />
                        </div>
                        <div className="flex items-center gap-2">
                            <button type="button" className="action-pill" onClick={() => setForm({ ...form, amount: String(figures.remaining) })}>
                                كامل المتبقي
                            </button>
                            {isOver ? <span className="text-xs font-bold text-rose-600">المبلغ أكبر من المتبقي</span> : null}
                        </div>
                        <Input label="ملاحظات" value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} />
                        <div className="flex justify-end">
                            <Button type="submit" disabled={amount <= 0 || isOver || isSaving} className="disabled:opacity-50">
                                تسجيل الدفعة
                            </Button>
                        </div>
                    </form>
                ) : (
                    <div className="rounded-xl bg-emerald-100 p-3 text-center text-sm font-bold text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400">
                        المديونية مسددة بالكامل
                    </div>
                )}
            </div>
        </Modal>
    );
};

export default DebtPaymentsModal;
