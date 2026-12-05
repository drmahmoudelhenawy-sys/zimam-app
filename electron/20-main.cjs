// Electron main process for the Zimam desktop app (Windows).
// Serves the built web app (dist/) over a private app:// scheme so that absolute asset paths,
// BrowserRouter routes, IndexedDB (Firebase Auth persistence) and fetch all behave as on the web.
const { app, BrowserWindow, Menu, dialog, ipcMain, net, protocol, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const SCHEME = 'app';
const HOST = 'zimam';
const APP_ORIGIN = `${SCHEME}://${HOST}`;
const DIST_DIR = path.join(__dirname, '..', 'dist');
const ICON_PATH = path.join(__dirname, 'assets', 'icon.png');

// `npm run desktop:dev` passes the Vite dev server: --dev-url=http://localhost:5173
const devUrlArg = process.argv.find((arg) => arg.startsWith('--dev-url='));
const DEV_URL = devUrlArg ? devUrlArg.slice('--dev-url='.length) : null;
const START_URL = DEV_URL || `${APP_ORIGIN}/`;
const START_ORIGIN = new URL(START_URL).origin;

const EXTERNAL_PROTOCOLS = new Set(['http:', 'https:', 'mailto:', 'tel:']);

app.setAppUserModelId('com.zimam.app');

protocol.registerSchemesAsPrivileged([
    {
        scheme: SCHEME,
        privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true },
    },
]);

if (!app.requestSingleInstanceLock()) {
    app.quit();
}

let mainWindow = null;

const serveDist = (request) => {
    const { pathname } = new URL(request.url);
    const relative = decodeURIComponent(pathname).replace(/^\/+/, '');
    const filePath = path.normalize(path.join(DIST_DIR, relative));

    const insideDist = filePath === DIST_DIR || filePath.startsWith(DIST_DIR + path.sep);
    let isFile = false;
    try {
        isFile = insideDist && fs.statSync(filePath).isFile();
    } catch {
        isFile = false;
    }

    // Client-side routes (/invoices/123) have no file: hand them index.html, like the Vercel rewrite.
    const target = isFile ? filePath : path.join(DIST_DIR, 'index.html');
    return net.fetch(pathToFileURL(target).toString());
};

const openExternally = (url) => {
    try {
        if (EXTERNAL_PROTOCOLS.has(new URL(url).protocol)) {
            shell.openExternal(url);
        }
    } catch {
        // Not a URL: ignore.
    }
};

const isAppUrl = (url) => {
    try {
        return new URL(url).origin === START_ORIGIN;
    } catch {
        return false;
    }
};

const SAVE_FILTERS = {
    png: { name: 'صورة PNG', extensions: ['png'] },
    pdf: { name: 'ملف PDF', extensions: ['pdf'] },
    json: { name: 'ملف JSON', extensions: ['json'] },
};

const saveDialogOptions = (filename) => {
    const safeName = path.basename(String(filename || 'file'));
    const extension = path.extname(safeName).slice(1).toLowerCase();
    return {
        title: 'حفظ الملف',
        defaultPath: path.join(app.getPath('downloads'), safeName),
        filters: [SAVE_FILTERS[extension], { name: 'كل الملفات', extensions: ['*'] }].filter(Boolean),
    };
};

// Renderer exports (invoice image/PDF) are saved through this, so the page knows whether the
// user saved or cancelled before it opens WhatsApp/Telegram.
ipcMain.handle('zimam:save-file', async (event, { filename, data, reveal }) => {
    const owner = BrowserWindow.fromWebContents(event.sender);
    const { canceled, filePath } = await dialog.showSaveDialog(owner, saveDialogOptions(filename));
    if (canceled || !filePath) return null;

    await fs.promises.writeFile(filePath, Buffer.from(data));
    if (reveal) shell.showItemInFolder(filePath);
    return filePath;
});

ipcMain.handle('zimam:open-external', (_event, url) => openExternally(url));

const buildMenu = () => {
    const template = [
        {
            label: 'ملف',
            submenu: [{ role: 'reload', label: 'إعادة تحميل' }, { type: 'separator' }, { role: 'quit', label: 'خروج' }],
        },
        {
            label: 'تحرير',
            submenu: [
                { role: 'undo', label: 'تراجع' },
                { role: 'redo', label: 'إعادة' },
                { type: 'separator' },
                { role: 'cut', label: 'قص' },
                { role: 'copy', label: 'نسخ' },
                { role: 'paste', label: 'لصق' },
                { role: 'selectAll', label: 'تحديد الكل' },
            ],
        },
        {
            label: 'عرض',
            submenu: [
                { role: 'resetZoom', label: 'الحجم الأصلي' },
                { role: 'zoomIn', label: 'تكبير' },
                { role: 'zoomOut', label: 'تصغير' },
                { type: 'separator' },
                { role: 'togglefullscreen', label: 'ملء الشاشة' },
                { role: 'toggleDevTools', label: 'أدوات المطور' },
            ],
        },
    ];
    Menu.setApplicationMenu(Menu.buildFromTemplate(template));
};

const attachContextMenu = (contents) => {
    contents.on('context-menu', (_event, params) => {
        const items = [];
        if (params.isEditable) {
            items.push({ role: 'cut', label: 'قص' }, { role: 'copy', label: 'نسخ' }, { role: 'paste', label: 'لصق' }, { type: 'separator' }, { role: 'selectAll', label: 'تحديد الكل' });
        } else if (params.selectionText) {
            items.push({ role: 'copy', label: 'نسخ' });
        }
        if (items.length) Menu.buildFromTemplate(items).popup();
    });
};

const createWindow = () => {
    mainWindow = new BrowserWindow({
        width: 1366,
        height: 860,
        minWidth: 960,
        minHeight: 620,
        title: 'Zimam',
        icon: ICON_PATH,
        backgroundColor: '#0f172a',
        autoHideMenuBar: true,
        show: false,
        webPreferences: {
            preload: path.join(__dirname, 'preload.cjs'),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
            spellcheck: false,
        },
    });

    const contents = mainWindow.webContents;

    // window.open / target="_blank" (wa.me, t.me, links) go to the default browser, never a new app window.
    contents.setWindowOpenHandler(({ url }) => {
        openExternally(url);
        return { action: 'deny' };
    });

    contents.on('will-navigate', (event, url) => {
        if (isAppUrl(url)) return;
        event.preventDefault();
        openExternally(url);
    });

    // Plain <a download> downloads (e.g. the JSON backup): ask where to save, starting in Downloads.
    contents.session.on('will-download', (_event, item) => {
        item.setSaveDialogOptions(saveDialogOptions(item.getFilename()));
    });

    attachContextMenu(contents);

    mainWindow.once('ready-to-show', () => {
        mainWindow.maximize();
        mainWindow.show();
    });
    mainWindow.on('closed', () => {
        mainWindow = null;
    });

    mainWindow.loadURL(START_URL);
};

app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
});

app.whenReady().then(() => {
    protocol.handle(SCHEME, serveDist);
    buildMenu();
    createWindow();
});

app.on('window-all-closed', () => {
    app.quit();
});
