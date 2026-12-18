'use client';

import { useRouter } from 'next/navigation';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';

export function AdminAccountButtons() {
  const router = useRouter();
  const menuRef = useRef<HTMLDivElement | null>(null);

  const [displayName, setDisplayName] = useState('Admin');
  const [userEmail, setUserEmail] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);

  const [openChangePw, setOpenChangePw] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getUser();
      const user = data.user;
      if (!user) return;
      const email = user.email ?? '';
      const metaName =
        (user.user_metadata?.full_name as string | undefined) ||
        (user.user_metadata?.name as string | undefined) ||
        '';
      const metaAvatar = (user.user_metadata?.avatar_url as string | undefined) || '';

      setUserEmail(email);
      setDisplayName(metaName.trim() || email.split('@')[0] || 'Admin');
      setAvatarUrl(metaAvatar.trim());
    })();
  }, []);

  useEffect(() => {
    if (!menuOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [menuOpen]);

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
    setMenuOpen(false);
    if (!confirm('Bạn muốn đăng xuất khỏi trang quản trị?')) return;
    setLoggingOut(true);
    await supabase.auth.signOut();
    setLoggingOut(false);
    router.replace('/admin/login');
  };

  const initial = (displayName.trim()[0] || 'A').toUpperCase();

  return (
    <>
      <div ref={menuRef} className="relative ml-auto shrink-0">
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          aria-label={`Tài khoản ${displayName}`}
          title={userEmail ? `${displayName} (${userEmail})` : displayName}
          className="group flex items-center gap-2 rounded-full border border-slate-300 bg-white p-1 pr-2.5 text-sm font-semibold text-slate-800 shadow-sm transition hover:border-indigo-400 hover:bg-indigo-50/50"
        >
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={displayName}
              className="h-9 w-9 shrink-0 rounded-full object-cover ring-2 ring-indigo-500/20"
            />
          ) : (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-600 to-sky-500 text-xs font-extrabold text-white ring-2 ring-indigo-500/20">
              {initial}
            </span>
          )}
          <span className="hidden max-w-[130px] truncate text-xs font-bold md:inline">
            {displayName}
          </span>
          <span className="text-[10px] text-slate-500">{menuOpen ? '▲' : '▼'}</span>
        </button>

        {menuOpen && (
          <div
            role="menu"
            className="absolute right-0 z-40 mt-2 w-60 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl"
          >
            <div className="flex items-center gap-3 border-b border-slate-100 bg-slate-50 px-3.5 py-3">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={displayName}
                  className="h-10 w-10 shrink-0 rounded-full object-cover"
                />
              ) : (
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-600 to-sky-500 text-sm font-extrabold text-white">
                  {initial}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-extrabold text-slate-900">
                  {displayName}
                </div>
                {userEmail && (
                  <div className="truncate text-[11px] text-slate-500">{userEmail}</div>
                )}
              </div>
            </div>

            <div className="p-1.5">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  setMessage(null);
                  setOpenChangePw(true);
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-slate-700 transition hover:bg-violet-50 hover:text-violet-900"
              >
                <span>🔑</span>
                <span>Đổi mật khẩu</span>
              </button>

              <button
                type="button"
                role="menuitem"
                disabled={loggingOut}
                onClick={handleLogout}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-rose-700 transition hover:bg-rose-50 disabled:opacity-50"
              >
                <span>🚪</span>
                <span>{loggingOut ? 'Đang đăng xuất...' : 'Đăng xuất'}</span>
              </button>
            </div>
          </div>
        )}
      </div>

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