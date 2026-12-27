import type { Metadata } from "next";
import { Bricolage_Grotesque, Figtree } from "next/font/google";
import { Suspense } from "react";
import { Analytics } from "@/components/analytics";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import "./globals.css";

// Next.js downloads these when it builds, so browsers never contact Google.
const headline = Bricolage_Grotesque({
  variable: "--font-headline",
  subsets: ["latin"],
  axes: ["opsz"],
});

const body = Figtree({ variable: "--font-body", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_NAME, template: `%s | ${SITE_NAME}` },
  description:
    "Trade training and pre-college programs in New Jersey for ages 14 to 21. See the cost, who can apply, and where every fact comes from.",
  // "./" means each page's own address, without any filters after the "?".
  alternates: { canonical: "./" },
  openGraph: { siteName: SITE_NAME, type: "website", locale: "en_US", url: "./" },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${headline.variable} ${body.variable} h-full antialiased`}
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
