import type { Metadata, Viewport } from "next";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { ServiceWorkerRegistration } from "@/components/layout/service-worker-registration";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "ATHLEAT — Blue Edition",
    template: "%s | ATHLEAT",
  },
  description:
    "Train. Fuel. Evolve. Personal fitness intelligence for your fitness journey.",
  applicationName: "ATHLEAT",
  icons: {
    icon: "/athleat-icon-192.png?v=2",
    apple: "/athleat-icon-192.png?v=2",
  },
};

export const viewport: Viewport = {
  themeColor: "#F2F7FF",
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      data-theme="blue"
      data-theme-preference="blue"
      className="h-full antialiased"
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var p=localStorage.getItem("athleat-theme");if(p==="light")p="blue";if(p==="system")p=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"blue";if(p!=="blue"&&p!=="wellness"&&p!=="dark")p="blue";document.documentElement.dataset.theme=p;document.documentElement.dataset.themePreference=p;document.documentElement.classList.toggle("dark",p==="dark")}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-full font-sans">
        <ThemeProvider>
          <ServiceWorkerRegistration />
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
