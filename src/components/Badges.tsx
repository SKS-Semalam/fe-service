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
      <span className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#EAF8EF] px-2 py-0.5 text-[12px] font-medium leading-4 text-[#0F6B34] whitespace-nowrap">
        <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
        Disetujui
      </span>
    );
  }
  if (status === 'deleted') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#ECEFF4] px-2 py-0.5 text-[12px] font-medium leading-4 text-[#4B5565] whitespace-nowrap">
        <Ban className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
        Dihapus
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#FFF7DC] px-2 py-0.5 text-[12px] font-medium leading-4 text-[#855E00] whitespace-nowrap">
      <Clock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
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
      <span className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#ECEFF4] px-2 py-0.5 text-[12px] font-medium leading-4 text-[#4B5565] whitespace-nowrap">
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
        className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#FEF0F0] px-2 py-0.5 text-[12px] font-medium leading-4 tabular-nums text-[#DC2626] whitespace-nowrap"
      >
        <ShieldAlert className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
        Risiko Tinggi{scoreText}
      </span>
    );
  }

  if (riskLevel === 'medium') {
    return (
      <span
        title={title}
        className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#FFF7DC] px-2 py-0.5 text-[12px] font-medium leading-4 tabular-nums text-[#855E00] whitespace-nowrap"
      >
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
        Sedang{scoreText}
      </span>
    );
  }

  return (
    <span
      title={title}
      className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#EAF8EF] px-2 py-0.5 text-[12px] font-medium leading-4 tabular-nums text-[#0F6B34] whitespace-nowrap"
    >
      <ShieldCheck className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
      Rendah{scoreText}
    </span>
  );
}

export function SourceTag({ source }: { source: ItemSource }) {
  if (source === 'whatsapp') {
    return (
      <span className="inline-flex items-center gap-1 text-[12px] font-normal text-[#0F6B34]">
        <MessageCircle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
        WhatsApp
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-[12px] font-normal text-[#6B7487]">
      <PenLine className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
      Manual
    </span>
  );
}
