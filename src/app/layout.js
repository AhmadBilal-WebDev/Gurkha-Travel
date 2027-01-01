import "bootstrap/dist/css/bootstrap.min.css";
import "@mantine/core/styles.css";
import "@mantine/notifications/styles.css";
import "@mantine/dates/styles.css";
import "yet-another-react-lightbox/styles.css";
import BootstrapClient from "@/components/BootstrapClient";
import ScrollTop from "@/components/ScrollTop/ScrollTop";
import "./globals.css";
import "./mediaquery.css";
import "swiper/css";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { Analytics } from "@vercel/analytics/next";
import LayoutVisibility from "@/components/LayoutVisibility";
import SessionProvider from "@/components/Auth/SessionProvider";
import { MantineProvider } from "@mantine/core";
import { CurrencyProvider } from "@/util/currency";
import { PackageCategoriesProvider } from "@/contexts/PackageCategoriesContext";
import { GoogleMapsKeyProvider } from "@/contexts/GoogleMapsKeyContext";
import { getGoogleMapsApiKey } from "@/lib/googleMapsKey";
import { Notifications } from "@mantine/notifications";
import NotificationsDedupe from "@/components/NotificationsDedupe";
import NextTopLoader from "nextjs-toploader";
import Script from "next/script";
import VipCookieConsent from "@/components/CookieConsent";
// import DisableInspect from "@/components/DisableInspect";

async function resolveMapsApiKey() {
  try {
    return await getGoogleMapsApiKey();
  } catch (error) {
    if (process.env.NODE_ENV !== "production") {
      console.warn("layout maps key:", error?.message || error);
    }
    return "";
  }
}

export const metadata = {
  metadataBase: new URL("https://alhijaztours.net"),
  title: "Umrah Packages 2026 UK | ATOL Protected Hajj & Umrah | Al Hijaz Tours",
  description:
    "Book ATOL-protected Umrah Packages 2026 from the UK with flights, 5★–3★ hotels & transport included. Trusted Hajj & Umrah travel experts.",
  keywords: [
    "Pilgrimage to Makkah",
    "Umrah visa process UK",
    "Flights to Jeddah",
    "Hotels near Haram",
    "Islamic Travel Agency UK",
    "Affordable Umrah packages from UK",
    "Luxury Umrah packages UK",
    "Islamic travel services",
    "Umrah packages with hotels",
    "Family Umrah packages UK",
    "Group Hajj packages UK ",
    "Trusted Hajj Umrah agents UK ",
    "Islamic pilgrimage travel UK",
    "Religious journey to Madinah",
  ],
  icons: {
    icon: "/favicon.png",
  },
   alternates: {
    canonical: "https://alhijaztours.net",
  },
  // verification: {
  //   google: "google77d305b7f6f43da9",
  // },
};

export default async function RootLayout({ children }) {
  const mapsApiKey = await resolveMapsApiKey();

  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://www.googletagmanager.com" />
        <link rel="dns-prefetch" href="https://www.googletagmanager.com" />
        <meta name="google-site-verification" content="LrPi-9aOkjsL7aVkJs-j4E9ChWyOya5A_bFRMlXZZeU" />
        <meta name="author" content="Al Hijaz Tours" />
        <meta name="msvalidate.01" content="F4A28D2964A77BC59283597A374690FD" />
        
        {/* Google Ads gtag */}
        <Script
          src="https://www.googletagmanager.com/gtag/js?id=G-B1DWPHWXTT"
          strategy="lazyOnload"
        />

        <Script id="google-ads-gtag" strategy="lazyOnload">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', 'G-B1DWPHWXTT');
          `}
        </Script>

        {/* Microsoft Clarity — Al Hijaz Tours (alhijaztours.net) */}
        <Script id="microsoft-clarity" strategy="lazyOnload">
          {`
            (function(c,l,a,r,i,t,y){
              c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
              t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
              y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
            })(window, document, "clarity", "script", "znqyvc8ac5");
          `}
        </Script>
      </head>
      <body id="scrool">
        {/* <DisableInspect/> */}
        <SpeedInsights />
        <Analytics />
        <VipCookieConsent/>
        <CurrencyProvider>
          <PackageCategoriesProvider>
          <GoogleMapsKeyProvider initialMapsApiKey={mapsApiKey}>
          <BootstrapClient />
          <MantineProvider>
            <NextTopLoader height={3} crawl={true} showSpinner={false} />
            <Notifications position="top-right" />
            <NotificationsDedupe />
            <SessionProvider>
              <LayoutVisibility>{children}</LayoutVisibility>
            </SessionProvider>
          </MantineProvider>
          </GoogleMapsKeyProvider>
          </PackageCategoriesProvider>
        </CurrencyProvider>
        <ScrollTop />
      </body>
    </html>
  );
}
