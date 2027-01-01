"use client";
import React, { useState } from "react";
import styles from "./login.module.css";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { MdEmail, MdArrowForward } from "react-icons/md";
import { IoWarning } from "react-icons/io5";
import { BiLockAlt } from "react-icons/bi";
import { HiOutlineShieldCheck } from "react-icons/hi2";
import { FaCheckCircle } from "react-icons/fa";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const router = useRouter();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/b2c/dashboard/send-otp`,
        {
          method: "POST",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ email }),
        }
      );

      const data = await res.json();
      if (res.ok && data?.success !== false) {
        setSuccess(data?.message);
        router.push(`/verify-otp?email=${encodeURIComponent(email)}`);
      } else {
        setError(data?.message);
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    setEmail(e.target.value);
    setError("");
    setSuccess("");
  };

  return (
    <div className={styles.page}>
      {/* ── Brand visual panel ── */}
      <aside className={styles.brandPanel} aria-hidden="false">
        <div className={styles.brandMedia}>
          <Image
            src="/images/BlogHeroBG.jpg"
            alt="Al-Masjid an-Nabawi, Madinah"
            fill
            priority
            sizes="(max-width: 900px) 100vw, 52vw"
            className={styles.brandImage}
          />
          <div className={styles.brandScrim} />
        </div>

        <div className={styles.brandContent}>

          <div className={styles.brandCopy}>
            <h1 className={styles.brandHeadline}>
            Secure Your Spot Today for This Blessed Journey 
            </h1>
            <p className={styles.brandLead}>
            Book holiday packages with flights, hotels, transfers, and excursions, all with clear, upfront pricing.
            </p>
          </div>

          <ul className={styles.trustList}>
            <li>
              <FaCheckCircle /> ATOL Protected
            </li>
            <li>
              <FaCheckCircle /> Secure OTP Login
            </li>
            <li>
              <FaCheckCircle /> 24/7 Travel Support
            </li>
          </ul>
        </div>
      </aside>

      {/* ── Form panel ── */}
      <main className={styles.formPanel}>
        <div className={styles.formShell}>
          <div className={styles.mobileBrand}>
            <Link href="/">
              <Image
                src="/images/logo.png"
                alt="Al Hijaz Tours"
                width={140}
                height={44}
                className={styles.mobileLogo}
                priority
              />
            </Link>
          </div>

          <div className={styles.formHeader}>
            <span className={styles.iconBadge} aria-hidden="true">
              <HiOutlineShieldCheck size={26} />
            </span>
            <h2 className={styles.formTitle}>Welcome</h2>
            <p className={styles.formSubtitle}>
              Enter your email and we&apos;ll send a one-time passcode to sign
              you in securely.
            </p>
          </div>

          <form onSubmit={handleSubmit} className={styles.form} noValidate>
            <div className={styles.inputGroup}>
              <label htmlFor="email" className={styles.inputLabel}>
                Email address
              </label>
              <div className={styles.inputWrapper}>
                <span className={styles.inputIcon}>
                  <MdEmail size={18} />
                </span>
                <input
                  type="email"
                  className={styles.formInput}
                  id="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={handleChange}
                  required
                  disabled={loading}
                  autoComplete="email"
                  inputMode="email"
                />
              </div>
            </div>

            {error && (
              <div className={styles.errorAlert} role="alert">
                <IoWarning size={16} />
                <span>{error}</span>
              </div>
            )}

            {success && (
              <div className={styles.successAlert} role="status">
                {success}
              </div>
            )}

            <button
              type="submit"
              className={styles.loginbtn}
              disabled={loading}
            >
              {loading ? (
                <>
                  <span
                    className="spinner-border spinner-border-sm"
                    role="status"
                    aria-hidden="true"
                  />
                  Sending OTP…
                </>
              ) : (
                <>
                  Continue
                  <MdArrowForward size={18} />
                </>
              )}
            </button>
          </form>

          <p className={styles.footerNote}>
            <BiLockAlt size={14} />
            A 5-digit verification code will be sent to your email
          </p>

          <p className={styles.backHome}>
            <Link href="/">← Back to homepage</Link>
          </p>
        </div>
      </main>
    </div>
  );
}
