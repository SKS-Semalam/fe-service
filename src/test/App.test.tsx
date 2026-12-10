import { describe, expect, it } from 'vitest';
import { itemFormSchema } from '@/schemas/itemSchema';
import { formatIDR, maskPhoneNumber } from '@/utils/format';

describe('itemFormSchema validation', () => {
  it('accepts valid item payload', () => {
    const res = itemFormSchema.safeParse({
      nama_barang: 'Kimchi 1kg',
      kategori: 'Makanan',
      jumlah: 3,
      satuan: 'pcs',
      estimasi_nilai: '450.000',
      negara_tujuan: 'kr',
      catatan_admin: 'Titipan pelanggan',
    });

    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.estimasi_nilai).toBe(450000);
      expect(res.data.negara_tujuan).toBe('KR');
    }
  });

  it('rejects negative estimasi_nilai and non-numeric input', () => {
    const neg = itemFormSchema.safeParse({
      nama_barang: 'Kimchi',
      kategori: 'Makanan',
      jumlah: 1,
      satuan: 'pcs',
      estimasi_nilai: -5000,
      negara_tujuan: '',
    });
    expect(neg.success).toBe(false);

    const text = itemFormSchema.safeParse({
      nama_barang: 'Kimchi',
      kategori: 'Makanan',
      jumlah: 1,
      satuan: 'pcs',
      estimasi_nilai: 'empat ratus ribu',
      negara_tujuan: '',
    });
    expect(text.success).toBe(false);
  });

  it('rejects jumlah < 1 or nama_barang < 2 chars', () => {
    const res = itemFormSchema.safeParse({
      nama_barang: 'A',
      kategori: 'Makanan',
      jumlah: 0,
      satuan: 'pcs',
      estimasi_nilai: 10000,
      negara_tujuan: '',
    });
    expect(res.success).toBe(false);
  });
});

describe('format utilities', () => {
  it('formats IDR without decimals', () => {
    expect(formatIDR(450000)).toContain('450.000');
  });

  it('masks customer phone number', () => {
    expect(maskPhoneNumber('+6281234561234')).toBe('+62812-••••-1234');
    expect(maskPhoneNumber(null)).toBe('-');
  });
});
