import React from "react";
import styles from "./footer.module.css";
import Image from "next/image";
import Link from "next/link";
import { FaFacebookF, FaLinkedinIn, FaPhone, FaEnvelope, FaInstagram, FaTiktok } from "react-icons/fa";
import { FaLocationDot, FaXTwitter } from "react-icons/fa6";

const socialLinks = [
  { href: "https://www.facebook.com/alhijaztoursbirmingham", label: "Visit our Facebook page", icon: <FaFacebookF /> },
  { href: "https://www.instagram.com/alhijaz.tours", label: "Follow us on Instagram", icon: <FaInstagram /> },
  { href: "https://www.linkedin.com/company/alhijaztours/", label: "Connect with us on LinkedIn", icon: <FaLinkedinIn /> },
  { href: "https://www.tiktok.com/@alhijaztours", label: "Watch our TikTok videos", icon: <FaTiktok /> },
];

const quickLinks = [
  { href: "/about-us", label: "About Us" },
  { href: "/contact-us", label: "Contact Us" },
  { href: "/blogs", label: "Blogs" },
  { href: "/faqs", label: "FAQs" },
  { href: "/dashboard", label: "My Bookings" },
];

export default function Footer() {
  return (
    <footer className={styles.footerWrapper}>
      <div className={`container ${styles.footerContent}`}>
        <div className={styles.topBar}>
          <Link href="/" className={styles.footerLogo}>
            <Image
              height={88}
              width={260}
              src="/images/logo.png"
              alt="Al-Hijaz Tours"
            />
          </Link>

          <div className={styles.connect}>
            <p className={styles.connectLabel}>Connect with us</p>
            <div className={styles.socialIcons}>
              {socialLinks.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  aria-label={item.label}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {item.icon}
                </a>
              ))}
            </div>
          </div>

          <a href="tel:01217772522" className={styles.contactButton}>
            Contact Us: 0121 777 2522
          </a>
        </div>

        <div className={styles.columns}>
          <section className={styles.column}>
            <h2 className={styles.heading}>Trusted Support</h2>
            <p className={styles.text}>
              Al Hijaz Tours is a UK-based Hajj and Umrah specialist, offering expert guidance and personal support at every step of your journey.
            </p>
          </section>

          <section className={styles.column}>
            <h2 className={styles.heading}>ATOL & Booking Protection</h2>
            <p className={styles.text}>
              Al Hijaz Tours Ltd is an acting agent on behalf of Ruhani Travels, ATOL number 11540.
            </p>
            <div className={styles.reviewBadges}>
              <a
                className={styles.trustpilot}
                href="https://www.trustpilot.com/review/alhijaztours.net"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Read Al Hijaz Tours reviews on Trustpilot"
              >
                <span className={styles.trustpilotMark} aria-hidden="true">
                  <svg viewBox="0 0 24 24" focusable="false">
                    <path d="M12 1.8l2.7 6.6 7.1.6-5.4 4.6 1.7 6.9L12 16.8 5.9 20.5l1.7-6.9L2.2 9l7.1-.6L12 1.8z" />
                  </svg>
                  <span>Trustpilot</span>
                </span>
              </a>
              <a
                className={styles.googleReview}
                href="https://www.google.com/search?sca_esv=f091eafeca5423ae&sxsrf=AKL5yDj5eGrB1_WIM4inmCBpVrQebzZEDQ:1794408834907&q=alhijaz+tours+reviews&uds=AE2AFgbQPZovGwPU_8_ngWhfu0ry-YMw-7pY-pmdnoPQr0-di0pDeKnerDxpFOUnbQWrrZrAZZFHwoYfsiDAQMshOL12e3Gh3s4DM2mXSwJLJRFNqxyGHIvSTQrgmlx1kjOrxIbgryMHWeFt8COH7jZGSKFPVovkJSzzyawTU7ZEPWpPHo9bn2u2ZjxqCiynrMXNm63OgQayAa8r3FujG71qTmxy4s0_tcHjpbLGQCJL5xemCx6eOvGombrH4PW5J2XJYuNKFsj0Rnes7tn578xv8JwNQkiTdmmdGEOsaIgLso69CFUdRIrGekdQejLYc-qPH_2Di6fwmLEEt9Nl10jlRLe8tW3XDQkZJ5zs3K5jXwS7oeQZZnFhLc12KQE-70HhWEcoJnahgzWNRvtYfDvQ_QBsJ8ThBwcy-8tgN0JrFT-y75hL6aTm_gla3fDqnSqJO6nYha1T&si=AE1YtOqiKPb2pdLXAi8quZ9vbH4aVq_aX8-3H9iFBLpRNK95cx3jT_AXNRpvmJI-yybGPywjCSF5fKUGcjKYPnyxES2i9rAAKBnGumIamVHfrRawj39xzOT4WZFHpj3a9pk-1EnS9zZF&sa=X&ved=2ahUKEwjRur7plYCYAxVc9wIHHWDyNZMQk8gLegQIHRAB&ictx=1&biw=448&bih=867&dpr=3#ebo=1"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Read Al Hijaz Tours reviews on Google"
              >
                <span className={styles.googleReviewMark} aria-hidden="true">
                  <svg viewBox="0 0 24 24" focusable="false">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                  </svg>
                  <span>Reviews</span>
                </span>
              </a>
            </div>
          </section>

          <section className={styles.column}>
            <h2 className={styles.heading}>Quick Links</h2>
            <ul className={styles.quickLinks}>
              {quickLinks.map((item) => (
                <li key={item.href}>
                  <Link href={item.href}>{item.label}</Link>
                </li>
              ))}
            </ul>
          </section>

          <section className={styles.column}>
            <h2 className={styles.heading}>Contact Info</h2>
            <ul className={styles.contactList}>
              <li>
                <span className={styles.iconCircle} aria-hidden="true"><FaPhone /></span>
                <div>
                  <span className={styles.contactLabel}>Phone</span>
                  <a href="tel:01217772522">0121 777 2522</a>
                </div>
              </li>
              <li>
                <span className={styles.iconCircle} aria-hidden="true"><FaEnvelope /></span>
                <div>
                  <span className={styles.contactLabel}>Email</span>
                  <a href="mailto:info@alhijaztours.net">info@alhijaztours.net</a>
                </div>
              </li>
              <li>
                <span className={styles.iconCircle} aria-hidden="true"><FaLocationDot /></span>
                <div>
                  <span className={styles.contactLabel}>Address</span>
                  <a
                    target="_blank"
                    rel="noopener noreferrer"
                    href="https://www.google.com/maps/place/693a+Stratford+Rd,+Springfield,+Birmingham+B11+4DX/@52.4469259,-1.8602044,162m/data=!3m1!1e3!4m6!3m5!1s0x4870bbeeb8d8a42f:0x236b6f6fb188450d!8m2!3d52.4467704!4d-1.8605181!16s%2Fg%2F11mkj18ckh"
                  >
                    693a Stratford Road<br />
                    Birmingham B11 4DX, UK
                  </a>
                </div>
              </li>
            </ul>
          </section>
        </div>

        <div className={styles.bottomBar}>
          <p>Copyright © {new Date().getFullYear()} Al-Hijaz Tours. All Rights Reserved.</p>
          <div className={styles.bottomLinks}>
            <Link href="/terms-and-conditions">Terms and Conditions</Link>
            <Link href="/privacy-policy">Privacy Policy</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
