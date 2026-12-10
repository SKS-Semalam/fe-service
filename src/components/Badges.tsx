import {
  AlertTriangle,
  Ban,
  Check,
  Clock,
  MessageCircle,
  PenLine,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { ItemSource, ItemStatus, RiskLevel } from '@/types/api';

export function StatusBadge({ status }: { status: ItemStatus }) {
  if (status === 'approved') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#EAF8EF] px-2.5 py-1 text-[12px] font-medium leading-[17px] text-[#0F6B34] whitespace-nowrap">
        <Check className="h-3.5 w-3.5 shrink-0" />
        Disetujui
      </span>
    );
  }
  if (status === 'deleted') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#ECEFF3] px-2.5 py-1 text-[12px] font-medium leading-[17px] text-[#5B6678] whitespace-nowrap">
        <Ban className="h-3.5 w-3.5 shrink-0" />
        Dihapus
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#FFF7DC] px-2.5 py-1 text-[12px] font-medium leading-[17px] text-[#855E00] whitespace-nowrap">
      <Clock className="h-3.5 w-3.5 shrink-0" />
      Menunggu Validasi
    </span>
  );
}

export function RiskBadge({
  riskLevel,
  riskScore,
  showScore = false,
}: {
  riskLevel: RiskLevel | null;
  riskScore?: number | null;
  showScore?: boolean;
}) {
  if (!riskLevel) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#ECEFF3] px-2.5 py-1 text-[12px] font-medium leading-[17px] text-[#5B6678] whitespace-nowrap">
        Belum Dinilai
      </span>
    );
  }

  const scoreText =
    showScore && typeof riskScore === 'number' ? ` (${riskScore.toFixed(2)})` : '';
  const title =
    typeof riskScore === 'number' ? `Skor risiko ML: ${riskScore.toFixed(2)}` : undefined;

  if (riskLevel === 'high') {
    return (
      <span
        title={title}
        className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#FEF0F0] px-2.5 py-1 text-[12px] font-semibold leading-[17px] text-[#B91C1C] whitespace-nowrap"
      >
        <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
        Risiko Tinggi{scoreText}
      </span>
    );
  }

  if (riskLevel === 'medium') {
    return (
      <span
        title={title}
        className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#FFF7DC] px-2.5 py-1 text-[12px] font-medium leading-[17px] text-[#855E00] whitespace-nowrap"
      >
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
        Sedang{scoreText}
      </span>
    );
  }

  return (
    <span
      title={title}
      className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#EAF8EF] px-2.5 py-1 text-[12px] font-medium leading-[17px] text-[#0F6B34] whitespace-nowrap"
    >
      <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
      Rendah{scoreText}
    </span>
  );
}

export function SourceTag({ source }: { source: ItemSource }) {
  if (source === 'whatsapp') {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0F6B34]">
        <MessageCircle className="h-3 w-3" />
        WhatsApp
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#64748B]">
      <PenLine className="h-3 w-3" />
      Manual
    </span>
  );
}
