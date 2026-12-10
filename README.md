# GO Saudagar — Front-End Admin Dashboard (`fe-service`)

Aplikasi web **Dasbor Admin GO Saudagar** untuk memeriksa, memvalidasi, mengedit, menyetujui (Approve), dan mengekspor data barang kiriman hasil ekstraksi chatbot WhatsApp berbasis AI/ML.

---

## Tech Stack

- **Framework**: React 18 + TypeScript + Vite
- **Styling**: Tailwind CSS + desain berbasis **GO-SAUDAGAR-DASHBOARD-v4** (Figma)
- **Routing**: React Router v6
- **Data Fetching**: TanStack React Query v5 + Axios
- **Form & Validasi**: React Hook Form + Zod
- **Ikon**: Lucide React
- **Pengujian**: Vitest + React Testing Library

---

## Struktur Folder

```text
fe-service/
├── src/
│   ├── components/
│   │   ├── AppShell.tsx        # Sidebar navigasi, topbar, status sistem, drawer mobile
│   │   ├── Badges.tsx          # Badge status, tingkat risiko ML, & sumber (WhatsApp/Manual)
│   │   ├── ConfirmDialog.tsx   # Dialog konfirmasi (Approve risiko tinggi, hapus, ekspor)
│   │   └── ItemFormDrawer.tsx  # Drawer tambah/edit/validasi barang + pesan asli WhatsApp
│   ├── contexts/
│   │   ├── AuthContext.tsx     # State autentikasi JWT admin
│   │   └── ToastContext.tsx    # Notifikasi toast (sukses, error, info)
│   ├── pages/
│   │   ├── LoginPage.tsx       # Halaman login admin (/login)
│   │   ├── OverviewPage.tsx    # Ringkasan KPI & prioritas validasi (/)
│   │   ├── ItemsPage.tsx       # Daftar, filter, validasi, CRUD, & pagination (/barang)
│   │   └── ExportPage.tsx      # Pratinjau & ekspor manifes .xlsx/.csv (/ekspor)
│   ├── schemas/
│   │   └── itemSchema.ts       # Skema validasi Zod (selaras dengan API_CONTRACT.md & be-service)
│   ├── services/
│   │   └── api.ts              # Axios client, interceptor JWT, & pemetaan error API
│   ├── test/
│   │   ├── setup.ts
│   │   └── App.test.tsx        # Unit test validasi & utilitas format
│   ├── types/
│   │   └── api.ts              # Definisi tipe TypeScript untuk payload & response API
│   └── utils/
│       └── format.ts           # Format IDR, masking nomor telepon, & waktu WIB
├── .env.example
├── package.json
├── tailwind.config.js
└── vite.config.ts
```

---

## Prasyarat

- **Node.js** versi 18 atau lebih baru (disarankan v20/v22)
- **npm**
- **Back-End (`be-service`)** sudah dikonfigurasi dan berjalan (default di `http://localhost:3000`)

---

## Cara Menjalankan Secara Lokal

### 1. Jalankan Back-End (`be-service`) terlebih dahulu

Buka terminal pertama, lalu masuk ke folder `be-service`:

```powershell
cd "..\be-service"
npm install
```

Jika belum ada `.env`, salin dari `.env.example` lalu sesuaikan `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, serta `ADMIN_USERNAME` dan `ADMIN_PASSWORD`. Pastikan `CORS_ORIGIN` mencakup `http://localhost:5173`.

Sinkronkan database & buat akun admin awal (jika belum):

```powershell
npm run prisma:generate
npm run prisma:push
npm run prisma:seed
```

Jalankan server backend:

```powershell
npm run dev
```

Pastikan backend aktif di `http://localhost:3000` (bisa dicek lewat `http://localhost:3000/api/health` atau Swagger UI di `http://localhost:3000/api-docs`).

---

### 2. Jalankan Front-End (`fe-service`)

Buka terminal kedua, masuk ke folder `fe-service`:

```powershell
cd "d:\project\Final Project Capstone\fe-service"
```

1. **Salin file environment** (jika belum ada `.env`):

   ```powershell
   Copy-Item .env.example .env
   ```

   Isi default `.env`:
   ```env
   VITE_API_BASE_URL=http://localhost:3000
   # Set "true" untuk development tanpa backend (menggunakan data simulasi)
   VITE_MOCK_API=true
   ```

2. **Install dependensi**:

   ```powershell
   npm install
   ```

3. **Jalankan mode pengembangan (development server)**:

   ```powershell
   npm run dev
   ```

4. **Buka di browser**:
   Akses **[http://localhost:5173](http://localhost:5173)** lalu login menggunakan akun admin (`ADMIN_USERNAME` dan `ADMIN_PASSWORD` yang di-seed pada `be-service`).

---

## Daftar Perintah (`npm scripts`)

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Menjalankan server Vite lokal di `http://localhost:5173` dengan HMR |
| `npm run build` | Memeriksa tipe TypeScript (`tsc -b`) dan membuat bundle produksi di `dist/` |
| `npm run preview` | Menjalankan pratinjau hasil build produksi secara lokal |
| `npm test` | Menjalankan unit test menggunakan Vitest |
| `npm run test:watch` | Menjalankan Vitest dalam mode watch |

---

## Endpoint API yang Dikonsumsi

Seluruh endpoint di bawah mengacu pada [API_CONTRACT.md](../API_CONTRACT.md) dan prefix `/api` dari `be-service`:

| Fitur | Method & Endpoint | Keterangan |
|---|---|---|
| Login Admin | `POST /api/auth/login` | Menghasilkan JWT `Bearer` token |
| Cek Kesehatan Sistem | `GET /api/health` | Memantau status Express API, DB, dan layanan AI/ML |
| Daftar Barang | `GET /api/items` | Mendukung `status`, `risk`, `q`, `sort`, `page`, `limit` |
| Detail Barang | `GET /api/items/:id` | Mengambil detail 1 barang |
| Tambah Barang Manual | `POST /api/items` | Status awal `pending`, otomatis dinilai risikonya oleh ML |
| Edit Barang | `PUT /api/items/:id` | Hanya untuk item berstatus `pending` |
| Hapus Barang | `DELETE /api/items/:id` | Soft delete (`status = deleted`) |
| Setujui Barang | `POST /api/items/:id/approve` | Mengirim `{ confirm_high_risk: true }` jika risiko tinggi |
| Ekspor Manifes | `GET /api/export` | Unduh `.xlsx` atau `.csv` khusus barang berstatus `approved` |

---

## Troubleshooting

- **Gagal login / `401 Unauthorized`**: Pastikan `npm run prisma:seed` sudah dijalankan di `be-service`, dan kredensial sesuai dengan `ADMIN_USERNAME` / `ADMIN_PASSWORD` di `.env` backend.
- **Error CORS di browser**: Pastikan `CORS_ORIGIN` pada `be-service/.env` berisi `http://localhost:5173`.
- **Gagal terhubung ke server**: Pastikan `be-service` sedang berjalan di port `3000` dan `VITE_API_BASE_URL` di `fe-service/.env` sudah benar.
