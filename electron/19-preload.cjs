// Exposes the few desktop features the web app needs. The page detects the desktop build
// through `window.zimamDesktop` (Capacitor.isNativePlatform() stays false here).
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('zimamDesktop', {
    isDesktop: true,
    platform: process.platform,
    /** Shows a save dialog (starting in Downloads) and writes the file. Resolves to the path, or null if cancelled. */
    saveFile: (filename, data, options = {}) =>
        ipcRenderer.invoke('zimam:save-file', { filename, data, reveal: Boolean(options.reveal) }),
    openExternal: (url) => ipcRenderer.invoke('zimam:open-external', url),
});
