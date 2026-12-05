import React from 'react';
import AppLogo from '../shared/AppLogo';
import BrandSignature from '../shared/BrandSignature';
import { formatMoney, getDebtFigures } from '../../utils/calculations';
import { debtDocumentLabels, debtIssueDate, debtReference } from './debtLabels';

const Ltr = ({ children }) => <span dir="ltr" className="inline-block">{children}</span>;

const PaidStamp = () => (
    <div className="inline-block rotate-[-8deg] rounded-xl border-[3px] border-emerald-600 bg-emerald-50 px-6 py-2.5 text-center">
        <div className="text-2xl font-black text-emerald-600">PAID</div>
        <div className="mt-0.5 text-xs font-bold text-emerald-700">مسددة بالكامل</div>
    </div>
);

/**
 * The document for one debt record. Like the invoice, it stays a white sheet in dark mode
 * and is used on screen and for image, PDF and print.
 */
export const DebtSheet = ({ debt, client, settings, isExport = false }) => {
    const currency = settings.currency;
    const labels = debtDocumentLabels[debt.type] || debtDocumentLabels.receivable;
    const { amount, paid, remaining, isPaid, payments } = getDebtFigures(debt);
    const partyName = client?.name || debt.partyName || '-';
    const logoClass = 'h-12 w-auto max-w-[5rem] shrink-0 object-contain sm:h-16 sm:max-w-[7rem]';

    return (
        <div
            dir="rtl"
            className={`relative overflow-hidden bg-white text-slate-900 ${isExport ? '' : 'rounded-2xl border border-slate-200 shadow-sm sm:rounded-3xl'}`}
        >
            <div className={`h-1.5 ${debt.type === 'payable' ? 'bg-rose-600' : 'bg-primary-600'}`} />

            <div className={isExport ? 'p-10' : 'p-4 sm:p-8'}>
                <header className="flex items-start justify-between gap-4 border-b border-slate-200 pb-5" data-pdf-block>
                    <div className="flex min-w-0 items-center gap-3">
                        {settings.logoDataUrl ? (
                            <img src={settings.logoDataUrl} alt={settings.studioName} className={logoClass} />
                        ) : (
                            <AppLogo variant="color" className={logoClass} />
                        )}
                        <div className="min-w-0">
                            <h2 className="break-words text-lg font-extrabold leading-7 text-primary-700 sm:text-2xl sm:leading-9">{settings.studioName}</h2>
                            {settings.address ? <p className="break-words text-xs leading-5 text-slate-500 sm:text-sm">{settings.address}</p> : null}
                            {settings.phone ? <p className="text-xs leading-5 text-slate-500 sm:text-sm"><Ltr>{settings.phone}</Ltr></p> : null}
                        </div>
                    </div>
                    <div className="shrink-0 text-left">
                        <div className="text-lg font-black leading-7 text-slate-900 sm:text-3xl sm:leading-10">{labels.ar}</div>
                        <div className="text-xs font-bold tracking-[0.2em] text-slate-400">{labels.en}</div>
                    </div>
                </header>

                <section className="grid grid-cols-1 gap-4 border-b border-slate-200 py-5 sm:grid-cols-2" data-pdf-block>
                    <div className="min-w-0">
                        <div className="mb-1 text-xs font-bold text-slate-500">{labels.party}</div>
                        <div className="break-words text-base font-extrabold leading-7 text-slate-900 sm:text-lg">{partyName}</div>
                        {client?.companyBrand ? <div className="break-words text-sm leading-6 text-slate-500">{client.companyBrand}</div> : null}
                        {client?.phone ? <div className="text-sm leading-6 text-slate-500"><Ltr>{client.phone}</Ltr></div> : null}
                    </div>

                    <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-1.5 text-sm sm:justify-self-end">
                        <dt className="text-slate-500">رقم المستند</dt>
                        <dd className="text-left font-bold text-slate-900"><Ltr>{debtReference(debt)}</Ltr></dd>

                        <dt className="text-slate-500">تاريخ الإصدار</dt>
                        <dd className="text-left font-semibold text-slate-900"><Ltr>{debtIssueDate(debt)}</Ltr></dd>

                        {debt.dueDate ? (
                            <>
                                <dt className="text-slate-500">تاريخ الاستحقاق</dt>
                                <dd className="text-left font-semibold text-slate-900"><Ltr>{debt.dueDate}</Ltr></dd>
                            </>
                        ) : null}

                        <dt className="text-slate-500">الحالة</dt>
                        <dd className="text-left">
                            <span
                                className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                                    isPaid ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-amber-200 bg-amber-50 text-amber-700'
                                }`}
                            >
                                {isPaid ? 'مسددة' : paid > 0 ? 'مسددة جزئيًا' : 'غير مسددة'}
                            </span>
                        </dd>
                    </dl>
                </section>

                <section className="py-5">
                    <div className="grid grid-cols-[minmax(0,1fr)_7.5rem] gap-x-3 rounded-lg bg-slate-800 px-3 py-2 text-xs font-bold text-white" data-pdf-block>
                        <div>البيان</div>
                        <div className="text-left">المبلغ</div>
                    </div>
                    <div className="grid grid-cols-[minmax(0,1fr)_7.5rem] items-start gap-x-3 border-b border-slate-100 px-3 py-3 text-sm" data-pdf-block>
                        <div className="whitespace-pre-wrap break-words font-semibold leading-6 text-slate-800">{debt.notes || labels.description}</div>
                        <div className="tabular text-left font-bold text-slate-900">{formatMoney(amount)} {currency}</div>
                    </div>
                </section>

                <section className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                    <div className="order-2 min-w-0 flex-1 sm:order-1">
                        {isPaid ? <div className="py-2 pr-2"><PaidStamp /></div> : null}
                    </div>

                    <div className="order-1 w-full shrink-0 space-y-2 rounded-xl border border-slate-200 p-4 sm:order-2 sm:w-[21rem]" data-pdf-block>
                        <div className="flex items-baseline justify-between gap-4 text-sm font-bold text-slate-900">
                            <span>قيمة المديونية</span>
                            <span className="tabular whitespace-nowrap">{formatMoney(amount)} {currency}</span>
                        </div>
                        {paid > 0 ? (
                            <div className="flex items-baseline justify-between gap-4 text-sm text-primary-700">
                                <span>المسدد</span>
                                <span className="tabular whitespace-nowrap font-semibold">- {formatMoney(paid)} {currency}</span>
                            </div>
                        ) : null}
                        <div className={`flex items-center justify-between gap-4 rounded-lg px-3 py-2.5 ${remaining > 0 ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>
                            <span className="text-sm font-extrabold">المتبقي المطلوب</span>
                            <span className="tabular whitespace-nowrap text-lg font-black">{formatMoney(remaining)} {currency}</span>
                        </div>
                    </div>
                </section>

                {payments.length > 0 ? (
                    <section className="mt-6">
                        <h3 className="mb-2 text-sm font-extrabold text-slate-800" data-pdf-block>الدفعات المسددة</h3>
                        <div className="overflow-hidden rounded-xl border border-slate-200">
                            {payments.map((payment, position) => (
                                <div
                                    key={payment.id}
                                    className={`grid grid-cols-[6.5rem_minmax(0,1fr)_auto] items-baseline gap-x-3 px-3 py-2 text-sm ${position > 0 ? 'border-t border-slate-100' : ''}`}
                                    data-pdf-block
                                >
                                    <div className="tabular text-slate-500"><Ltr>{payment.date || '-'}</Ltr></div>
                                    <div className="min-w-0 break-words text-slate-700">دفعة{payment.notes ? ` — ${payment.notes}` : ''}</div>
                                    <div className="tabular whitespace-nowrap text-left font-bold text-emerald-700">{formatMoney(payment.amount)} {currency}</div>
                                </div>
                            ))}
                        </div>
                    </section>
                ) : null}

                <footer className="mt-8 space-y-5 border-t border-slate-200 pt-6" data-pdf-block>
                    {settings.defaultFooterText ? (
                        <p className="mx-auto max-w-md break-words text-center text-xs leading-5 text-slate-500">{settings.defaultFooterText}</p>
                    ) : null}
                    <BrandSignature settings={settings} light />
                </footer>
            </div>
        </div>
    );
};

export default DebtSheet;
