import React from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { formatMoney } from '../../utils/calculations';

/**
 * Edits one job in place: its service (section) and its completion date (which decides its reporting month).
 * `state` is { job, service, completedAt }; the parent owns it. Nothing is copied and no payment is touched.
 */
const JobEditSheet = ({ state, setState, serviceNames, currency, onSave }) => {
    const close = () => setState(null);
    return (
        <Modal isOpen={!!state} onClose={close} title="تعديل القسم وشهر الإنجاز">
            {state ? (
                <form onSubmit={onSave} className="space-y-4 p-1">
                    <div className="rounded-xl bg-slate-100/70 p-3 text-xs dark:bg-white/5">
                        <p className="font-bold text-slate-800 dark:text-white">{state.job.itemName}</p>
                        <p className="text-slate-500">{state.job.clientName} · {state.job.packageLabel} · {formatMoney(state.job.line)} {currency}</p>
                    </div>
                    {state.job.kind === 'invoice' ? (
                        <div className="flex flex-col gap-1.5">
                            <label className="text-sm font-medium text-slate-700 dark:text-slate-300">القسم (الخدمة)</label>
                            <input
                                className="glass-input text-slate-900 dark:text-white"
                                list="service-names"
                                value={state.service}
                                onChange={(e) => setState({ ...state, service: e.target.value })}
                                placeholder="اختار قسم أو اكتب اسم جديد"
                            />
                            <datalist id="service-names">
                                {serviceNames.map((name) => <option key={name} value={name} />)}
                            </datalist>
                        </div>
                    ) : (
                        <p className="text-[11px] text-slate-400">البند ده من غير فاتورة، فالقسم متاح بعد ما يتضاف لفاتورة.</p>
                    )}
                    <Input
                        label="تاريخ إنهاء الشغلانة (بيحدد الشهر)"
                        type="date"
                        value={state.completedAt}
                        onChange={(e) => setState({ ...state, completedAt: e.target.value })}
                    />
                    {state.job.issueDate && !state.completedAt ? (
                        <button type="button" onClick={() => setState({ ...state, completedAt: state.job.issueDate })} className="text-[11px] font-bold text-primary-600">
                            استخدم تاريخ إصدار الفاتورة ({state.job.issueDate})
                        </button>
                    ) : null}
                    <p className="text-[10px] text-slate-400">
                        التعديل على نفس الشغلانة (مش نسخة)، ودفعاتها وتواريخها زي ما هي، والإجماليات بتتحسب تاني. تحديد تاريخ إنهاء بيخليها "خلصان".
                    </p>
                    <div className="flex gap-2 pt-1">
                        <Button type="submit" className="flex-1">حفظ</Button>
                        <Button type="button" variant="secondary" onClick={close}>إلغاء</Button>
                    </div>
                </form>
            ) : null}
        </Modal>
    );
};

export default JobEditSheet;
