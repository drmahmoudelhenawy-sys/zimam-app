import React from 'react';
import { useData } from '../context/DataContext';
import { GlassCard } from '../components/ui/GlassCard';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import BrandSignature, { signatureFontOptions } from '../components/shared/BrandSignature';
import AppLogo from '../components/shared/AppLogo';
import { Settings as SettingsIcon, Save, Archive, Download, Upload, ImagePlus, Trash2 } from 'lucide-react';

const Settings = () => {
    const { settings, setSettings, exportData, importData } = useData();

    const handleImport = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            const success = importData(event.target.result);
            if (success) {
                alert('تم استعادة النسخة الاحتياطية بنجاح!');
                window.location.reload();
            } else {
                alert('فشل استيراد الملف. تأكد من أنه ملف نسخة احتياطية صالح.');
            }
        };
        reader.readAsText(file);
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        setSettings((prev) => ({ ...prev, [name]: value }));
    };

    const handleLogoUpload = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            if (typeof event.target?.result !== 'string') return;
            setSettings((prev) => ({
                ...prev,
                logoDataUrl: event.target.result,
            }));
        };
        reader.readAsDataURL(file);
        e.target.value = '';
    };

    const handleLogoRemove = () => {
        setSettings((prev) => ({
            ...prev,
            logoDataUrl: '',
        }));
    };

    const handleSave = (e) => {
        e.preventDefault();
        alert('تم حفظ الإعدادات بنجاح!');
    };

    return (
        <div className="max-w-4xl mx-auto space-y-6">
            <div className="flex items-center gap-3 mb-6">
                <div className="p-3 bg-primary-100 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400 rounded-2xl">
                    <SettingsIcon size={24} />
                </div>
                <div>
                    <h2 className="text-2xl font-bold">إعدادات النظام</h2>
                    <p className="text-slate-500">بيانات الهوية والفواتير والعروض</p>
                </div>
            </div>

            <form onSubmit={handleSave} className="space-y-6">
                <GlassCard>
                    <h3 className="font-bold text-lg mb-4 border-b border-slate-200 dark:border-white/10 pb-4">بيانات الاستوديو</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <Input label="اسم الاستوديو أو المصمم" name="studioName" value={settings.studioName || ''} onChange={handleChange} required />
                        <Input label="رقم الهاتف الأساسي" dir="ltr" className="text-right" name="phone" value={settings.phone || ''} onChange={handleChange} />
                        <Input label="البريد الإلكتروني" dir="ltr" className="text-right" name="email" type="email" value={settings.email || ''} onChange={handleChange} />
                        <Input label="العنوان" name="address" value={settings.address || ''} onChange={handleChange} />
                        <Input label="اسم التوقيع" name="signatureName" value={settings.signatureName || ''} onChange={handleChange} containerClassName="md:col-span-2" />
                    </div>

                    <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="flex flex-col gap-1.5">
                            <label className="text-sm font-medium text-slate-700 dark:text-slate-300">خط التوقيع</label>
                            <select
                                name="signatureFont"
                                value={settings.signatureFont || 'script'}
                                onChange={handleChange}
                                className="glass-input text-slate-900 dark:text-white bg-white/60 dark:bg-slate-900/50"
                            >
                                {signatureFontOptions.map((option) => (
                                    <option key={option.value} value={option.value} className="bg-white dark:bg-slate-800">
                                        {option.label}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="flex flex-col gap-1.5">
                            <label className="text-sm font-medium text-slate-700 dark:text-slate-300">لون التوقيع</label>
                            <div className="glass-input flex items-center gap-3">
                                <input
                                    type="color"
                                    name="signatureColor"
                                    value={settings.signatureColor || '#0f172a'}
                                    onChange={handleChange}
                                    className="h-10 w-14 cursor-pointer rounded-lg border-0 bg-transparent p-0"
                                />
                                <span className="text-sm text-slate-500 dark:text-slate-400">{settings.signatureColor || '#0f172a'}</span>
                            </div>
                        </div>
                    </div>

                    <div className="mt-6 rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-white/5 p-5">
                        <div className="mb-3">
                            <h4 className="font-bold text-base">معاينة التوقيع</h4>
                            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">جرب الخط واللون قبل الحفظ.</p>
                        </div>
                        <BrandSignature settings={settings} light />
                    </div>

                    <div className="mt-6 rounded-3xl border border-slate-200/80 dark:border-white/10 bg-slate-50/90 dark:bg-white/5 p-5">
                        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                            <div>
                                <h4 className="font-bold text-base">لوجو الفواتير والعروض</h4>
                                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                                    ارفع لوجو بخلفية شفافة ويفضل PNG، وسيظهر أسفل الفواتير والعروض.
                                </p>
                            </div>

                            <div className="flex flex-wrap gap-3">
                                <label htmlFor="logo-upload" className="cursor-pointer inline-flex items-center gap-2 rounded-2xl border border-slate-200 dark:border-white/10 px-4 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors">
                                    <ImagePlus size={16} />
                                    <span>{settings.logoDataUrl ? 'تغيير اللوجو' : 'رفع لوجو'}</span>
                                </label>
                                <input id="logo-upload" type="file" accept="image/png,image/webp,image/svg+xml,image/jpeg" className="hidden" onChange={handleLogoUpload} />

                                {settings.logoDataUrl ? (
                                    <button
                                        type="button"
                                        onClick={handleLogoRemove}
                                        className="inline-flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-100 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300"
                                    >
                                        <Trash2 size={16} />
                                        <span>حذف اللوجو</span>
                                    </button>
                                ) : null}
                            </div>
                        </div>

                        <div className="mt-5">
                            <div className="inline-flex rounded-[1.75rem] border border-slate-200 dark:border-white/10 bg-[linear-gradient(45deg,#f8fafc_25%,transparent_25%),linear-gradient(-45deg,#f8fafc_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#f8fafc_75%),linear-gradient(-45deg,transparent_75%,#f8fafc_75%)] dark:bg-[linear-gradient(45deg,rgba(255,255,255,0.04)_25%,transparent_25%),linear-gradient(-45deg,rgba(255,255,255,0.04)_25%,transparent_25%),linear-gradient(45deg,transparent_75%,rgba(255,255,255,0.04)_75%),linear-gradient(-45deg,transparent_75%,rgba(255,255,255,0.04)_75%)] bg-[length:20px_20px] bg-[position:0_0,0_10px,10px_-10px,-10px_0px] p-6">
                                {settings.logoDataUrl ? (
                                    <img src={settings.logoDataUrl} alt="Studio logo preview" className="h-28 w-auto max-w-[10rem] object-contain" />
                                ) : (
                                    <AppLogo className="h-28 w-auto max-w-[10rem] object-contain" />
                                )}
                            </div>
                        </div>
                    </div>
                </GlassCard>

                <GlassCard>
                    <h3 className="font-bold text-lg mb-4 border-b border-slate-200 dark:border-white/10 pb-4">تفضيلات الفواتير</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <Input label="العملة الافتراضية" name="currency" value={settings.currency || 'EGP'} onChange={handleChange} placeholder="مثال: EGP, SAR, USD" />
                        <Input label="بادئة الفاتورة (Prefix)" name="invoicePrefix" value={settings.invoicePrefix || 'INV-'} onChange={handleChange} dir="ltr" className="text-right" />
                        <Input label="الضريبة الافتراضية (%)" name="defaultTaxRate" type="number" value={settings.defaultTaxRate || 0} onChange={handleChange} />
                        <Input containerClassName="md:col-span-2" label="نص تذييل الفاتورة الافتراضي" as="textarea" rows="3" name="defaultFooterText" value={settings.defaultFooterText || ''} onChange={handleChange} />
                    </div>
                </GlassCard>

                <GlassCard className="border-indigo-100 dark:border-indigo-900/50 relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/10 rounded-full blur-3xl -mx-10 -my-10 pointer-events-none"></div>
                    <h3 className="font-bold text-lg mb-2 flex items-center gap-2"><Archive size={20} className="text-indigo-500" /> النسخ الاحتياطي</h3>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
                        حمّل نسخة من عملائك وفواتيرك وعروضك واستردها متى أردت.
                    </p>
                    <div className="flex flex-col sm:flex-row gap-4">
                        <Button type="button" onClick={exportData} className="gap-2 bg-indigo-600 hover:bg-indigo-700 text-white border-0">
                            <Download size={18} /> تحميل نسخة احتياطية
                        </Button>
                        <div className="relative">
                            <input type="file" accept=".json" id="import-file" className="hidden" onChange={handleImport} />
                            <label htmlFor="import-file" className="cursor-pointer flex items-center justify-center gap-2 px-6 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl font-medium transition-all w-full sm:w-auto border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600">
                                <Upload size={18} /> استرداد بيانات
                            </label>
                        </div>
                    </div>
                </GlassCard>

                <div className="flex justify-end gap-4">
                    <Button type="submit" className="w-full sm:w-auto"><Save size={18} /> حفظ الإعدادات</Button>
                </div>
            </form>
        </div>
    );
};

export default Settings;
