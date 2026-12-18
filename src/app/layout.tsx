import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Ôn Tập Kiểm Tra & Theo Dõi Phổ Điểm',
  description: 'Ứng dụng ôn tập kiểm tra tối giản, quản trị bộ câu hỏi và thống kê phổ điểm',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}