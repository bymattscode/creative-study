import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import { AppProviders } from "@/components/AppProviders";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://creativestudybr.vercel.app"),
  title: {
    default: "Creative Study · Sistema gratuito de organização de estudos",
    template: "%s · Creative Study",
  },
  description:
    "Planejamento semanal e mensal automático por dificuldade, grade de aulas, matérias com tópicos e provas, revisões espaçadas 1/7/30d, estúdio Pomodoro, radar de matérias e constância mensal em uma interface limpa e 100% gratuita.",
  applicationName: "Creative Study",
};

export const viewport: Viewport = {
  themeColor: "#050507",
  colorScheme: "dark light",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('creative-study:theme');var m=(t==='light'||t==='dark')?t:'dark';var r=document.documentElement;r.dataset.theme=m;r.classList.toggle('dark',m==='dark');r.classList.toggle('light',m==='light');}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      data-theme="dark"
      suppressHydrationWarning
      className={`${plusJakartaSans.variable} ${inter.variable} dark h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full bg-transparent text-[var(--text-primary)] font-sans selection:bg-[#B8FF00] selection:text-[#09090B]">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
