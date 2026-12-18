import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  forgotPasswordFormSchema,
  itemFormSchema,
  loginFormSchema,
  resetPasswordFormSchema,
} from '@/schemas/itemSchema';
import * as api from '@/services/api';
import { ApiClientError } from '@/services/api';
import { ToastProvider } from '@/contexts/ToastContext';
import { ValidationPage } from '@/pages/ValidationPage';
import { formatIDR, formatIDRWithDecimals, maskPhoneNumber } from '@/utils/format';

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

  it('formats IDR with ,00 decimals', () => {
    expect(formatIDRWithDecimals(450000)).toContain('450.000,00');
  });

  it('masks customer phone number', () => {
    expect(maskPhoneNumber('+6281234561234')).toBe('+62812-••••-1234');
    expect(maskPhoneNumber(null)).toBe('-');
  });
});

describe('extended schema & API client', () => {
  it('accepts new satuan values and optional brand_info / declared_value', () => {
    const res = itemFormSchema.safeParse({
      nama_barang: 'Saus Gochujang',
      kategori: 'Makanan',
      jumlah: 2,
      satuan: 'btl',
      estimasi_nilai: 120000,
      declared_value: '125000',
      brand_info: 'CJ Bibigo',
      negara_tujuan: 'kr',
    });

    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.satuan).toBe('btl');
      expect(res.data.declared_value).toBe(125000);
      expect(res.data.brand_info).toBe('CJ Bibigo');
    }
  });

  it('validates loginFormSchema username length (3..50 chars)', () => {
    expect(loginFormSchema.safeParse({ username: 'ad', password: 'secret' }).success).toBe(false);
    expect(loginFormSchema.safeParse({ username: 'admin', password: 'secret' }).success).toBe(true);
  });

  it('validates forgotPasswordFormSchema and resetPasswordFormSchema', () => {
    expect(forgotPasswordFormSchema.safeParse({ username: 'admin' }).success).toBe(true);
    expect(forgotPasswordFormSchema.safeParse({ username: 'ab' }).success).toBe(false);

    expect(
      resetPasswordFormSchema.safeParse({
        username: 'admin',
        otp: '123456',
        new_password: 'Password1',
        confirm_password: 'Password1',
      }).success
    ).toBe(true);

    expect(
      resetPasswordFormSchema.safeParse({
        username: 'admin',
        otp: '12345',
        new_password: 'Password1',
        confirm_password: 'Password1',
      }).success
    ).toBe(false);

    expect(
      resetPasswordFormSchema.safeParse({
        username: 'admin',
        otp: '123456',
        new_password: 'weak',
        confirm_password: 'weak',
      }).success
    ).toBe(false);

    expect(
      resetPasswordFormSchema.safeParse({
        username: 'admin',
        otp: '123456',
        new_password: 'Password1',
        confirm_password: 'Password2',
      }).success
    ).toBe(false);
  });

  it('preserves ApiClientError metadata', () => {
    const err = new ApiClientError('No approved items', 404, 'NO_APPROVED_ITEMS', undefined, 'req-1');
    expect(err.status).toBe(404);
    expect(err.code).toBe('NO_APPROVED_ITEMS');
    expect(err.requestId).toBe('req-1');
  });

  it('requires all validation checklist boxes before enabling Setujui Barang', async () => {
    const mockItem = {
      id: 'item-1',
      order_id: 'order-1',
      item_position: 1,
      nama_barang: 'Kimchi 1kg',
      kategori: 'Makanan',
      brand_info: null,
      jumlah: 2,
      satuan: 'pcs' as const,
      estimasi_nilai: 200000,
      declared_value: null,
      negara_tujuan: 'KR',
      risk_level: 'low' as const,
      risk_score: 0.1,
      risk_reason: 'Risiko rendah.',
      risk_model_version: 'v1',
      is_dangerous: false,
      status: 'pending' as const,
      source: 'manual' as const,
      original_message: null,
      customer_phone: null,
      catatan_admin: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      approved_at: null,
    };

    const listSpy = vi.spyOn(api, 'fetchItems').mockResolvedValue({
      data: [mockItem],
      meta: { page: 1, limit: 20, total: 1, total_pages: 1 },
      summary: { pending: 1, approved: 0, high_risk: 0 },
    });
    const detailSpy = vi.spyOn(api, 'fetchItemById').mockResolvedValue({ data: mockItem });

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <ToastProvider>
          <MemoryRouter initialEntries={['/barang/validasi/item-1']}>
            <Routes>
              <Route path="/barang/validasi/:id" element={<ValidationPage />} />
            </Routes>
          </MemoryRouter>
        </ToastProvider>
      </QueryClientProvider>
    );

    const approveBtn = await screen.findByRole('button', { name: /Setujui Barang/i });
    expect(approveBtn).toBeDisabled();

    const checkboxes = screen.getAllByRole('checkbox');
    expect(checkboxes).toHaveLength(3);
    checkboxes.forEach((cb) => fireEvent.click(cb));

    expect(approveBtn).not.toBeDisabled();

    listSpy.mockRestore();
    detailSpy.mockRestore();
  });
});
