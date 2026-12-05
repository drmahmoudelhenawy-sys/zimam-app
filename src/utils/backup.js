// Backup export/import as plain functions, so they can be tested with an in-memory store (no Firestore).
// Every collection the app syncs is listed here once. `subscriptions` lives in the cloud collection "zimamSubscriptions".
export const BACKUP_COLLECTIONS = [
    { key: 'clients', cloud: 'clients' },
    { key: 'subClients', cloud: 'subClients' },
    { key: 'clientItems', cloud: 'clientItems' },
    { key: 'debts', cloud: 'debts' },
    { key: 'invoices', cloud: 'invoices' },
    { key: 'payments', cloud: 'payments' },
    { key: 'negotiations', cloud: 'negotiations' },
    { key: 'priceNotices', cloud: 'priceNotices' },
    { key: 'subscriptions', cloud: 'zimamSubscriptions' },
];

export const buildBackupPayload = (state) => {
    const payload = { backupVersion: 2, settings: state.settings };
    BACKUP_COLLECTIONS.forEach(({ key }) => {
        payload[key] = state[key] || [];
    });
    return payload;
};

// Returns the list of writes an import would make: [{ collection, id, data }] and whether settings are included.
export const planImport = (jsonText) => {
    const data = JSON.parse(jsonText);
    const writes = [];
    BACKUP_COLLECTIONS.forEach(({ key, cloud }) => {
        const rows = key === 'subscriptions' && !Array.isArray(data.subscriptions) && Array.isArray(data.expenses) ? data.expenses : data[key];
        if (!Array.isArray(rows)) return;
        rows.forEach((row) => {
            if (!row || row.id === undefined || row.id === null) return;
            writes.push({ collection: cloud, id: String(row.id), data: row });
        });
    });
    return { settings: data.settings || null, writes };
};
