import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "An Viet Media — Mạng Xã Hội Nội Bộ",
  description:
    "Không gian nội bộ của An Viet Media: Bảng tin chung, Thư viện ảnh, Chat trực tiếp thời gian thực và Tự động tạo Video Chúc Mừng Sinh Nhật.",
  icons: {
    icon: "/logo-mark.png",
    apple: "/logo-mark.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800&family=Dancing+Script:wght@700&family=Montserrat:wght@800;900&family=Playfair+Display:ital,wght@0,700;1,600;1,700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-[#F4FAFA] text-[#102848] antialiased selection:bg-[#4DC0C4]/25 selection:text-[#102848]">
        {children}
      </body>
    </html>
  );
}
