import React from 'react';
import { CalendarDays, CreditCard } from 'lucide-react';
import BrandSignature from '../shared/BrandSignature';

export const statusStyles = {
    draft: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
    sent: 'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
    negotiating: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
    approved: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
    rejected: 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
};

export const statusLabels = {
    draft: 'مسودة',
    sent: 'تم الإرسال',
    negotiating: 'تفاوض جاري',
    approved: 'تم الاتفاق',
    rejected: 'مرفوض',
};

const defaultMilestones = [
    { label: 'مقدم التعاقد', amount: 0, dueLabel: 'قبل بدء التنفيذ' },
    { label: 'دفعة أثناء التنفيذ', amount: 0, dueLabel: 'أثناء التنفيذ' },
    { label: 'المبلغ المتبقي عند التسليم', amount: 0, dueLabel: 'عند التسليم' },
];

const OfferSheet = ({ negotiation, client, currency, settings, forceLight = false }) => {
    const title = negotiation.title || 'خدمة بدون اسم';
    const clientName = client?.name || negotiation.clientNameSnapshot || 'عميل جديد';
    const clientMeta =
        client?.companyBrand ||
        negotiation.clientCompanySnapshot ||
        client?.phone ||
        negotiation.clientPhoneSnapshot ||
        '';
    const requestText = negotiation.clientRequest || '';
    const offerText = negotiation.offerDetails || '';
    const notesText = negotiation.notes || '';
    const milestones = negotiation.milestones?.length ? negotiation.milestones : defaultMilestones;
    const totalPrice = Number(negotiation.totalPrice || 0);
    const isLight = forceLight;

    const pageClass = isLight
        ? 'bg-white text-slate-900'
        : 'border-white/10 bg-[linear-gradient(180deg,rgba(16,23,42,0.98),rgba(20,31,57,0.98)_55%,rgba(27,38,68,0.98))] text-white shadow-[0_25px_80px_rgba(2,6,23,0.45)]';
    const subtleTextClass = isLight ? 'text-slate-500' : 'text-slate-300';
    const headlineTextClass = isLight ? 'text-slate-900' : 'text-white';
    const dividerClass = isLight ? 'border-slate-200' : 'border-white/10';

    return (
        <div className={`${isLight ? '' : 'rounded-[2rem] border overflow-hidden'} ${pageClass}`} dir="rtl">
            <div className={`relative ${isLight ? 'p-10 lg:p-12' : 'p-6 lg:p-10'}`}>
                <div className={`absolute inset-x-0 top-0 h-1 ${isLight ? 'bg-gradient-to-r from-slate-800 via-primary-500 to-emerald-500' : 'bg-gradient-to-l from-cyan-300 via-primary-400 to-emerald-300 opacity-80'}`} />

                <div className="relative flex w-full flex-col gap-8">
                    <div className="text-center">
                        <h1 dir="auto" className={`text-4xl lg:text-5xl font-extrabold tracking-tight break-words ${headlineTextClass}`}>
                            {clientName}
                        </h1>

                        {clientMeta ? (
                            <p dir="auto" className={`mt-3 text-base break-words ${subtleTextClass}`}>{clientMeta}</p>
                        ) : null}

                        <p dir="auto" className={`mt-6 text-2xl lg:text-3xl font-bold break-words ${isLight ? 'text-primary-700' : 'text-cyan-200'}`}>
                            {title}
                        </p>
                    </div>

                    <div className="grid grid-cols-1 gap-5">
                        <div className="text-center">
                            <div className={`text-sm font-semibold ${subtleTextClass}`}>المبلغ الكلي</div>
                            <div className={`mt-3 text-4xl lg:text-5xl font-extrabold ${headlineTextClass}`}>
                                {totalPrice.toLocaleString()} {currency}
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            {milestones.map((milestone, index) => (
                                <div
                                    key={`${negotiation.id || 'preview'}-${index}`}
                                    className={`${index === 2 ? 'col-span-2' : ''} border-b pb-5 ${index === 2 ? dividerClass : 'border-slate-200'}`}
                                >
                                    <div className={`flex items-center justify-center gap-2 text-sm font-semibold ${subtleTextClass}`}>
                                        <CreditCard size={15} />
                                        <span>{milestone.label || `دفعة ${index + 1}`}</span>
                                    </div>
                                    <div className={`mt-4 text-center text-2xl font-extrabold ${headlineTextClass}`}>
                                        {Number(milestone.amount || 0).toLocaleString()} {currency}
                                    </div>
                                    <div dir="auto" className={`mt-2 text-center text-sm break-words ${subtleTextClass}`}>
                                        {milestone.dueLabel || 'يتم تحديدها حسب الاتفاق'}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="w-full space-y-6">
                        {requestText ? (
                            <div className="w-full py-1 text-right">
                                <div className={`text-sm font-bold ${headlineTextClass}`}>طلب العميل</div>
                                <p dir="rtl" className={`mt-3 w-full text-[15px] leading-8 whitespace-pre-wrap break-words text-right ${isLight ? 'text-slate-700' : 'text-slate-100'}`}>
                                    {requestText}
                                </p>
                            </div>
                        ) : null}

                        {offerText ? (
                            <div className="w-full py-1 text-right">
                                <div className={`text-sm font-bold ${headlineTextClass}`}>التفاصيل</div>
                                <p dir="rtl" className={`mt-3 w-full text-[15px] leading-8 whitespace-pre-wrap break-words text-right ${isLight ? 'text-slate-700' : 'text-slate-100'}`}>
                                    {offerText}
                                </p>
                            </div>
                        ) : null}

                        {notesText ? (
                            <div className="w-full py-1 text-right">
                                <div className={`text-sm font-bold ${headlineTextClass}`}>ملاحظات</div>
                                <p dir="rtl" className={`mt-3 w-full text-[15px] leading-8 whitespace-pre-wrap break-words text-right ${isLight ? 'text-slate-700' : 'text-slate-100'}`}>
                                    {notesText}
                                </p>
                            </div>
                        ) : null}
                    </div>

                    <div className={`border-t pt-6 ${dividerClass}`}>
                        <div className={`flex items-center justify-center gap-2 text-sm text-center ${subtleTextClass}`}>
                            <CalendarDays size={15} />
                            <span>{negotiation.expectedDelivery ? `التسليم المتوقع: ${negotiation.expectedDelivery}` : 'موعد التسليم يحدد حسب الاتفاق'}</span>
                        </div>
                        <div className="mt-6">
                            <BrandSignature settings={settings} light={isLight} />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default OfferSheet;
