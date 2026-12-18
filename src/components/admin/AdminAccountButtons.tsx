'use client';

import { useRouter } from 'next/navigation';
import { FormEvent, useState } from 'react';
import { supabase } from '@/lib/supabase';

export function AdminAccountButtons() {
  const router = useRouter();
  const [openChangePw, setOpenChangePw] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  const closeModal = () => {
    if (submitting) return;
    setOpenChangePw(false);
    setNewPassword('');
    setConfirmPassword('');
    setMessage(null);
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setMessage(null);

    if (newPassword.length < 6) {
      setMessage({ type: 'err', text: 'Mật khẩu mới cần ít nhất 6 ký tự.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setMessage({ type: 'err', text: 'Mật khẩu xác nhận không khớp.' });
      return;
    }

    setSubmitting(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setSubmitting(false);

    if (error) {
      setMessage({ type: 'err', text: `Đổi mật khẩu thất bại: ${error.message}` });
      return;
    }

    setMessage({ type: 'ok', text: 'Đã đổi mật khẩu thành công.' });
    setNewPassword('');
    setConfirmPassword('');
    setTimeout(() => {
      setOpenChangePw(false);
      setMessage(null);
    }, 1000);
  };

  const handleLogout = async () => {
    if (!confirm('Bạn muốn đăng xuất khỏi trang quản trị?')) return;
    setLoggingOut(true);
    await supabase.auth.signOut();
    setLoggingOut(false);
    router.replace('/admin/login');
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setMessage(null);
          setOpenChangePw(true);
        }}
        className="rounded-lg border border-violet-300 bg-violet-50 px-3.5 py-2 text-sm font-semibold text-violet-900 hover:bg-violet-100"
      >
        🔑 Đổi mật khẩu
      </button>

      <button
        type="button"
        disabled={loggingOut}
        onClick={handleLogout}
        className="rounded-lg border border-rose-300 bg-rose-50 px-3.5 py-2 text-sm font-semibold text-rose-800 hover:bg-rose-100 disabled:opacity-50"
      >
        {loggingOut ? 'Đang thoát...' : '🚪 Đăng xuất'}
      </button>

      {openChangePw && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={handleChangePassword}
            className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <h3 className="text-lg font-extrabold text-slate-900">Đổi mật khẩu quản trị</h3>
            <p className="mt-1 text-xs text-slate-500">
              Nhập mật khẩu mới (tối thiểu 6 ký tự) cho tài khoản hiện tại.
            </p>

            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Mật khẩu mới
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  autoFocus
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-violet-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Nhập lại mật khẩu mới
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-violet-500 focus:outline-none"
                />
              </div>
            </div>

            {message && (
              <p
                className={`mt-3 rounded-lg px-3 py-2 text-xs font-semibold ${
                  message.type === 'ok'
                    ? 'bg-emerald-50 text-emerald-800'
                    : 'bg-rose-50 text-rose-700'
                }`}
              >
                {message.text}
              </p>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={closeModal}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-violet-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-violet-500 disabled:opacity-50"
              >
                {submitting ? 'Đang lưu...' : 'Lưu mật khẩu mới'}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}