import { z } from 'zod';

export const SATUAN_OPTIONS = [
  'pcs',
  'pack',
  'btl',
  'kg',
  'box',
  'pasang',
  'set',
  'lainnya',
] as const;

export const NEGARA_TUJUAN_OPTIONS = [
  { code: 'KR', label: 'Korea Selatan (KR)' },
  { code: 'JP', label: 'Jepang (JP)' },
  { code: 'SG', label: 'Singapura (SG)' },
  { code: 'MY', label: 'Malaysia (MY)' },
  { code: 'AE', label: 'Uni Emirat Arab / UEA (AE)' },
  { code: 'SA', label: 'Saudi Arabia (SA)' },
] as const;

export const DESTINATION_COUNTRIES = [
  { code: 'KR', label: 'Korea Selatan' },
  { code: 'JP', label: 'Jepang' },
  { code: 'SG', label: 'Singapura' },
  { code: 'MY', label: 'Malaysia' },
  { code: 'AE', label: 'Uni Emirat Arab (UEA)' },
  { code: 'SA', label: 'Saudi Arabia' },
] as const;

export const COUNTRY_NAME_MAP: Record<string, string> = Object.fromEntries(
  DESTINATION_COUNTRIES.map((c) => [c.code, c.label])
);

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
  order_id: z
    .string()
    .trim()
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .optional(),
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
  brand_info: z
    .string()
    .trim()
    .max(120, 'Info merek/kategori maksimal 120 karakter.')
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .optional(),
  declared_value: z.preprocess(
    (val) => {
      if (val === null || val === undefined) return null;
      if (typeof val === 'string') {
        const cleaned = val.trim();
        if (cleaned === '') return null;
        const num = Number(cleaned.replace(/,/g, ''));
        return Number.isNaN(num) ? NaN : num;
      }
      return val;
    },
    z
      .number({ invalid_type_error: 'Nilai deklarasi harus berupa angka.' })
      .min(0, 'Nilai deklarasi tidak boleh negatif.')
      .nullable()
      .optional()
  ),
});

export type ItemFormValues = z.infer<typeof itemFormSchema>;

const usernameSchema = z
  .string({ required_error: 'Username wajib diisi.' })
  .trim()
  .min(3, 'Username minimal 3 karakter.')
  .max(50, 'Username maksimal 50 karakter.');

export const newPasswordSchema = z
  .string({ required_error: 'Kata sandi baru wajib diisi.' })
  .min(8, 'Kata sandi baru minimal 8 karakter.')
  .max(128, 'Kata sandi baru maksimal 128 karakter.')
  .regex(/[A-Z]/, 'Kata sandi baru harus mengandung minimal 1 huruf besar.')
  .regex(/[a-z]/, 'Kata sandi baru harus mengandung minimal 1 huruf kecil.')
  .regex(/[0-9]/, 'Kata sandi baru harus mengandung minimal 1 angka.');

export const loginFormSchema = z.object({
  username: usernameSchema,
  password: z.string().min(1, 'Kata sandi wajib diisi.'),
});

export type LoginFormValues = z.infer<typeof loginFormSchema>;

export const forgotPasswordFormSchema = z.object({
  username: usernameSchema,
});

export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordFormSchema>;

export const resetPasswordFormSchema = z
  .object({
    username: usernameSchema,
    otp: z
      .string({ required_error: 'Kode OTP wajib diisi.' })
      .trim()
      .regex(/^\d{6}$/, 'Kode OTP harus berupa 6 digit angka.'),
    new_password: newPasswordSchema,
    confirm_password: z
      .string({ required_error: 'Konfirmasi kata sandi wajib diisi.' })
      .min(1, 'Konfirmasi kata sandi wajib diisi.'),
  })
  .superRefine((data, ctx) => {
    if (data.new_password !== data.confirm_password) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['confirm_password'],
        message: 'Konfirmasi kata sandi tidak cocok dengan kata sandi baru.',
      });
    }
  });

export type ResetPasswordFormValues = z.infer<typeof resetPasswordFormSchema>;
