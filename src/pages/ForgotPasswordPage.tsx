import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Loader2,
  Lock,
  MessageSquare,
  User,
} from 'lucide-react';
import {
  forgotPasswordFormSchema,
  resetPasswordFormSchema,
  type ForgotPasswordFormValues,
  type ResetPasswordFormValues,
} from '@/schemas/itemSchema';
import {
  ApiClientError,
  confirmPasswordReset,
  requestPasswordReset,
} from '@/services/api';

const RESEND_COOLDOWN_SECONDS = 60;

export function ForgotPasswordPage() {
  const [step, setStep] = useState<'request' | 'reset' | 'done'>('request');
  const [targetUsername, setTargetUsername] = useState('');
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [isResending, setIsResending] = useState(false);

  const requestForm = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordFormSchema),
    defaultValues: { username: '' },
  });

  const resetForm = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordFormSchema),
    defaultValues: {
      username: '',
      otp: '',
      new_password: '',
      confirm_password: '',
    },
  });

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const handleRequestOtp = requestForm.handleSubmit(async (values) => {
    setServerError(null);
    setInfoMessage(null);
    try {
      const res = await requestPasswordReset(values.username);
      setTargetUsername(values.username);
      resetForm.setValue('username', values.username);
      setInfoMessage(res.data.message);
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setStep('reset');
    } catch (err) {
      if (err instanceof ApiClientError) {
        setServerError(err.message);
      } else {
        setServerError('Gagal mengirim permintaan OTP. Silakan coba lagi.');
      }
    }
  });

  const handleResendOtp = async () => {
    if (!targetUsername || cooldown > 0 || isResending) return;
    setServerError(null);
    setIsResending(true);
    try {
      const res = await requestPasswordReset(targetUsername);
      setInfoMessage(res.data.message);
      setCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setServerError(err.message);
      } else {
        setServerError('Gagal mengirim ulang kode OTP. Silakan coba lagi.');
      }
    } finally {
      setIsResending(false);
    }
  };

  const handleConfirmReset = resetForm.handleSubmit(async (values) => {
    setServerError(null);
    try {
      const res = await confirmPasswordReset(values);
      setSuccessMessage(res.data.message);
      setStep('done');
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.details?.length) {
          for (const detail of err.details) {
            if (detail.field in values) {
              resetForm.setError(detail.field as keyof ResetPasswordFormValues, {
                type: 'server',
                message: detail.message,
              });
            }
          }
        }
        setServerError(err.message);
      } else {
        setServerError('Gagal mereset kata sandi. Silakan coba lagi.');
      }
    }
  });

  return (
    <div className="flex min-h-screen flex-col justify-center bg-[#F5F7FA] px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-md">
        {/* Brand Header */}
        <div className="mb-8 text-center">
          <div className="inline-flex items-center justify-center gap-3 rounded-[12px] bg-[#0E3E81] px-4 py-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-white p-1">
              <img
                src="/logo.webp"
                alt="Logo GO Saudagar"
                className="h-full w-full object-contain"
              />
            </div>
            <span className="text-[20px] font-semibold tracking-[-0.01em] text-white">
              GO <span className="text-[#F4B400]">SAUDAGAR</span>
            </span>
          </div>
          <h1 className="mt-5 text-[24px] font-bold leading-8 tracking-[-0.02em] text-[#111827]">
            Reset Kata Sandi Admin
          </h1>
          <p className="mt-1 text-[13.5px] text-[#6B7487]">
            Verifikasi kode OTP 6 digit melalui WhatsApp pemulihan
          </p>
        </div>

        <div className="rounded-[14px] border border-[#111827]/[0.08] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.05)] sm:p-8">
          {import.meta.env.VITE_MOCK_API === 'true' && (
            <div className="mb-5 rounded-[8px] border border-[#0E3E81]/15 bg-[#EEF4FF] px-3.5 py-2.5 text-[12px] text-[#0E3E81]">
              <strong>Mode Mock Aktif:</strong> Gunakan kode OTP{' '}
              <code className="font-mono font-semibold">123456</code> untuk simulasi reset kata sandi.
            </div>
          )}

          {serverError && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 rounded-[8px] border border-[#DC2626]/25 bg-[#FEF0F0] p-3.5 text-[13px] text-[#DC2626]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
              <span>{serverError}</span>
            </div>
          )}

          {infoMessage && step === 'reset' && (
            <div className="mb-5 flex items-start gap-2.5 rounded-[8px] border border-[#0E3E81]/20 bg-[#EEF4FF] p-3.5 text-[12.5px] text-[#0E3E81]">
              <MessageSquare className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
              <span>{infoMessage}</span>
            </div>
          )}

          {step === 'request' && (
            <form onSubmit={handleRequestOtp} className="space-y-4">
              <div>
                <label
                  htmlFor="forgot-username"
                  className="block text-[13px] font-medium text-[#111827]"
                >
                  Username Admin
                </label>
                <div className="relative mt-1.5">
                  <User
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7487]"
                    strokeWidth={1.5}
                  />
                  <input
                    id="forgot-username"
                    type="text"
                    autoComplete="username"
                    disabled={requestForm.formState.isSubmitting}
                    placeholder="admin"
                    {...requestForm.register('username')}
                    className="h-10 w-full rounded-[8px] border border-[#111827]/[0.12] bg-white pl-10 pr-3.5 text-[14px] text-[#111827] placeholder:text-[#6B7487] transition-colors duration-150 ease-unslop focus:border-[#0E3E81] focus:outline-none disabled:bg-[#ECEFF4]"
                  />
                </div>
                {requestForm.formState.errors.username && (
                  <p className="mt-1 text-[12px] text-[#DC2626]">
                    {requestForm.formState.errors.username.message}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={requestForm.formState.isSubmitting}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-[8px] bg-[#0E3E81] px-4 text-[14px] font-medium text-white transition-all duration-150 ease-unslop hover:bg-[#0A2E61] active:scale-[0.98] disabled:opacity-60"
              >
                {requestForm.formState.isSubmitting && (
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
                )}
                {requestForm.formState.isSubmitting ? 'Mengirim OTP…' : 'Kirim Kode OTP ke WhatsApp'}
              </button>

              <div className="pt-1 text-center">
                <button
                  type="button"
                  onClick={() => {
                    const currentUsername = requestForm.getValues('username').trim();
                    if (currentUsername) {
                      setTargetUsername(currentUsername);
                      resetForm.setValue('username', currentUsername);
                    }
                    setServerError(null);
                    setStep('reset');
                  }}
                  className="text-[12.5px] font-medium text-[#0E3E81] hover:underline"
                >
                  Sudah punya kode OTP? Masukkan di sini
                </button>
              </div>
            </form>
          )}

          {step === 'reset' && (
            <form onSubmit={handleConfirmReset} className="space-y-4">
              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="reset-username"
                    className="block text-[13px] font-medium text-[#111827]"
                  >
                    Username Admin
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setServerError(null);
                      setInfoMessage(null);
                      setStep('request');
                    }}
                    className="text-[12px] font-medium text-[#0E3E81] hover:underline"
                  >
                    Ganti username
                  </button>
                </div>
                <div className="relative mt-1.5">
                  <User
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7487]"
                    strokeWidth={1.5}
                  />
                  <input
                    id="reset-username"
                    type="text"
                    autoComplete="username"
                    disabled={resetForm.formState.isSubmitting}
                    placeholder="admin"
                    {...resetForm.register('username')}
                    className="h-10 w-full rounded-[8px] border border-[#111827]/[0.12] bg-white pl-10 pr-3.5 text-[14px] text-[#111827] placeholder:text-[#6B7487] transition-colors duration-150 ease-unslop focus:border-[#0E3E81] focus:outline-none disabled:bg-[#ECEFF4]"
                  />
                </div>
                {resetForm.formState.errors.username && (
                  <p className="mt-1 text-[12px] text-[#DC2626]">
                    {resetForm.formState.errors.username.message}
                  </p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="reset-otp"
                    className="block text-[13px] font-medium text-[#111827]"
                  >
                    Kode OTP (6 Digit)
                  </label>
                  {targetUsername && (
                    <button
                      type="button"
                      disabled={cooldown > 0 || isResending}
                      onClick={handleResendOtp}
                      className="text-[12px] font-medium text-[#0E3E81] hover:underline disabled:cursor-not-allowed disabled:text-[#6B7487] disabled:no-underline"
                    >
                      {isResending
                        ? 'Mengirim…'
                        : cooldown > 0
                        ? `Kirim ulang (${cooldown}s)`
                        : 'Kirim ulang OTP'}
                    </button>
                  )}
                </div>
                <div className="relative mt-1.5">
                  <KeyRound
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7487]"
                    strokeWidth={1.5}
                  />
                  <input
                    id="reset-otp"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    autoComplete="one-time-code"
                    disabled={resetForm.formState.isSubmitting}
                    placeholder="123456"
                    onInput={(e) => {
                      e.currentTarget.value = e.currentTarget.value.replace(/\D/g, '').slice(0, 6);
                    }}
                    {...resetForm.register('otp')}
                    className="h-10 w-full rounded-[8px] border border-[#111827]/[0.12] bg-white pl-10 pr-3.5 font-mono text-[14px] tracking-[0.2em] text-[#111827] placeholder:tracking-normal placeholder:text-[#6B7487] transition-colors duration-150 ease-unslop focus:border-[#0E3E81] focus:outline-none disabled:bg-[#ECEFF4]"
                  />
                </div>
                {resetForm.formState.errors.otp && (
                  <p className="mt-1 text-[12px] text-[#DC2626]">
                    {resetForm.formState.errors.otp.message}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="new_password"
                  className="block text-[13px] font-medium text-[#111827]"
                >
                  Kata Sandi Baru
                </label>
                <div className="relative mt-1.5">
                  <Lock
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7487]"
                    strokeWidth={1.5}
                  />
                  <input
                    id="new_password"
                    type="password"
                    autoComplete="new-password"
                    disabled={resetForm.formState.isSubmitting}
                    placeholder="••••••••"
                    {...resetForm.register('new_password')}
                    className="h-10 w-full rounded-[8px] border border-[#111827]/[0.12] bg-white pl-10 pr-3.5 text-[14px] text-[#111827] placeholder:text-[#6B7487] transition-colors duration-150 ease-unslop focus:border-[#0E3E81] focus:outline-none disabled:bg-[#ECEFF4]"
                  />
                </div>
                <p className="mt-1 text-[11.5px] text-[#6B7487]">
                  Minimal 8 karakter, mengandung huruf besar, huruf kecil, dan angka.
                </p>
                {resetForm.formState.errors.new_password && (
                  <p className="mt-1 text-[12px] text-[#DC2626]">
                    {resetForm.formState.errors.new_password.message}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="confirm_password"
                  className="block text-[13px] font-medium text-[#111827]"
                >
                  Konfirmasi Kata Sandi Baru
                </label>
                <div className="relative mt-1.5">
                  <Lock
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7487]"
                    strokeWidth={1.5}
                  />
                  <input
                    id="confirm_password"
                    type="password"
                    autoComplete="new-password"
                    disabled={resetForm.formState.isSubmitting}
                    placeholder="••••••••"
                    {...resetForm.register('confirm_password')}
                    className="h-10 w-full rounded-[8px] border border-[#111827]/[0.12] bg-white pl-10 pr-3.5 text-[14px] text-[#111827] placeholder:text-[#6B7487] transition-colors duration-150 ease-unslop focus:border-[#0E3E81] focus:outline-none disabled:bg-[#ECEFF4]"
                  />
                </div>
                {resetForm.formState.errors.confirm_password && (
                  <p className="mt-1 text-[12px] text-[#DC2626]">
                    {resetForm.formState.errors.confirm_password.message}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={resetForm.formState.isSubmitting}
                className="mt-2 inline-flex h-10 w-full items-center justify-center gap-2 rounded-[8px] bg-[#0E3E81] px-4 text-[14px] font-medium text-white transition-all duration-150 ease-unslop hover:bg-[#0A2E61] active:scale-[0.98] disabled:opacity-60"
              >
                {resetForm.formState.isSubmitting && (
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
                )}
                {resetForm.formState.isSubmitting ? 'Menyimpan…' : 'Simpan Kata Sandi Baru'}
              </button>
            </form>
          )}

          {step === 'done' && (
            <div className="space-y-4 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#DCFCE7] text-[#15803D]">
                <CheckCircle2 className="h-6 w-6" strokeWidth={1.75} />
              </div>
              <div className="space-y-1">
                <h2 className="text-[16px] font-semibold text-[#111827]">
                  Kata Sandi Berhasil Direset
                </h2>
                <p className="text-[13px] text-[#6B7487]">
                  {successMessage ||
                    'Kata sandi baru telah disimpan. Silakan masuk kembali menggunakan kata sandi baru Anda.'}
                </p>
              </div>
              <Link
                to="/login"
                className="inline-flex h-10 w-full items-center justify-center rounded-[8px] bg-[#0E3E81] px-4 text-[14px] font-medium text-white transition-all duration-150 ease-unslop hover:bg-[#0A2E61]"
              >
                Masuk ke Dasbor
              </Link>
            </div>
          )}

          {step !== 'done' && (
            <div className="mt-5 border-t border-[#111827]/[0.08] pt-4 text-center">
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#6B7487] hover:text-[#111827]"
              >
                <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
                Kembali ke halaman masuk
              </Link>
            </div>
          )}
        </div>

        <p className="mt-6 text-center text-[12px] text-[#6B7487]">
          GO SAUDAGAR · Sistem otomasi entri &amp; validasi data barang
        </p>
      </div>
    </div>
  );
}
