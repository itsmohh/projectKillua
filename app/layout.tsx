import type { Metadata } from "next";
import { Archivo, Inter } from "next/font/google";
import { Suspense } from "react";
import { Analytics } from "@/components/analytics";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import "./globals.css";

// Next.js downloads these when it builds, so browsers never contact Google.
// They stand in for Suisse Int'l (text) and Ginto Nord (headlines), which need
// paid web licenses. To switch, load the licensed files here with next/font/local
// and keep the two variable names. This repo is public, so never commit them.
const body = Inter({ variable: "--font-body", subsets: ["latin"] });
const headline = Archivo({ variable: "--font-headline", subsets: ["latin"], axes: ["wdth"] });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_NAME, template: `%s | ${SITE_NAME}` },
  description:
    "Career training and pre-college programs in New Jersey for ages 14 to 21. See the cost, who can apply, and when we last checked.",
  // "./" means each page's own address, without any filters after the "?".
  alternates: { canonical: "./" },
  openGraph: { siteName: SITE_NAME, type: "website", locale: "en_US", url: "./" },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${body.variable} ${headline.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {children}
        <Suspense fallback={null}>
          <Analytics />
        </Suspense>
      </body>
    </html>
  );
}
