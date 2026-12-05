# Zimam (زمام)

Accounting for Arabic-speaking freelancers. Zimam keeps track of clients, work items, invoices, payments and debts, month by month, in an interface that is Arabic and right-to-left from the start.

It runs as a web app, an Android app (Capacitor) and a Windows desktop app (Electron), all on one codebase and one cloud account.

> Status: a working personal project, used daily by its author to run his own freelance design business. It is small. It has no stars, no outside contributors and no downloads to point at yet. It is published so other freelancers and developers in the region can use it, fork it and improve it.

## The gap it fills

Most invoicing and accounting tools are English-first, built around subscriptions, tax regimes and bank feeds that do not match how many freelancers in Egypt and the wider Arab world work. Real life looks like this: a handful of regular clients, work billed per item or per book or per video, payments that arrive by mobile wallet or cash in uneven pieces, and invoices that are sent as an image or PDF over WhatsApp.

Arabic support in those tools is often an afterthought: broken RTL layouts, Latin digits only, PDFs that do not shape Arabic text. Zimam is built the other way round.

## What it does

- **Clients and sub-clients.** One folder per client, with sections you define (books, motion, designs, and so on).
- **Month-by-month accounting.** Every month stands alone: work counts in the month it was finished, paid or not. Subscriptions and costs are deducted from their own month only.
- **Work status you control.** Items move through in progress, done, billed, and paid. Nothing is marked paid unless you say so, and payments are never auto-allocated. You choose whether a payment goes to an invoice or to specific items.
- **Invoices.** Pick exactly which items go on an invoice, group them by section or keep a flat list, add a discount, and export as PDF or image. The client copy shows only what the client owes.
- **Debts.** Track money you owe, deducted once from total receivables.
- **Reports.** Per-client and global reports by month, split by service, with receivables.
- **Sharing.** Send invoices over WhatsApp or Telegram from the app.
- **Backup.** Export and import all data as JSON.
- **Web, Android and Windows** from the same code.

## Stack

- React 19, Vite, React Router, Tailwind CSS 4, Framer Motion
- Firebase Authentication and Firestore for sync
- jsPDF, html2canvas and html-to-image for invoice export
- Capacitor for Android, Electron for the Windows desktop app

## Run it

You need Node.js 20 or newer and your own Firebase project (free tier is enough).

1. Create a Firebase project. Enable Email/Password sign-in and create a Firestore database. Set Firestore rules so each signed-in user can only read and write their own data.
2. Copy `.env.example` to `.env` and fill in your Firebase web config.
3. Install and start:

```bash
npm install
npm run dev
```

Build the web app:

```bash
npm run build
```

### Windows desktop

```bash
npm run desktop:dev     # Vite plus Electron with hot reload
npm run desktop:build   # Windows installer in release/
```

### Android

The native `android/` project is not committed. Generate it once, then build:

```bash
npm run build
npx cap add android
npx cap sync android
npx cap open android
```

Sign release builds with your own keystore. Never commit a keystore to the repository.

## Roadmap

- Offline-first mode
- English and other UI languages next to Arabic
- Tests for the accounting rules in `src/utils`
- Multi-currency support
- Documentation for self-hosting

## Contributing

Issues and pull requests are welcome, especially from other freelancers who bill in Arabic. Please open an issue first for larger changes.

## License

MIT. See [LICENSE](LICENSE).
