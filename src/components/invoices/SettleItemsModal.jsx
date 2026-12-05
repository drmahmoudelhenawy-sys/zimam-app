import React, { useState } from 'react';
import { BadgeCheck, CheckSquare, Square } from 'lucide-react';
import { useData } from '../../context/DataContext';
import { WORK_DONE, WORK_IN_PROGRESS, formatMoney, getItemTotal, roundMoney, todayIso } from '../../utils/calculations';
import { Button } from '../ui/Button';
import { Input, Select } from '../ui/Input';
import { Modal } from '../ui/Modal';

const paymentMethods = [
    { label: 'كاش', value: 'كاش' },
    { label: 'تحويل بنكي', value: 'بنك' },
    { label: 'فودافون كاش', value: 'فودافون كاش' },
    { label: 'إنستا باي', value: 'إنستا باي' },
];

const groupTitles = {
    [WORK_DONE]: 'خلصان',
    [WORK_IN_PROGRESS]: 'جاري التنفيذ',
};

/**
 * The client pays for whole lines, not a free amount. The picked lines move to
 * "تم المحاسبة عليه" and their value comes off the invoice. Each one can be undone later.
 */
export const SettleItemsModal = ({ invoice, fin, sections, isOpen, onClose }) => {
    const { settleInvoiceItems, settings } = useData();
    const [picked, setPicked] = useState(() => new Set());
    const [form, setForm] = useState({ date: todayIso(), method: 'كاش', notes: '' });
    const [isSaving, setIsSaving] = useState(false);

    if (!invoice || !fin || !sections) return null;

    // A line is charged at its share of the final total, so discount, tax and fees are included.
    const ratio = fin.subtotal > 0 ? fin.finalTotal / fin.subtotal : 1;
    const lineValue = (item) => roundMoney(getItemTotal(item) * ratio);

    const groups = [WORK_DONE, WORK_IN_PROGRESS]
        .map((status) => ({ status, entries: sections[status].entries }))
        .filter((group) => group.entries.length > 0);
    const allIndexes = groups.flatMap((group) => group.entries.map(({ index }) => index));
    const pickedTotal = roundMoney(
        groups.flatMap((group) => group.entries).filter(({ index }) => picked.has(index)).reduce((sum, { item }) => sum + lineValue(item), 0)
    );

    const toggle = (index) =>
        setPicked((current) => {
            const next = new Set(current);
            if (next.has(index)) next.delete(index);
            else next.add(index);
            return next;
        });
    const pickGroup = (entries) =>
        setPicked((current) => {
            const next = new Set(current);
            const allIn = entries.every(({ index }) => next.has(index));
            entries.forEach(({ index }) => (allIn ? next.delete(index) : next.add(index)));
            return next;
        });

    const close = () => {
        setPicked(new Set());
        setForm({ date: todayIso(), method: 'كاش', notes: '' });
        onClose();
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (picked.size === 0 || isSaving) return;
        setIsSaving(true);
        try {
            await settleInvoiceItems(invoice.id, [...picked], { date: form.date, method: form.method, notes: form.notes.trim() });
            close();
        } catch (error) {
            console.error('Settle items error:', error);
            alert('تعذر تسجيل الدفع، حاول مرة أخرى.');
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <Modal isOpen={isOpen} onClose={close} title={`محاسبة على بنود — ${invoice.invoiceNumber || ''}`}>
            <form onSubmit={handleSubmit} className="space-y-4">
                <p className="rounded-xl bg-sky-50 px-3 py-2.5 text-sm leading-6 text-sky-800 dark:bg-sky-500/10 dark:text-sky-200">
                    اختار البنود اللي العميل دفعها. هتتنقل لقسم «اتحاسب» وقيمتها تتخصم من الفاتورة، وتقدر تتراجع عن أي بند بعدين.
                </p>

                {allIndexes.length === 0 ? (
                    <p className="rounded-xl bg-slate-50 py-6 text-center text-sm text-slate-500 dark:bg-white/5">كل البنود اتحاسب عليها بالفعل.</p>
                ) : (
                    <div className="max-h-[45vh] space-y-3 overflow-y-auto">
                        {groups.map((group) => {
                            const allIn = group.entries.every(({ index }) => picked.has(index));
                            return (
                                <div key={group.status} className="rounded-xl border border-slate-200 dark:border-white/10">
                                    <button
                                        type="button"
                                        onClick={() => pickGroup(group.entries)}
                                        className="flex w-full items-center justify-between gap-2 border-b border-slate-100 px-3 py-2 text-sm font-bold dark:border-white/5"
                                    >
                                        <span className="flex items-center gap-2">
                                            {allIn ? <CheckSquare size={16} className="text-primary-600" /> : <Square size={16} className="text-slate-400" />}
                                            {groupTitles[group.status]} ({group.entries.length})
                                        </span>
                                        <span className="text-xs font-semibold text-primary-600">{allIn ? 'إلغاء الكل' : 'اختيار الكل'}</span>
                                    </button>
                                    {group.entries.map(({ item, index }) => {
                                        const isPicked = picked.has(index);
                                        return (
                                            <label
                                                key={index}
                                                className={`flex cursor-pointer items-start justify-between gap-3 px-3 py-2.5 text-sm transition-colors ${isPicked ? 'bg-sky-50 dark:bg-sky-500/10' : 'hover:bg-slate-50 dark:hover:bg-white/5'}`}
                                            >
                                                <span className="flex min-w-0 items-start gap-2">
                                                    <input
                                                        type="checkbox"
                                                        className="mt-1 h-4 w-4 shrink-0 rounded border-slate-300 text-primary-600"
                                                        checked={isPicked}
                                                        onChange={() => toggle(index)}
                                                    />
                                                    <span className="min-w-0 break-words font-semibold leading-6 text-slate-800 dark:text-white">{item.itemName || '-'}</span>
                                                </span>
                                                <span className="tabular shrink-0 whitespace-nowrap font-bold text-slate-700 dark:text-slate-200">
                                                    {formatMoney(lineValue(item))} {settings.currency}
                                                </span>
                                            </label>
                                        );
                                    })}
                                </div>
                            );
                        })}
                    </div>
                )}

                <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 p-3 text-sm dark:border-white/10">
                    <div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">قيمة البنود المختارة</div>
                        <div className="tabular mt-0.5 font-bold text-sky-700 dark:text-sky-300">{formatMoney(pickedTotal)} {settings.currency}</div>
                    </div>
                    <div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">المتبقي بعدها</div>
                        <div className="tabular mt-0.5 font-bold text-slate-800 dark:text-white">
                            {formatMoney(Math.max(0, fin.remainingAmount - pickedTotal))} {settings.currency}
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                    <Select label="طريقة الدفع" options={paymentMethods} value={form.method} onChange={(event) => setForm({ ...form, method: event.target.value })} />
                    <Input label="تاريخ الدفع" type="date" required value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} />
                </div>
                <Input label="ملاحظات" value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} />

                <div className="flex justify-end gap-3 pt-2">
                    <Button type="button" variant="ghost" onClick={close}>إلغاء</Button>
                    <Button type="submit" disabled={picked.size === 0 || isSaving} className="disabled:opacity-50">
                        <BadgeCheck size={16} /> تأكيد الدفع ({picked.size})
                    </Button>
                </div>
            </form>
        </Modal>
    );
};

export default SettleItemsModal;

