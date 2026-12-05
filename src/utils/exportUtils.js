import html2canvas from 'html2canvas-pro';
import { jsPDF } from 'jspdf';
import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';
import { Directory, Filesystem } from '@capacitor/filesystem';

const ARABIC_TEXT = /[؀-ۿ]/;
const EXPORT_WINDOW_WIDTH = 1200;
const FONT_WAIT_MS = 5000;

export const safeFilename = (value, extension) => {
    const clean = String(value || 'file')
        .replace(/[/?%*:|"<>\\]/g, '-')
        .replace(/\s+/g, '_');
    return `${clean}.${extension}`;
};

/** Converts a local phone number to the international form wa.me expects (Egypt by default). */
export const toWhatsappNumber = (phone) => {
    const digits = String(phone || '').replace(/[^0-9]/g, '');
    if (!digits) return '';
    if (digits.startsWith('00')) return digits.slice(2);
    if (digits.startsWith('0')) return `20${digits.slice(1)}`;
    return digits;
};

export const blobToBase64 = (blob) =>
    new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
            const result = reader.result;
            if (typeof result !== 'string') {
                reject(new Error('Unable to convert blob to base64'));
                return;
            }
            resolve(result.split(',')[1]);
        };
        reader.onerror = reject;
        reader.readAsDataURL(blob);
    });

export const writeBlobToDevice = async (blob, filename, directory = Directory.Documents) => {
    const base64 = await blobToBase64(blob);
    const result = await Filesystem.writeFile({
        path: filename,
        data: base64,
        directory,
        recursive: true,
    });
    return result.uri;
};

/** The Windows desktop app (Electron) exposes this from electron/preload.cjs. */
const getDesktop = () => (typeof window !== 'undefined' ? window.zimamDesktop : null);
export const isDesktopApp = () => Boolean(getDesktop()?.isDesktop);

/** Desktop: save dialog starting in Downloads. Resolves to the saved path, or null when cancelled. */
const saveFileOnDesktop = async (blob, filename, { reveal = false } = {}) => {
    const data = new Uint8Array(await blob.arrayBuffer());
    return getDesktop().saveFile(filename, data, { reveal });
};

export const downloadBlobInBrowser = (blob, filename) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = filename;
    link.href = url;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 30000);
};

// requestAnimationFrame never fires while the page is hidden, so it must not be awaited on its own.
const waitForPaint = () =>
    new Promise((resolve) => {
        const timer = setTimeout(resolve, 250);
        requestAnimationFrame(() => {
            clearTimeout(timer);
            setTimeout(resolve, 100);
        });
    });

/**
 * Loads the fonts a document uses for the text under `root`.
 * html2canvas takes word positions from the layout of its private copy of the page, but draws
 * with the real fonts. A copy still on a fallback font therefore spreads words apart, so
 * `document.fonts.ready` is not enough: it can resolve before the copy has requested its fonts.
 */
export const waitForFonts = async (doc, root) => {
    if (!doc.fonts?.load) return;

    const view = doc.defaultView || window;
    const textByFont = new Map();
    [root, ...root.querySelectorAll('*')].forEach((node) => {
        const text = [...node.childNodes]
            .filter((child) => child.nodeType === Node.TEXT_NODE)
            .map((child) => child.textContent)
            .join('')
            .trim();
        if (!text) return;

        const style = view.getComputedStyle(node);
        const font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        textByFont.set(font, (textByFont.get(font) || '') + text);
    });

    const loading = Promise.allSettled([...textByFont].map(([font, text]) => doc.fonts.load(font, text)));
    await Promise.race([loading, new Promise((resolve) => setTimeout(resolve, FONT_WAIT_MS))]);
};

const STYLE_WAIT_MS = 3000;

/**
 * html2canvas does not wait for the stylesheets of its private copy of the page. When the copy
 * fetches them slowly, or cannot fetch them (a tab left open across a new deployment), the
 * document is drawn unstyled. The page itself already has them, so their rules are copied in.
 */
const isStylesheetMissing = (link) => {
    try {
        // A failed load can leave an empty sheet rather than none.
        return !link.sheet || link.sheet.cssRules.length === 0;
    } catch {
        return false; // Another origin's sheet that did load.
    }
};

const restoreStylesheets = async (clonedDoc) => {
    const missing = [...clonedDoc.querySelectorAll('link[rel="stylesheet"]')].filter(isStylesheetMissing);

    const loads = missing.map((link) => {
        const source = [...document.styleSheets].find((sheet) => sheet.href === link.href);
        let cssText;
        try {
            cssText = [...source.cssRules].map((rule) => rule.cssText).join('\n');
        } catch {
            return null; // Not loaded in the page either, or another origin's: nothing to copy.
        }

        const style = clonedDoc.createElement('style');
        if (link.media) style.media = link.media;
        // Resolves once imported sheets (Google Fonts) have loaded too.
        const loaded = new Promise((resolve) => {
            style.onload = resolve;
            style.onerror = resolve;
        });
        style.textContent = cssText;
        link.replaceWith(style);
        return loaded;
    });

    const pending = loads.filter(Boolean);
    if (pending.length) {
        await Promise.race([Promise.all(pending), new Promise((resolve) => setTimeout(resolve, STYLE_WAIT_MS))]);
    }
};

/**
 * Prepares html2canvas' private copy of the page:
 * - fills in stylesheets the copy could not load;
 * - drops dark mode, because documents are always exported on white;
 * - clears letter-spacing on Arabic text, because html2canvas then draws letter by letter
 *   and the letters stop connecting;
 * - waits for its fonts, so words are measured with the font they are drawn with;
 * - records where blocks end, so PDF pages can break between rows.
 */
const prepareClone = async (clonedDoc, clonedElement, breakpoints) => {
    await restoreStylesheets(clonedDoc);
    clonedDoc.documentElement.classList.remove('dark');

    clonedElement.querySelectorAll('*').forEach((node) => {
        if (ARABIC_TEXT.test(node.textContent || '')) node.style.letterSpacing = '0';
    });

    await waitForFonts(clonedDoc, clonedElement);

    const top = clonedElement.getBoundingClientRect().top;
    clonedElement.querySelectorAll('[data-pdf-block]').forEach((block) => {
        breakpoints.push(block.getBoundingClientRect().bottom - top);
    });
};

export const captureNodeToCanvas = async (element, options = {}) => {
    if (!element) {
        throw new Error('Export element not found');
    }

    await waitForFonts(document, element);
    await waitForPaint();

    const scale = options.scale || 2;
    const breakpoints = [];
    const canvas = await html2canvas(element, {
        useCORS: true,
        allowTaint: false,
        logging: false,
        imageTimeout: 15000,
        scrollX: 0,
        scrollY: 0,
        // Keeps the desktop layout even when exporting from a phone.
        windowWidth: EXPORT_WINDOW_WIDTH,
        ...options,
        scale,
        backgroundColor: options.backgroundColor || '#ffffff',
        onclone: (clonedDoc, clonedElement) => prepareClone(clonedDoc, clonedElement, breakpoints),
    });

    canvas.pdfBreakpoints = breakpoints.map((value) => value * scale).sort((a, b) => a - b);
    return canvas;
};

export const canvasToBlob = (canvas, type = 'image/png', quality = 0.95) =>
    new Promise((resolve, reject) => {
        canvas.toBlob(
            (blob) => {
                if (!blob) {
                    reject(new Error('Canvas to Blob conversion failed'));
                    return;
                }
                resolve(blob);
            },
            type,
            quality
        );
    });

const sliceCanvas = (canvas, start, end) => {
    const slice = document.createElement('canvas');
    slice.width = canvas.width;
    slice.height = Math.ceil(end - start);
    const context = slice.getContext('2d');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, slice.width, slice.height);
    context.drawImage(canvas, 0, -start);
    return slice;
};

export const exportCanvasToPDF = (canvas, options = {}) => {
    const pdf = new jsPDF({
        orientation: options.orientation || 'portrait',
        unit: 'mm',
        format: 'a4',
    });

    const margin = options.margin ?? 8;
    const contentWidth = pdf.internal.pageSize.getWidth() - margin * 2;
    const contentHeight = pdf.internal.pageSize.getHeight() - margin * 2;
    const pixelsPerMm = canvas.width / contentWidth;
    const pageHeightPx = contentHeight * pixelsPerMm;
    const breakpoints = canvas.pdfBreakpoints || [];

    let start = 0;
    let isFirstPage = true;

    while (start < canvas.height - 1) {
        let end = Math.min(start + pageHeightPx, canvas.height);

        if (end < canvas.height) {
            // Break after the last whole block, unless that would leave most of the page empty.
            const safeBreak = breakpoints
                .filter((point) => point > start + pageHeightPx * 0.4 && point <= end)
                .pop();
            if (safeBreak) end = safeBreak;
        }

        if (!isFirstPage) pdf.addPage();
        isFirstPage = false;

        const slice = sliceCanvas(canvas, start, end);
        pdf.addImage(slice.toDataURL('image/jpeg', 0.92), 'JPEG', margin, margin, contentWidth, (end - start) / pixelsPerMm);
        start = end;
    }

    return pdf.output('blob');
};

const isShareCancelled = (error) => /cancel|abort/i.test(`${error?.name || ''} ${error?.message || ''}`);

const shareFileOnDevice = async (blob, filename, title, text) => {
    const uri = await writeBlobToDevice(blob, filename, Directory.Cache);
    try {
        await Share.share({ title, text, files: [uri], dialogTitle: title });
    } catch (error) {
        if (!isShareCancelled(error)) throw error;
    }
};

// Older Android versions refuse writes to Documents; the share sheet still lets the user keep the file.
const saveFileOnDevice = async (blob, filename, title) => {
    const path = `Zimam/${Date.now()}_${filename}`;
    try {
        await writeBlobToDevice(blob, path, Directory.Documents);
    } catch (error) {
        console.warn('Saving to Documents failed, opening the share sheet instead', error);
        await shareFileOnDevice(blob, filename, title, '');
        return;
    }
    alert(`تم حفظ الملف في مجلد المستندات:\nDocuments/${path}`);
};

const usesTouchScreen = () => Boolean(window.matchMedia?.('(pointer: coarse)').matches);

const shareFileOnWeb = async (blob, filename, title, text) => {
    if (!navigator.share || !usesTouchScreen()) return false;
    const file = new File([blob], filename, { type: blob.type });
    if (navigator.canShare && !navigator.canShare({ files: [file] })) return false;
    try {
        await navigator.share({ title, text, files: [file] });
    } catch (error) {
        // The browser may reject when capturing took too long; the caller falls back to a download.
        if (error?.name !== 'AbortError') return false;
    }
    return true;
};

const buildChatUrl = (shareIntent, text, phone) => {
    if (shareIntent === 'whatsapp') {
        return `https://wa.me/${toWhatsappNumber(phone)}?text=${encodeURIComponent(text)}`;
    }
    if (shareIntent === 'telegram') {
        return `https://t.me/share/url?url=${encodeURIComponent(text)}`;
    }
    return null;
};

export const handleExportImage = async ({
    element,
    filename,
    title = 'مستند',
    shareText = '',
    shareIntent = null,
    phone = '',
    scale = 2,
    backgroundColor = '#ffffff',
}) => {
    const isNative = Capacitor.isNativePlatform();
    const isDesktop = isDesktopApp();
    const chatUrl = isNative ? null : buildChatUrl(shareIntent, shareText, phone);

    // Browsers only allow popups during the click itself, so the tab opens before the slow capture.
    // The desktop app opens chats in the default browser instead, which has no such limit.
    const shouldOpenChatFirst = Boolean(chatUrl) && !isDesktop && !(navigator.share && usesTouchScreen());
    const chatWindow = shouldOpenChatFirst ? window.open('about:blank', '_blank') : null;

    let blob;
    try {
        const canvas = await captureNodeToCanvas(element, { scale, backgroundColor });
        blob = await canvasToBlob(canvas);
    } catch (error) {
        chatWindow?.close();
        throw error;
    }

    if (isNative) {
        if (shareIntent) await shareFileOnDevice(blob, filename, title, shareText);
        else await saveFileOnDevice(blob, filename, title);
        return blob;
    }

    if (isDesktop) {
        // Sharing shows the saved file in Explorer, ready to drag into the chat.
        const savedPath = await saveFileOnDesktop(blob, filename, { reveal: Boolean(shareIntent) });
        if (savedPath && chatUrl) {
            await getDesktop().openExternal(chatUrl);
            alert('تم حفظ صورة الفاتورة. اسحبها من المجلد اللي اتفتح إلى المحادثة في المتصفح.');
        }
        return blob;
    }

    if (shareIntent && !shouldOpenChatFirst && (await shareFileOnWeb(blob, filename, title, shareText))) {
        return blob;
    }

    downloadBlobInBrowser(blob, filename);

    if (chatUrl) {
        if (chatWindow) chatWindow.location.href = chatUrl;
        else window.open(chatUrl, '_blank');
        alert('تم تنزيل صورة الفاتورة. أرفقها في المحادثة اللي اتفتحت.');
    }

    return blob;
};

export const handleExportPDF = async ({
    element,
    filename,
    title = 'مستند',
    shareText = '',
    share = false,
    scale = 2,
    backgroundColor = '#ffffff',
}) => {
    const canvas = await captureNodeToCanvas(element, { scale, backgroundColor });
    const pdfBlob = exportCanvasToPDF(canvas);

    if (Capacitor.isNativePlatform()) {
        if (share) await shareFileOnDevice(pdfBlob, filename, title, shareText);
        else await saveFileOnDevice(pdfBlob, filename, title);
        return pdfBlob;
    }

    if (isDesktopApp()) {
        await saveFileOnDesktop(pdfBlob, filename, { reveal: share });
        return pdfBlob;
    }

    downloadBlobInBrowser(pdfBlob, filename);
    return pdfBlob;
};
