import { z } from 'zod';

export const SATUAN_OPTIONS = ['pcs', 'kg', 'box', 'pasang', 'lainnya'] as const;

export const KATEGORI_PRESETS = [
  'Makanan',
  'Minuman',
  'Elektronik',
  'Pakaian & Tekstil',
  'Kosmetik & Perawatan',
  'Obat & Suplemen',
  'Dokumen',
  'Lainnya',
] as const;

export const itemFormSchema = z.object({
  nama_barang: z
    .string({ required_error: 'Nama barang wajib diisi.' })
    .trim()
    .min(2, 'Nama barang minimal 2 karakter.')
    .max(120, 'Nama barang maksimal 120 karakter.'),
  kategori: z
    .string({ required_error: 'Kategori wajib diisi.' })
    .trim()
    .min(2, 'Kategori minimal 2 karakter.')
    .max(60, 'Kategori maksimal 60 karakter.'),
  jumlah: z.preprocess(
    (val) => {
      if (typeof val === 'string') {
        const trimmed = val.trim();
        if (trimmed === '') return NaN;
        return Number(trimmed);
      }
      return val;
    },
    z
      .number({ invalid_type_error: 'Jumlah harus berupa angka.' })
      .int('Jumlah harus berupa bilangan bulat.')
      .min(1, 'Jumlah minimal 1.')
  ),
  satuan: z.enum(SATUAN_OPTIONS, {
    errorMap: () => ({ message: 'Pilih satuan yang valid.' }),
  }),
  estimasi_nilai: z.preprocess(
    (val) => {
      if (typeof val === 'string') {
        const cleaned = val.replace(/\./g, '').replace(/,/g, '').trim();
        if (cleaned === '') return NaN;
        if (!/^-?\d+$/.test(cleaned)) return NaN;
        return Number(cleaned);
      }
      return val;
    },
    z
      .number({ invalid_type_error: 'Estimasi nilai harus berupa angka dan tidak boleh negatif.' })
      .int('Estimasi nilai harus berupa bilangan bulat Rupiah tanpa desimal.')
      .min(0, 'Harus berupa angka dan tidak boleh negatif.')
  ),
  negara_tujuan: z
    .string()
    .trim()
    .transform((v) => (v === '' ? null : v.toUpperCase()))
    .nullable()
    .refine((v) => v === null || /^[A-Z]{2}$/.test(v), {
      message: 'Kode negara tujuan harus 2 huruf kapital ISO (mis. KR, MY).',
    }),
  catatan_admin: z
    .string()
    .trim()
    .max(500, 'Catatan admin maksimal 500 karakter.')
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .optional(),
});

export type ItemFormValues = z.infer<typeof itemFormSchema>;

export const loginFormSchema = z.object({
  username: z.string().trim().min(1, 'Username wajib diisi.'),
  password: z.string().min(1, 'Kata sandi wajib diisi.'),
});

export type LoginFormValues = z.infer<typeof loginFormSchema>;
