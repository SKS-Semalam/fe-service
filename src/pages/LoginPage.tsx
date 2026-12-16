import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, Loader2, Lock, User } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { loginFormSchema, type LoginFormValues } from '@/schemas/itemSchema';
import { ApiClientError } from '@/services/api';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: { username: '', password: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    try {
      await login(values.username, values.password);
      navigate('/barang', { replace: true });
    } catch (err) {
      if (err instanceof ApiClientError) {
        setServerError(err.message);
      } else {
        setServerError('Gagal masuk. Silakan coba lagi.');
      }
    }
  });

  return (
    <div className="flex min-h-screen flex-col justify-center bg-[#F7F9FC] px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-md">
        {/* Brand Header */}
        <div className="mb-8 text-center">
          <div className="inline-flex items-center justify-center gap-3 rounded-[12px] bg-[#0E3E81] px-4 py-2.5 shadow-sm">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-white p-1">
              <img
                src="/logo.webp"
                alt="Logo GO Saudagar"
                className="h-full w-full object-contain"
              />
            </div>
            <span className="text-[22px] font-semibold tracking-tight text-white">
              GO <span className="text-[#F4B400]">SAUDAGAR</span>
            </span>
          </div>
          <h1 className="mt-4 text-[24px] font-semibold text-[#0F172A]">
            Masuk Dasbor Admin
          </h1>
          <p className="mt-1 text-[14px] text-[#64748B]">
            Validasi barang kiriman & ekspor manifes kargo
          </p>
        </div>

        {/* Login Card */}
        <div className="rounded-[12px] border border-[#E2E8F0] bg-white p-6 shadow-sm sm:p-8">
          {import.meta.env.VITE_MOCK_API === 'true' && (
            <div className="mb-5 rounded-[8px] border border-[#0E3E81]/20 bg-[#EEF4FF] px-3.5 py-2.5 text-[12px] text-[#0E3E81]">
              <strong>Mode Mock Aktif:</strong> Anda dapat masuk dengan username &amp; kata sandi apa saja (mis. <code>admin</code> / <code>admin123</code>).
            </div>
          )}

          {serverError && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 rounded-[8px] border border-[#B91C1C]/30 bg-[#FEF0F0] p-3.5 text-[13px] text-[#B91C1C]"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{serverError}</span>
            </div>
          )}

          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="username"
                className="block text-[13px] font-medium text-[#0F172A]"
              >
                Username
              </label>
              <div className="relative mt-1.5">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                <input
                  id="username"
                  type="text"
                  autoComplete="username"
                  disabled={isSubmitting}
                  placeholder="admin"
                  {...register('username')}
                  className="w-full rounded-[8px] border border-[#E2E8F0] bg-white py-2.5 pl-10 pr-3.5 text-[14px] text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0E3E81] focus:outline-none disabled:bg-[#F5F7FA]"
                />
              </div>
              {errors.username && (
                <p className="mt-1 text-[12px] text-[#B91C1C]">{errors.username.message}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-[13px] font-medium text-[#0F172A]"
              >
                Kata Sandi
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                <input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  disabled={isSubmitting}
                  placeholder="••••••••"
                  {...register('password')}
                  className="w-full rounded-[8px] border border-[#E2E8F0] bg-white py-2.5 pl-10 pr-3.5 text-[14px] text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0E3E81] focus:outline-none disabled:bg-[#F5F7FA]"
                />
              </div>
              {errors.password && (
                <p className="mt-1 text-[12px] text-[#B91C1C]">{errors.password.message}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-[8px] bg-[#0E3E81] px-4 py-2.5 text-[14px] font-medium text-white transition-colors hover:bg-[#0A2E61] disabled:opacity-60"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {isSubmitting ? 'Memproses…' : 'Masuk'}
            </button>
          </form>
        </div>

        <p className="mt-6 text-center text-[12px] text-[#64748B]">
          GO SAUDAGAR · Sistem Otomasi Entri & Validasi Data Barang
        </p>
      </div>
    </div>
  );
}
