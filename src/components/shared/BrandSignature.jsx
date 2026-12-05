import React from 'react';
import AppLogo from './AppLogo';

export const signatureFontOptions = [
    { value: 'romanian-signature', label: 'Script signature', fontFamily: "'Brush Script MT', 'Segoe Script', cursive" },
    { value: 'script', label: 'Script Soft', fontFamily: "'Brush Script MT', 'Segoe Script', 'Lucida Handwriting', cursive" },
    { value: 'handwritten', label: 'Handwritten', fontFamily: "'Segoe Print', 'Bradley Hand', 'Comic Sans MS', cursive" },
    { value: 'elegant', label: 'Elegant', fontFamily: "'Palatino Linotype', 'Book Antiqua', Georgia, serif" },
    { value: 'clean', label: 'Clean', fontFamily: "'Trebuchet MS', 'Segoe UI', sans-serif" },
];

const getSignatureFontFamily = (signatureFont) =>
    signatureFontOptions.find((option) => option.value === signatureFont)?.fontFamily ||
    signatureFontOptions[0].fontFamily;

const LogoImage = ({ settings, light, className }) => {
    if (settings?.logoDataUrl) {
        return <img src={settings.logoDataUrl} alt={settings?.studioName || 'Zimam'} className={className} />;
    }

    return <AppLogo variant={light ? 'color' : 'white'} className={className} />;
};

const BrandSignature = ({ settings, light = false, centered = false }) => {
    const studioName = settings?.studioName || 'Zimam';
    const phone = settings?.phone || '';
    const email = settings?.email || '';
    const metaLine = phone || email;
    const signatureName = settings?.signatureName || studioName;
    const signatureColor = settings?.signatureColor || '#0f172a';
    const signatureStyle = {
        fontFamily: getSignatureFontFamily(settings?.signatureFont),
        color: signatureColor,
    };

    if (centered) {
        return (
            <div className="flex flex-col items-center gap-3 text-center" dir="auto">
                <LogoImage settings={settings} light={light} className="h-16 w-auto max-w-[7rem] object-contain" />

                <div className="space-y-1">
                    <div className={`text-lg font-bold ${light ? 'text-slate-900' : 'text-white'}`}>{studioName}</div>
                    {metaLine ? (
                        <div className={`text-sm font-medium ${light ? 'text-slate-500' : 'text-slate-300'}`}>
                            {metaLine}
                        </div>
                    ) : null}
                </div>
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between" dir="ltr">
            <div className="flex items-center gap-3 text-left">
                <LogoImage settings={settings} light={light} className="h-16 w-auto max-w-[7rem] object-contain" />

                <div className="space-y-1">
                    <div className={`text-lg font-bold ${light ? 'text-slate-900' : 'text-white'}`}>{studioName}</div>
                    {metaLine ? (
                        <div className={`text-sm font-medium ${light ? 'text-slate-500' : 'text-slate-300'}`}>
                            {metaLine}
                        </div>
                    ) : null}
                </div>
            </div>

            <div className="text-right">
                <div className={`text-xs font-semibold uppercase tracking-[0.2em] ${light ? 'text-slate-400' : 'text-slate-500'}`}>
                    Signature
                </div>
                <div
                    className="mt-2 text-3xl leading-none"
                    style={signatureStyle}
                    dir="auto"
                >
                    {signatureName}
                </div>
            </div>
        </div>
    );
};

export default BrandSignature;
