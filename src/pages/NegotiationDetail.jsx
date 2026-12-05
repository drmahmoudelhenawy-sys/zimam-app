import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Download, ArrowRight, SendHorizontal, FileText, BadgeCheck, Loader2 } from 'lucide-react';
import { useData } from '../context/DataContext';
import { Button } from '../components/ui/Button';
import OfferSheet from '../components/negotiations/OfferSheet';
import { handleExportImage, safeFilename } from '../utils/exportUtils';

const buildInvoiceNumber = (settings, invoicesLength) => {
    const prefix = settings.invoicePrefix || 'INV-';
    const sequence = String(invoicesLength + 1).padStart(3, '0');
    return `${prefix}${new Date().getFullYear()}-${sequence}`;
};

const buildInvoicePayload = ({ negotiationId, clientId, payload, settings, invoicesLength }) => ({
    negotiationId,
    clientId,
    invoiceNumber: buildInvoiceNumber(settings, invoicesLength),
    issueDate: new Date().toISOString().split('T')[0],
    dueDate: payload.expectedDelivery || '',
    items: [
        {
            itemName: payload.title || 'عرض متفق عليه',
            quantity: 1,
            unitPrice: Number(payload.totalPrice || 0),
            notes: payload.offerDetails || payload.clientRequest || '',
        },
    ],
    discountType: 'fixed',
    discountValue: 0,
    taxRate: 0,
    additionalFees: 0,
    advancePayment: Number(payload.milestones?.[0]?.amount || 0),
    notes: payload.notes || '',
    source: 'negotiation',
});

const NegotiationDetail = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { negotiations, clients, settings, updateNegotiation, invoices, addInvoice, updateInvoice } = useData();
    const [isExporting, setIsExporting] = useState(false);

    const negotiation = negotiations.find((item) => item.id === id);
    const client = negotiation ? clients.find((item) => item.id === negotiation.clientId) : null;
    const currency = settings.currency || 'EGP';
    const exportNodeId = `negotiation-sheet-export-${id}`;

    const handleApprove = async () => {
        if (!negotiation) return;

        const payload = {
            ...negotiation,
            status: 'approved',
        };

        if (negotiation.clientId && Number(negotiation.totalPrice || 0) > 0) {
            if (negotiation.linkedInvoiceId) {
                const existingInvoice = invoices.find((invoice) => invoice.id === negotiation.linkedInvoiceId);
                await updateInvoice(negotiation.linkedInvoiceId, {
                    ...buildInvoicePayload({
                        negotiationId: negotiation.id,
                        clientId: negotiation.clientId,
                        payload,
                        settings,
                        invoicesLength: invoices.length,
                    }),
                    invoiceNumber: existingInvoice?.invoiceNumber || buildInvoiceNumber(settings, invoices.length),
                });
                payload.linkedInvoiceId = negotiation.linkedInvoiceId;
            } else {
                const linkedInvoiceId = await addInvoice(
                    buildInvoicePayload({
                        negotiationId: negotiation.id,
                        clientId: negotiation.clientId,
                        payload,
                        settings,
                        invoicesLength: invoices.length,
                    })
                );
                payload.linkedInvoiceId = linkedInvoiceId;
            }
        }

        await updateNegotiation(negotiation.id, payload);
        alert('تم قبول العرض بنجاح.');
    };

    const exportOfferImage = async (shareMode = false) => {
        const element = document.getElementById(exportNodeId);
        if (!element || !negotiation) return;

        try {
            setIsExporting(true);
            const fileName = safeFilename(`offer_${negotiation.title || negotiation.id || 'quote'}`, 'png');
            const shareText = `مرحبًا، هذا عرض السعر المخصص لكم من ${settings.studioName || 'Zimam'}.`;

            await handleExportImage({
                element,
                filename: fileName,
                title: negotiation.title || 'عرض سعر',
                shareText,
                shareIntent: shareMode ? 'share' : null,
                scale: 2,
            });
        } catch (error) {
            console.error('Offer export error:', error);
            alert('تعذر تصدير صورة العرض الآن.');
        } finally {
            setIsExporting(false);
        }
    };

    if (!negotiation) {
        return (
            <div className="text-center p-12">
                <div className="w-16 h-16 rounded-3xl bg-primary-100 text-primary-600 dark:bg-primary-500/15 dark:text-primary-300 flex items-center justify-center mx-auto">
                    <FileText size={26} />
                </div>
                <h2 className="mt-5 text-xl font-bold">العرض غير موجود</h2>
            </div>
        );
    }

    return (
        <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <button
                    onClick={() => navigate('/negotiations')}
                    className="inline-flex items-center gap-2 text-slate-500 hover:text-slate-800 dark:hover:text-white transition-colors"
                >
                    <ArrowRight size={18} />
                    <span>عودة إلى العروض</span>
                </button>

                <div className="flex flex-col sm:flex-row gap-3">
                    {negotiation.status !== 'approved' ? (
                        <Button type="button" variant="secondary" onClick={handleApprove} className="w-full sm:w-auto">
                            <BadgeCheck size={16} />
                            <span>قبول العرض</span>
                        </Button>
                    ) : null}
                    <Button
                        type="button"
                        variant="ghost"
                        disabled={isExporting}
                        onClick={() => exportOfferImage(false)}
                        className="w-full sm:w-auto"
                    >
                        {isExporting ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
                        <span>تحميل صورة العرض</span>
                    </Button>
                    <Button
                        type="button"
                        disabled={isExporting}
                        onClick={() => exportOfferImage(true)}
                        className="w-full sm:w-auto"
                    >
                        {isExporting ? <Loader2 size={16} className="animate-spin" /> : <SendHorizontal size={16} />}
                        <span>مشاركة مع العميل</span>
                    </Button>
                </div>
            </div>

            <div className="mx-auto w-full max-w-[22rem] sm:max-w-[30rem] lg:max-w-[44rem]">
                <OfferSheet negotiation={negotiation} client={client} currency={currency} settings={settings} forceLight />
            </div>

            {/* Hidden offscreen export node for crystal clear high resolution rendering */}
            <div
                style={{
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    width: '920px',
                    zIndex: -9999,
                    opacity: 0,
                    pointerEvents: 'none',
                }}
                aria-hidden="true"
            >
                <div id={exportNodeId} className="w-[920px] bg-white p-2" dir="rtl">
                    <OfferSheet negotiation={negotiation} client={client} currency={currency} settings={settings} forceLight />
                </div>
            </div>
        </div>
    );
};

export default NegotiationDetail;
