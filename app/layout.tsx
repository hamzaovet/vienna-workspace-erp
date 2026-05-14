import type { Metadata } from "next";
import { Reem_Kufi, Tajawal } from "next/font/google";
import "./globals.css";
import GlobalPopupAd from "@/components/GlobalPopupAd";
import Providers from "./Providers";
import { Toaster } from "react-hot-toast";

// Reem Kufi: Geometric Kufi-style Arabic — matches the angular, structured logo font
const reemKufi = Reem_Kufi({
  variable: "--font-cairo",
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

// Tajawal: Clean, modern Arabic for body text
const tajawal = Tajawal({
  variable: "--font-tajawal",
  subsets: ["arabic"],
  weight: ["400", "500", "700", "800"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "ORCA FLOW | الإدارة الصناعية واللوجستية",
  description: "عصب الإدارة الصناعية واللوجستية. السيطرة التامة من خط الإنتاج إلى رف المعرض.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ar"
      dir="rtl"
      className={`${reemKufi.variable} ${tajawal.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col" suppressHydrationWarning>
        <Providers>
          <Toaster 
            position="top-center"
            toastOptions={{
              style: {
                background: '#0a0a0c',
                color: '#fff',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: '1rem',
                padding: '1rem 1.5rem',
                fontWeight: 'bold',
                fontSize: '14px',
                fontFamily: 'inherit'
              },
              success: {
                iconTheme: {
                  primary: '#FF9900',
                  secondary: '#fff',
                },
              },
            }}
          />
          <GlobalPopupAd />
          {children}
        </Providers>
      </body>
    </html>
  );
}
