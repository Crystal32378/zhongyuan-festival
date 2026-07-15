import type { Metadata } from "next";
import { Noto_Serif_TC, Noto_Sans_TC } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";

const notoSerifTC = Noto_Serif_TC({
  variable: "--font-noto-serif-tc",
  subsets: ["latin"],
  weight: ["400", "700", "900"],
});

const notoSansTC = Noto_Sans_TC({
  variable: "--font-noto-sans-tc",
  subsets: ["latin"],
  weight: ["400", "500", "700", "900"],
});

export const metadata: Metadata = {
  title: "中元普渡線上祭壇 · 招待好兄弟",
  description:
    "農曆七月，線上中元普渡祭壇。擺供品、點香、燒紙錢，好兄弟自動來訪領食，累積功德、超渡孤魂。復古台味視覺，重現 80 年代廟口普渡的熱鬧氛圍。",
  keywords: [
    "中元普渡",
    "中元節",
    "好兄弟",
    "鬼月",
    "線上祭壇",
    "燒紙錢",
    "普渡拜拜",
    "台灣民俗",
  ],
  authors: [{ name: "Crystal32378" }],
  icons: {
    icon: "/favicon.svg",
  },
  openGraph: {
    title: "中元普渡線上祭壇 · 招待好兄弟",
    description: "農曆七月線上普渡，擺供品、點香、燒紙錢，招待好兄弟。",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-TW" suppressHydrationWarning>
      <body
        className={`${notoSerifTC.variable} ${notoSansTC.variable} antialiased`}
        style={{ backgroundColor: "#0d1117", color: "#f5e6c8" }}
      >
        {children}
        <Toaster />
      </body>
    </html>
  );
}
