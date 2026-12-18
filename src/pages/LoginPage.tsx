import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, Eye, EyeOff, Loader2, Lock, User } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { loginFormSchema, type LoginFormValues } from '@/schemas/itemSchema';
import { ApiClientError } from '@/services/api';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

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
      navigate('/', { replace: true });
    } catch (err) {
      if (err instanceof ApiClientError) {
        setServerError(err.message);
      } else {
        setServerError('Gagal masuk. Silakan coba lagi.');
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
            Masuk Dasbor Admin
          </h1>
          <p className="mt-1 text-[13.5px] text-[#6B7487]">
            Validasi barang kiriman & ekspor manifes kargo
          </p>
        </div>

        {/* Login Card */}
        <div className="rounded-[14px] border border-[#111827]/[0.08] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.05)] sm:p-8">
          {import.meta.env.VITE_MOCK_API === 'true' && (
            <div className="mb-5 rounded-[8px] border border-[#0E3E81]/15 bg-[#EEF4FF] px-3.5 py-2.5 text-[12px] text-[#0E3E81]">
              <strong>Mode Mock Aktif:</strong> Anda dapat masuk dengan username &amp; kata sandi apa saja (mis. <code className="font-mono">admin</code> / <code className="font-mono">admin123</code>).
            </div>
          )}

          {serverError && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 rounded-[8px] border border-[#DC2626]/25 bg-[#FEF0F0] p-3.5 text-[13px] text-[#DC2626]"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" strokeWidth={1.5} />
              <span>{serverError}</span>
            </div>
          )}

          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="username"
                className="block text-[13px] font-medium text-[#111827]"
              >
                Username
              </label>
              <div className="relative mt-1.5">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7487]" strokeWidth={1.5} />
                <input
                  id="username"
                  type="text"
                  autoComplete="username"
                  disabled={isSubmitting}
                  placeholder="admin"
                  {...register('username')}
                  className="h-10 w-full rounded-[8px] border border-[#111827]/[0.12] bg-white pl-10 pr-3.5 text-[14px] text-[#111827] placeholder:text-[#6B7487] transition-colors duration-150 ease-unslop focus:border-[#0E3E81] focus:outline-none disabled:bg-[#ECEFF4]"
                />
              </div>
              {errors.username && (
                <p className="mt-1 text-[12px] text-[#DC2626]">{errors.username.message}</p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="password"
                  className="block text-[13px] font-medium text-[#111827]"
                >
                  Kata Sandi
                </label>
                <Link
                  to="/forgot-password"
                  className="text-[12px] font-medium text-[#0E3E81] hover:underline"
                >
                  Lupa kata sandi?
                </Link>
              </div>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7487]" strokeWidth={1.5} />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  disabled={isSubmitting}
                  placeholder="••••••••"
                  {...register('password')}
                  className="h-10 w-full rounded-[8px] border border-[#111827]/[0.12] bg-white pl-10 pr-10 text-[14px] text-[#111827] placeholder:text-[#6B7487] transition-colors duration-150 ease-unslop focus:border-[#0E3E81] focus:outline-none disabled:bg-[#ECEFF4]"
                />
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#6B7487] transition-colors hover:text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#0E3E81]/30 disabled:pointer-events-none"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" strokeWidth={1.5} />
                  ) : (
                    <Eye className="h-4 w-4" strokeWidth={1.5} />
                  )}
                </button>
              </div>
              {errors.password && (
                <p className="mt-1 text-[12px] text-[#DC2626]">{errors.password.message}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-2 inline-flex h-10 w-full items-center justify-center gap-2 rounded-[8px] bg-[#0E3E81] px-4 text-[14px] font-medium text-white transition-all duration-150 ease-unslop hover:bg-[#0A2E61] active:scale-[0.98] disabled:opacity-60"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />}
              {isSubmitting ? 'Memproses…' : 'Masuk'}
            </button>
          </form>
        </div>

        <p className="mt-6 text-center text-[12px] text-[#6B7487]">
          GO SAUDAGAR · Sistem otomasi entri & validasi data barang
        </p>
      </div>
    </div>
  );
}
