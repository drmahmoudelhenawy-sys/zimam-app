import React, { useMemo, useState } from 'react';
import {
    BadgeDollarSign,
    Building2,
    CalendarDays,
    ChevronDown,
    Download,
    Edit2,
    Image as ImageIcon,
    Plus,
    Save,
    Send,
    Share2,
    Trash2,
    X,
    Loader2,
} from 'lucide-react';
import { useData } from '../context/DataContext';
import { GlassCard } from '../components/ui/GlassCard';
import { Button } from '../components/ui/Button';
import { Input, Select } from '../components/ui/Input';
import BrandSignature from '../components/shared/BrandSignature';
import { handleExportImage, handleExportPDF, safeFilename } from '../utils/exportUtils';

const defaultItems = [
    { serviceName: 'تصميم بوست سوشيال ميديا', oldPrice: 250, newPrice: 350, notes: 'للتصميم الواحد' },
    { serviceName: 'تصميم حملة كاملة', oldPrice: 2500, newPrice: 3200, notes: 'حتى 12 تصميم' },
    { serviceName: 'هوية بصرية مصغرة', oldPrice: 8000, newPrice: 9500, notes: 'شعار + ألوان + خطوط' },
];

const emptyNotice = () => ({
    clientId: '',
    subClientId: '',
    companyName: '',
    clientName: '',
    noticeDate: new Date().toISOString().split('T')[0],
    effectiveDate: new Date().toISOString().split('T')[0],
    title: 'إخطار زيادة تسعيرة خدمات التصميم',
    intro: 'نحيط سيادتكم علمًا بأنه تم تحديث أسعار خدمات التصميم طبقًا لحجم العمل وتكاليف التشغيل الحالية، وسيتم تطبيق الأسعار الجديدة على الطلبات القادمة من تاريخ السريان الموضح أدناه.',
    items: defaultItems,
    footerNote: 'شاكرين ثقتكم وتعاونكم المستمر، ويسعدنا توضيح أي تفاصيل قبل اعتماد الأسعار الجديدة.',
});

const CollapsiblePanel = ({ title, subtitle, icon: Icon, isOpen, onToggle, children, action }) => (
    <GlassCard className="p-0 overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-slate-50 dark:hover:bg-white/5">
            <button
                type="button"
                onClick={onToggle}
                className="flex min-w-0 flex-1 items-center gap-3 text-right"
            >
                <div className="flex min-w-0 items-center gap-3">
                    {Icon ? (
                        <div className="icon-badge shrink-0">
                            <Icon size={18} />
                        </div>
                    ) : null}
                    <div className="min-w-0">
                        <h3 className="font-bold text-slate-900 dark:text-white">{title}</h3>
                        {subtitle ? <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p> : null}
                    </div>
                </div>
                <ChevronDown
                    size={18}
                    className={`mr-auto shrink-0 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                />
            </button>
            {action ? <div className="shrink-0">{action}</div> : null}
        </div>
        {isOpen ? <div className="border-t border-slate-200/80 p-5 dark:border-white/10">{children}</div> : null}
    </GlassCard>
);

const PriceNoticeSheet = ({ notice, settings, forceLight = false }) => {
    const currency = settings.currency || 'EGP';
    const items = notice.items?.length ? notice.items : defaultItems;
    const totalOld = items.reduce((sum, item) => sum + Number(item.oldPrice || 0), 0);
    const totalNew = items.reduce((sum, item) => sum + Number(item.newPrice || 0), 0);
    const increaseAmount = totalNew - totalOld;
    const increasePercent = totalOld > 0 ? (increaseAmount / totalOld) * 100 : 0;
    const mainText = forceLight ? 'text-slate-900' : 'text-slate-900 dark:text-white';
    const mutedText = forceLight ? 'text-slate-500' : 'text-slate-500 dark:text-slate-300';
    const bodyText = forceLight ? 'text-slate-700' : 'text-slate-700 dark:text-slate-200';
    const surface = forceLight ? 'border-slate-200 bg-white' : 'border-slate-200 bg-white dark:border-white/10 dark:bg-slate-900/40';
    const softSurface = forceLight ? 'bg-slate-50' : 'bg-slate-50 dark:bg-white/5';
    const rowSurface = forceLight ? 'border-slate-200 bg-white' : 'border-slate-200 bg-white dark:border-white/10 dark:bg-slate-900/35';

    return (
        <div className={`${forceLight ? 'bg-white text-slate-900' : 'premium-card'} overflow-hidden`} dir="rtl">
            <div className="relative p-5 sm:p-8 lg:p-10">
                <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-l from-slate-950 via-primary-500 to-emerald-500" />

                <div className="flex flex-col gap-6">
                    <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0">
                            <div className="inline-flex items-center gap-2 rounded-full bg-primary-50 px-4 py-2 text-sm font-bold text-primary-700">
                                <BadgeDollarSign size={16} />
                                <span>إخطار تسعير رسمي</span>
                            </div>
                            <h1 className={`mt-5 text-2xl sm:text-4xl font-extrabold leading-tight ${mainText}`}>
                                {notice.title || 'إخطار زيادة تسعيرة خدمات التصميم'}
                            </h1>
                        </div>

                        <div className={`rounded-3xl border p-4 text-sm ${surface} ${mutedText}`}>
                            <div className={`flex items-center gap-2 font-bold ${mainText}`}>
                                <CalendarDays size={16} />
                                <span>تاريخ الإخطار</span>
                            </div>
                            <div className="mt-2" dir="ltr">{notice.noticeDate || '-'}</div>
                            <div className={`mt-4 flex items-center gap-2 font-bold ${mainText}`}>
                                <CalendarDays size={16} />
                                <span>تاريخ السريان</span>
                            </div>
                            <div className="mt-2" dir="ltr">{notice.effectiveDate || '-'}</div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className={`rounded-3xl border p-4 ${surface}`}>
                            <div className={`flex items-center gap-2 text-sm font-bold ${mutedText}`}>
                                <Building2 size={16} />
                                <span>الشركة</span>
                            </div>
                            <div className={`mt-2 text-xl font-extrabold break-words ${mainText}`}>{notice.companyName || '-'}</div>
                        </div>
                        <div className={`rounded-3xl border p-4 ${surface}`}>
                            <div className={`text-sm font-bold ${mutedText}`}>اسم العميل / المسؤول</div>
                            <div className={`mt-2 text-xl font-extrabold break-words ${mainText}`}>{notice.clientName || '-'}</div>
                        </div>
                    </div>

                    <p className={`rounded-3xl p-5 text-[15px] leading-8 whitespace-pre-wrap ${softSurface} ${bodyText}`}>
                        {notice.intro}
                    </p>

                    <div className={`overflow-hidden rounded-3xl border ${forceLight ? 'border-slate-200' : 'border-slate-200 dark:border-white/10'}`}>
                        <div className="grid grid-cols-12 bg-slate-950 px-4 py-3 text-xs font-bold text-white">
                            <div className="col-span-5">الخدمة</div>
                            <div className="col-span-2 text-center">السعر السابق</div>
                            <div className="col-span-2 text-center">السعر الجديد</div>
                            <div className="col-span-3 text-left">الزيادة</div>
                        </div>

                        {items.map((item, index) => {
                            const oldPrice = Number(item.oldPrice || 0);
                            const newPrice = Number(item.newPrice || 0);
                            const diff = newPrice - oldPrice;

                            return (
                                <div key={`${item.serviceName}-${index}`} className={`grid grid-cols-12 gap-2 border-t px-4 py-4 text-sm ${rowSurface}`}>
                                    <div className="col-span-5 min-w-0">
                                        <div className={`font-bold break-words ${mainText}`}>{item.serviceName || '-'}</div>
                                        {item.notes ? <div className={`mt-1 text-xs break-words ${mutedText}`}>{item.notes}</div> : null}
                                    </div>
                                    <div className="col-span-2 text-center font-semibold">{oldPrice.toLocaleString()} {currency}</div>
                                    <div className="col-span-2 text-center font-extrabold text-primary-600">{newPrice.toLocaleString()} {currency}</div>
                                    <div className={`col-span-3 text-left font-extrabold ${diff >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                                        {diff >= 0 ? '+' : ''}{diff.toLocaleString()} {currency}
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className={`rounded-3xl p-4 ${forceLight ? 'bg-slate-100' : 'bg-slate-100 dark:bg-white/5'}`}>
                            <div className={`text-xs font-bold ${mutedText}`}>إجمالي السعر السابق</div>
                            <div className="mt-2 text-xl font-extrabold">{totalOld.toLocaleString()} {currency}</div>
                        </div>
                        <div className="rounded-3xl bg-primary-50 p-4 text-primary-700 dark:bg-primary-500/10 dark:text-primary-200">
                            <div className="text-xs font-bold">إجمالي السعر الجديد</div>
                            <div className="mt-2 text-xl font-extrabold">{totalNew.toLocaleString()} {currency}</div>
                        </div>
                        <div className="rounded-3xl bg-emerald-50 p-4 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-200">
                            <div className="text-xs font-bold">نسبة الزيادة التقريبية</div>
                            <div className="mt-2 text-xl font-extrabold">{increasePercent.toFixed(1)}%</div>
                        </div>
                    </div>

                    <div className={`border-t pt-6 ${forceLight ? 'border-slate-200' : 'border-slate-200 dark:border-white/10'}`}>
                        <p className={`mb-6 text-sm leading-7 whitespace-pre-wrap ${mutedText}`}>{notice.footerNote}</p>
                        <BrandSignature settings={settings} light />
                    </div>
                </div>
            </div>
        </div>
    );
};

const Pricing = () => {
    const { settings, clients, subClients, priceNotices, addPriceNotice, updatePriceNotice, deletePriceNotice } = useData();
    const [formData, setFormData] = useState(emptyNotice());
    const [editingId, setEditingId] = useState(null);
    const [exportOpen, setExportOpen] = useState(false);
    const [exportNotice, setExportNotice] = useState(null);
    const [isExporting, setIsExporting] = useState(false);
    const [openPanels, setOpenPanels] = useState({
        details: true,
        items: false,
        preview: false,
        saved: true,
    });
    const [expandedNoticeId, setExpandedNoticeId] = useState(null);

    const currency = settings.currency || 'EGP';
    const exportNodeId = 'pricing-notice-export';

    const companyOptions = useMemo(() => {
        const rootOptions = clients.map((client) => ({
            value: `client:${client.id}`,
            label: `${client.companyBrand || client.name} - ${client.name}`,
            companyName: client.companyBrand || client.name,
            clientName: client.name,
            clientId: client.id,
            subClientId: '',
        }));

        const branchOptions = subClients.map((subClient) => {
            const parentClient = clients.find((client) => client.id === subClient.clientId);
            return {
                value: `subClient:${subClient.id}`,
                label: `${subClient.name} - ${parentClient?.name || 'عميل غير محدد'}`,
                companyName: subClient.name,
                clientName: parentClient?.name || '',
                clientId: subClient.clientId,
                subClientId: subClient.id,
            };
        });

        return [{ value: '', label: 'اختيار يدوي / غير مسجل' }, ...rootOptions, ...branchOptions];
    }, [clients, subClients]);

    const selectedCompanyValue = formData.subClientId
        ? `subClient:${formData.subClientId}`
        : formData.clientId
          ? `client:${formData.clientId}`
          : '';

    const togglePanel = (panel) => {
        setOpenPanels((prev) => ({ ...prev, [panel]: !prev[panel] }));
    };

    const handleCompanySelect = (value) => {
        const selectedCompany = companyOptions.find((option) => option.value === value);

        if (!selectedCompany || !value) {
            setFormData((prev) => ({
                ...prev,
                clientId: '',
                subClientId: '',
            }));
            return;
        }

        setFormData((prev) => ({
            ...prev,
            clientId: selectedCompany.clientId,
            subClientId: selectedCompany.subClientId,
            companyName: selectedCompany.companyName,
            clientName: selectedCompany.clientName,
        }));
    };

    const summary = useMemo(() => {
        const notices = priceNotices || [];
        const latest = notices
            .slice()
            .sort((first, second) => (second.updatedAt || '').localeCompare(first.updatedAt || ''))[0];

        return {
            count: notices.length,
            companies: new Set(notices.map((notice) => notice.companyName).filter(Boolean)).size,
            latestCompany: latest?.companyName || 'لا يوجد',
        };
    }, [priceNotices]);

    const updateItem = (index, key, value) => {
        setFormData((prev) => ({
            ...prev,
            items: prev.items.map((item, currentIndex) =>
                currentIndex === index ? { ...item, [key]: value } : item
            ),
        }));
    };

    const addItem = () => {
        setFormData((prev) => ({
            ...prev,
            items: [...prev.items, { serviceName: '', oldPrice: 0, newPrice: 0, notes: '' }],
        }));
    };

    const removeItem = (index) => {
        setFormData((prev) => ({
            ...prev,
            items: prev.items.filter((_, currentIndex) => currentIndex !== index),
        }));
    };

    const resetForm = () => {
        setFormData(emptyNotice());
        setEditingId(null);
        setExportOpen(false);
        setExpandedNoticeId(null);
        setOpenPanels((prev) => ({ ...prev, details: true, items: false, preview: false }));
    };

    const handleSave = async (event) => {
        event.preventDefault();
        const payload = {
            ...formData,
            items: formData.items.map((item) => ({
                ...item,
                oldPrice: Number(item.oldPrice || 0),
                newPrice: Number(item.newPrice || 0),
            })),
        };

        if (editingId) {
            await updatePriceNotice(editingId, payload);
        } else {
            await addPriceNotice(payload);
        }
        alert('تم حفظ إخطار التسعير بنجاح.');
    };

    const openNotice = (notice) => {
        setEditingId(notice.id);
        setFormData({
            ...emptyNotice(),
            ...notice,
            items: notice.items?.length ? notice.items : defaultItems,
        });
        setExportOpen(false);
        setExpandedNoticeId(notice.id);
        setOpenPanels((prev) => ({ ...prev, preview: true, details: true }));
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const exportAsImage = async (shareIntent = false, noticeToExport = formData) => {
        try {
            setExportOpen(false);
            setIsExporting(true);
            setExportNotice(noticeToExport);

            // Let state update and paint offscreen element
            await new Promise((resolve) => setTimeout(resolve, 60));

            const element = document.getElementById(exportNodeId);
            if (!element) throw new Error('Export element not found');

            const filename = safeFilename(`pricing_notice_${noticeToExport.companyName || noticeToExport.clientName || 'notice'}`, 'png');
            const shareText = `إخطار زيادة تسعيرة من ${settings.studioName || 'Zimam'} إلى ${noticeToExport.companyName || noticeToExport.clientName || 'العميل'}`;

            await handleExportImage({
                element,
                filename,
                title: 'إخطار زيادة تسعيرة',
                shareText,
                shareIntent: shareIntent ? 'share' : null,
                scale: 2,
            });
        } catch (error) {
            console.error('Pricing notice image export error:', error);
            alert('حدث خطأ أثناء تصدير الصورة.');
        } finally {
            setIsExporting(false);
        }
    };

    const exportAsPDF = async (noticeToExport = formData) => {
        try {
            setExportOpen(false);
            setIsExporting(true);
            setExportNotice(noticeToExport);

            // Let state update and paint offscreen element
            await new Promise((resolve) => setTimeout(resolve, 60));

            const element = document.getElementById(exportNodeId);
            if (!element) throw new Error('Export element not found');

            const filename = safeFilename(`pricing_notice_${noticeToExport.companyName || noticeToExport.clientName || 'notice'}`, 'pdf');

            await handleExportPDF({
                element,
                filename,
                scale: 2,
            });
        } catch (error) {
            console.error('Pricing notice PDF export error:', error);
            alert('حدث خطأ أثناء إنشاء ملف PDF.');
        } finally {
            setIsExporting(false);
        }
    };

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <GlassCard className="premium-card p-5">
                    <div className="flex items-start justify-between gap-4">
                        <div>
                            <p className="text-sm text-slate-500 dark:text-slate-400">إخطارات محفوظة</p>
                            <p className="mt-2 text-3xl font-extrabold">{summary.count}</p>
                        </div>
                        <div className="icon-badge"><BadgeDollarSign size={20} /></div>
                    </div>
                </GlassCard>
                <GlassCard className="premium-card p-5">
                    <p className="text-sm text-slate-500 dark:text-slate-400">شركات تم التسعير لها</p>
                    <p className="mt-2 text-3xl font-extrabold">{summary.companies}</p>
                </GlassCard>
                <GlassCard className="premium-card p-5">
                    <p className="text-sm text-slate-500 dark:text-slate-400">آخر شركة</p>
                    <p className="mt-2 text-xl font-extrabold break-words">{summary.latestCompany}</p>
                </GlassCard>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-5 gap-5">
                <form onSubmit={handleSave} className="xl:col-span-2 space-y-4">
                    <CollapsiblePanel
                        title={editingId ? 'تعديل إخطار تسعير' : 'إخطار تسعير جديد'}
                        subtitle="بيانات الجهة والتواريخ ونص الإخطار."
                        icon={Building2}
                        isOpen={openPanels.details}
                        onToggle={() => togglePanel('details')}
                        action={
                            <Button type="button" variant="secondary" onClick={(event) => { event.stopPropagation(); resetForm(); }} className="px-3">
                                <Plus size={16} />
                            </Button>
                        }
                    >
                        <div className="space-y-4">
                            <Select
                                label="اختيار الشركة / الجهة من العملاء"
                                options={companyOptions}
                                value={selectedCompanyValue}
                                onChange={(event) => handleCompanySelect(event.target.value)}
                            />

                            <Input label="عنوان الإخطار" value={formData.title} onChange={(event) => setFormData({ ...formData, title: event.target.value })} />
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <Input label="اسم الشركة / الجهة" value={formData.companyName} onChange={(event) => setFormData({ ...formData, companyName: event.target.value })} required />
                                <Input label="اسم العميل / المسؤول" value={formData.clientName} onChange={(event) => setFormData({ ...formData, clientName: event.target.value })} />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <Input label="تاريخ الإخطار" type="date" value={formData.noticeDate} onChange={(event) => setFormData({ ...formData, noticeDate: event.target.value })} />
                                <Input label="تاريخ تطبيق الزيادة" type="date" value={formData.effectiveDate} onChange={(event) => setFormData({ ...formData, effectiveDate: event.target.value })} />
                            </div>
                            <Input label="نص الإخطار" as="textarea" rows="4" value={formData.intro} onChange={(event) => setFormData({ ...formData, intro: event.target.value })} />
                        </div>
                    </CollapsiblePanel>

                    <CollapsiblePanel
                        title="بنود الأسعار"
                        subtitle={`${formData.items.length} بند. افتح لتعديل الأسعار القديمة والجديدة.`}
                        icon={BadgeDollarSign}
                        isOpen={openPanels.items}
                        onToggle={() => togglePanel('items')}
                        action={
                            <button type="button" onClick={(event) => { event.stopPropagation(); addItem(); }} className="action-pill">
                                <Plus size={15} />
                                بند
                            </button>
                        }
                    >
                        <div className="space-y-4">
                            {formData.items.map((item, index) => (
                                <div key={index} className="rounded-3xl border border-slate-200/80 bg-slate-50/80 p-4 dark:border-white/10 dark:bg-white/5 space-y-3">
                                    <div className="flex items-center justify-between gap-3">
                                        <div className="text-sm font-bold">خدمة {index + 1}</div>
                                        <button type="button" onClick={() => removeItem(index)} className="text-slate-400 hover:text-rose-500">
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                    <Input label="اسم الخدمة" value={item.serviceName} onChange={(event) => updateItem(index, 'serviceName', event.target.value)} />
                                    <div className="grid grid-cols-2 gap-3">
                                        <Input label={`السعر السابق (${currency})`} type="number" value={item.oldPrice} onChange={(event) => updateItem(index, 'oldPrice', event.target.value)} />
                                        <Input label={`السعر الجديد (${currency})`} type="number" value={item.newPrice} onChange={(event) => updateItem(index, 'newPrice', event.target.value)} />
                                    </div>
                                    <Input label="ملاحظة مختصرة" value={item.notes || ''} onChange={(event) => updateItem(index, 'notes', event.target.value)} />
                                </div>
                            ))}

                            <Input label="نص ختامي" as="textarea" rows="3" value={formData.footerNote} onChange={(event) => setFormData({ ...formData, footerNote: event.target.value })} />

                            <div className="flex flex-col sm:flex-row gap-3 pt-2">
                                <Button type="submit" className="w-full">
                                    <Save size={18} />
                                    حفظ الإخطار
                                </Button>
                                <div className="relative w-full">
                                    <Button
                                        type="button"
                                        variant="secondary"
                                        disabled={isExporting}
                                        onClick={() => setExportOpen((prev) => !prev)}
                                        className="w-full"
                                    >
                                        {isExporting ? <Loader2 size={18} className="animate-spin" /> : <Share2 size={18} />}
                                        <span>{isExporting ? 'جاري المعالجة...' : 'تصدير ومشاركة'}</span>
                                    </Button>
                                    {exportOpen ? (
                                        <div className="absolute top-full left-0 right-0 z-40 mt-2 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-white/10 dark:bg-slate-800">
                                            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-white/5">
                                                <span className="text-sm font-bold">خيارات الإخطار</span>
                                                <button type="button" onClick={() => setExportOpen(false)} className="text-slate-400 hover:text-slate-700 dark:hover:text-white">
                                                    <X size={16} />
                                                </button>
                                            </div>
                                            <button type="button" onClick={() => exportAsImage(true)} className="flex w-full items-center gap-2 px-4 py-3 text-sm hover:bg-slate-50 dark:hover:bg-white/5">
                                                <Send size={16} className="text-emerald-500" />
                                                إرسال كصورة
                                            </button>
                                            <button type="button" onClick={() => exportAsImage(false)} className="flex w-full items-center gap-2 border-t border-slate-100 px-4 py-3 text-sm hover:bg-slate-50 dark:border-white/5 dark:hover:bg-white/5">
                                                <ImageIcon size={16} className="text-indigo-500" />
                                                تحميل صورة
                                            </button>
                                            <button type="button" onClick={() => exportAsPDF()} className="flex w-full items-center gap-2 border-t border-slate-100 px-4 py-3 text-sm hover:bg-slate-50 dark:border-white/5 dark:hover:bg-white/5">
                                                <Download size={16} className="text-rose-500" />
                                                تحميل PDF
                                            </button>
                                        </div>
                                    ) : null}
                                </div>
                            </div>
                        </div>
                    </CollapsiblePanel>
                </form>

                <div className="xl:col-span-3 space-y-4">
                    <CollapsiblePanel
                        title="معاينة إخطار التسعير"
                        subtitle={formData.companyName ? `${formData.companyName} - ${formData.noticeDate || '-'}` : 'افتح لمراجعة شكل الإخطار قبل المشاركة.'}
                        icon={ImageIcon}
                        isOpen={openPanels.preview}
                        onToggle={() => togglePanel('preview')}
                    >
                        <PriceNoticeSheet notice={formData} settings={settings} />
                    </CollapsiblePanel>

                    <GlassCard className="p-0 overflow-hidden">
                        <div className="section-head">
                            <div>
                                <h3 className="font-bold">إخطارات محفوظة</h3>
                                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">افتح أي إخطار قديم وعدله أو صدره من جديد.</p>
                            </div>
                        </div>

                        <div className="divide-y divide-slate-200 dark:divide-white/10">
                            {(priceNotices || []).length === 0 ? (
                                <div className="p-8 text-center text-slate-500">لا توجد إخطارات تسعير محفوظة بعد.</div>
                            ) : (
                                priceNotices
                                    .slice()
                                    .sort((first, second) => (second.updatedAt || '').localeCompare(first.updatedAt || ''))
                                    .map((notice) => {
                                        const isExpanded = expandedNoticeId === notice.id;

                                        return (
                                            <div key={notice.id} className="p-4">
                                                <button
                                                    type="button"
                                                    onClick={() => setExpandedNoticeId(isExpanded ? null : notice.id)}
                                                    className="flex w-full flex-col gap-3 text-right sm:flex-row sm:items-center sm:justify-between"
                                                >
                                                    <div className="min-w-0">
                                                        <div className="font-bold text-slate-900 dark:text-white break-words">{notice.companyName || 'شركة بدون اسم'}</div>
                                                        <div className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                                                            {notice.clientName || 'بدون مسؤول محدد'} • {notice.noticeDate || '-'}
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-2 text-sm font-semibold text-primary-500">
                                                        <span>{isExpanded ? 'إخفاء' : 'فتح الإخطار'}</span>
                                                        <ChevronDown size={16} className={`transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                                                    </div>
                                                </button>

                                                {isExpanded ? (
                                                    <div className="mt-4 space-y-4">
                                                        <PriceNoticeSheet notice={notice} settings={settings} />

                                                        <div className="flex flex-col gap-2 sm:flex-row">
                                                            <Button type="button" variant="secondary" onClick={() => openNotice(notice)} className="w-full sm:w-auto">
                                                                <Edit2 size={16} />
                                                                تعديل
                                                            </Button>
                                                            <Button
                                                                type="button"
                                                                disabled={isExporting}
                                                                onClick={() => exportAsImage(true, notice)}
                                                                className="w-full sm:w-auto"
                                                            >
                                                                <Send size={16} />
                                                                مشاركة صورة
                                                            </Button>
                                                            <Button
                                                                type="button"
                                                                variant="secondary"
                                                                disabled={isExporting}
                                                                onClick={() => exportAsImage(false, notice)}
                                                                className="w-full sm:w-auto"
                                                            >
                                                                <ImageIcon size={16} />
                                                                تحميل صورة
                                                            </Button>
                                                            <Button
                                                                type="button"
                                                                variant="secondary"
                                                                disabled={isExporting}
                                                                onClick={() => exportAsPDF(notice)}
                                                                className="w-full sm:w-auto"
                                                            >
                                                                <Download size={16} />
                                                                PDF
                                                            </Button>
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    if (window.confirm('هل تريد حذف إخطار التسعير؟')) deletePriceNotice(notice.id);
                                                                }}
                                                                className="action-pill justify-center rounded-xl px-4 text-rose-500 hover:text-rose-600"
                                                            >
                                                                <Trash2 size={16} />
                                                                حذف
                                                            </button>
                                                        </div>
                                                    </div>
                                                ) : null}
                                            </div>
                                        );
                                    })
                            )}
                        </div>
                    </GlassCard>
                </div>
            </div>

            {/* Hidden offscreen export node for crystal clear high resolution rendering */}
            <div
                style={{
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    width: '960px',
                    zIndex: -9999,
                    opacity: 0,
                    pointerEvents: 'none',
                }}
                aria-hidden="true"
            >
                <div id={exportNodeId} className="w-[960px] bg-white p-2" dir="rtl">
                    <PriceNoticeSheet notice={exportNotice || formData} settings={settings} forceLight />
                </div>
            </div>
        </div>
    );
};

export default Pricing;
