import "./globals.css";
import "leaflet/dist/leaflet.css";
import { Suspense } from "react";
import { ThemeProvider } from "next-themes";
import { OrgProvider } from "@/context/OrgContext";
import { I18nProvider } from "@/components/I18nContext";
import ClientWrapper from "@/components/ClientWrapper";
import TRPCProvider from "@/trpc/Provider";
import ErrorBoundary from "@/components/ErrorBoundary";

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false}>
          <TRPCProvider>
            <I18nProvider>
              <OrgProvider>
                <ClientWrapper>
                  <ErrorBoundary>
                    <Suspense fallback={<div className="p-4 text-sm text-slate-500">Loading...</div>}>
                      {children}
                    </Suspense>
                  </ErrorBoundary>
                </ClientWrapper>
              </OrgProvider>
            </I18nProvider>
          </TRPCProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}