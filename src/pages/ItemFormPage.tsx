import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, ArrowLeft } from 'lucide-react';
import type { ItemPayload } from '@/types/api';
import {
  ApiClientError,
  approveItem,
  createItem,
  fetchItemById,
  updateItem,
} from '@/services/api';
import { useToast } from '@/contexts/ToastContext';
import { ItemForm } from '@/components/ItemForm';

export function ItemFormPage() {
  const { id } = useParams<{ id?: string }>();
  const isEditMode = Boolean(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  const {
    data: itemRes,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['item', id],
    queryFn: () => fetchItemById(id!),
    enabled: isEditMode,
  });

  const createMutation = useMutation({
    mutationFn: (payload: ItemPayload) => createItem(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['items'] });
      showToast({
        type: 'success',
        title: 'Barang ditambahkan',
        description: 'Data barang berhasil disimpan dengan status Menunggu Validasi.',
      });
      navigate('/barang/masuk');
    },
    onError: (err) => {
      if (!(err instanceof ApiClientError && err.details?.length)) {
        showToast({
          type: 'error',
          title: 'Gagal menambah barang',
          description: err instanceof Error ? err.message : 'Terjadi kesalahan.',
        });
      }
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ itemId, payload }: { itemId: string; payload: ItemPayload }) =>
      updateItem(itemId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['items'] });
      if (id) queryClient.invalidateQueries({ queryKey: ['item', id] });
    },
    onError: (err) => {
      if (!(err instanceof ApiClientError && err.details?.length)) {
        showToast({
          type: 'error',
          title: 'Gagal menyimpan perubahan',
          description: err instanceof Error ? err.message : 'Terjadi kesalahan.',
        });
      }
    },
  });

  const approveMutation = useMutation({
    mutationFn: ({ itemId, confirmHighRisk }: { itemId: string; confirmHighRisk: boolean }) =>
      approveItem(itemId, confirmHighRisk),
  });

  const handleCancel = () => {
    if (hasUnsavedChanges) {
      const confirmed = window.confirm(
        'Ada perubahan yang belum disimpan. Yakin ingin kembali?'
      );
      if (!confirmed) return;
    }
    navigate(-1);
  };

  const handleSubmit = async (payload: ItemPayload, approveAfterSave = false) => {
    if (isEditMode && id) {
      const updated = await updateMutation.mutateAsync({ itemId: id, payload });
      if (approveAfterSave) {
        if (updated.data.risk_level === 'high') {
          showToast({
            type: 'info',
            title: 'Perubahan disimpan',
            description: 'Barang risiko tinggi memerlukan konfirmasi di halaman Validasi.',
          });
          navigate(`/barang/validasi/${updated.data.id}`);
          return;
        }
        await approveMutation.mutateAsync({
          itemId: updated.data.id,
          confirmHighRisk: false,
        });
        queryClient.invalidateQueries({ queryKey: ['items'] });
        showToast({
          type: 'success',
          title: 'Barang disimpan & disetujui',
          description: `"${updated.data.nama_barang}" siap diekspor.`,
        });
      } else {
        showToast({
          type: 'success',
          title: 'Perubahan disimpan',
          description: 'Data barang berhasil diperbarui.',
        });
      }
      navigate('/barang/masuk');
    } else {
      await createMutation.mutateAsync(payload);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link
        to="/barang/masuk"
        className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#0E3E81] hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Kembali ke Barang Masuk
      </Link>

      <div>
        <h1 className="text-[24px] sm:text-[26px] font-bold leading-8 tracking-[-0.02em] text-[#111827]">
          {isEditMode ? 'Edit & Validasi Barang' : 'Tambah Barang Baru'}
        </h1>
        <p className="mt-1 text-[13.5px] text-[#6B7487]">
          {isEditMode
            ? 'Perbarui rincian barang sebelum disetujui masuk ke manifes.'
            : 'Tambahkan barang secara manual dengan validasi otomatis.'}
        </p>
      </div>

      <div className="rounded-[12px] border border-[#111827]/[0.08] bg-white p-6">
        {isEditMode && isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-12 rounded-[8px] bg-[#ECEFF4]" />
            ))}
          </div>
        ) : isEditMode && isError ? (
          <div className="py-8 text-center">
            <AlertCircle className="mx-auto h-8 w-8 text-[#B91C1C]" />
            <p className="mt-2 text-[14px] font-medium text-[#B91C1C]">
              Gagal memuat data barang.
            </p>
            <button
              type="button"
              onClick={() => refetch()}
              className="mt-3 rounded-[8px] bg-[#B91C1C] px-4 py-2 text-[13px] font-medium text-white"
            >
              Coba lagi
            </button>
          </div>
        ) : (
          <ItemForm
            item={itemRes?.data ?? null}
            isSubmitting={
              createMutation.isPending ||
              updateMutation.isPending ||
              approveMutation.isPending
            }
            onDirtyChange={setHasUnsavedChanges}
            onCancel={handleCancel}
            onSubmit={handleSubmit}
          />
        )}
      </div>
    </div>
  );
}
