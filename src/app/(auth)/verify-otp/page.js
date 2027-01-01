"use client";
import React, { useState, useEffect, useCallback, useRef } from "react";
import OtpInput from "react-otp-input";
import { useSession, signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { HiOutlineSparkles } from "react-icons/hi2";
import { MdEmail } from "react-icons/md";
import { FaShieldAlt } from "react-icons/fa";
import styles from "../login/login.module.css";

const RESEND_COOLDOWN = 60; // seconds

export default function VerifyOtpPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();

  // Email: from query string (initial login) OR from existing session (re-verification)
  const emailFromQuery = searchParams.get("email") || "";
  const email = emailFromQuery || session?.user?.email || "";

  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const cooldownRef = useRef(null);

  // Start resend countdown
  const startCooldown = useCallback(() => {
    setCooldown(RESEND_COOLDOWN);
    clearInterval(cooldownRef.current);
    cooldownRef.current = setInterval(() => {
      setCooldown((prev) => {
        if (prev <= 1) { clearInterval(cooldownRef.current); return 0; }
        return prev - 1;
      });
    }, 1000);
  }, []);

  useEffect(() => () => clearInterval(cooldownRef.current), []);

  // Redirect to login if no email is available and not authenticated
  useEffect(() => {
    if (status === "unauthenticated" && !emailFromQuery) {
      router.replace("/login");
    }
  }, [status, emailFromQuery, router]);


  const sendOtp = useCallback(async () => {
    if (!email) return;
    setSending(true);
    setError("");
    setSuccess("");
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/b2c/dashboard/send-otp`,
        {
          method: "POST",
          headers: { Accept: "application/json", "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        }
      );
      const data = await res.json();
      if (res.ok && data?.success !== false) {
        setSuccess(data?.message);
        startCooldown();
      } else {
        setError(data?.message);
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSending(false);
    }
  }, [email, startCooldown]);

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (otp.length !== 5) { setError("Please enter the complete 5-digit OTP."); return; }
    setLoading(true);
    setError("");
    setSuccess("");

    // signIn calls our NextAuth CredentialsProvider → authorize() verifies the OTP
    // server-side against the backend API, then issues a signed JWT on success.
    const result = await signIn("credentials", {
      email,
      otp,
      redirect: false,
    });

    if (!result?.ok) {
      // result.error carries the message thrown in authorize() (NextAuth v4 behaviour).
      setError(result?.error );
      setOtp(""); // clear so user can re-enter
      setLoading(false);
      return;
    }

    setSuccess("Verified! Redirecting...");
    // Hard navigation so the new session cookie is sent on the next request.
    // Client-side router.push races the cookie on production and middleware
    // redirects back to /login even though signIn already succeeded.
    const dest = searchParams.get("redirect") || "/dashboard";
    window.location.assign(dest);
  };

  // Auto-submit when all 5 digits are entered
  useEffect(() => {
    if (otp.length === 5) handleSubmit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [otp]);

  if (status === "loading" && !emailFromQuery) {
    return (
      <div className={styles.loginwrapper}>
        <div className="spinner-border" style={{ color: "#fff" }} role="status">
          <span className="visually-hidden">Loading...</span>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.loginwrapper}>
      <span className={styles.decorDot1} />
      <span className={styles.decorDot2} />
      <div className={styles.formCard} style={{ textAlign: "center", position: "relative", zIndex: 1 }}>

        {/* Shield icon */}
        <div className={styles.iconBadge} style={{ margin: "0 auto 1.25rem", borderRadius: "50%", width: 64, height: 64 }}>
          <FaShieldAlt size={28} color="#fff" />
        </div>

        <div className="d-flex align-items-center justify-content-center gap-2 mb-1">
          <HiOutlineSparkles color="#e8b84b" size={16} />
          <span style={{ color: "rgba(0,76,76,0.6)", fontSize: "11px", letterSpacing: "1.5px", textTransform: "uppercase", fontWeight: 700 }}>
            Security Verification
          </span>
        </div>
        <h4 className="fw-bold mb-1" style={{ color: "#0f172a", fontSize: "22px" }}>Enter Your OTP</h4>

        {/* Masked email */}
        {email && (
          <div className="d-flex align-items-center justify-content-center gap-2 mb-3" style={{ color: "#64748b", fontSize: "13.5px" }}>
            <MdEmail size={15} />
            <span>Code sent to <strong style={{ color: "rgb(0 76 76)" }}>{maskEmail(email)}</strong></span>
          </div>
        )}

        {/* OTP Input */}
        <form onSubmit={handleSubmit}>
          <div className="d-flex justify-content-center mb-3" style={{ marginTop: "0.5rem" }}>
            <OtpInput
              value={otp}
              onChange={(value) => setOtp(String(value).replace(/\D/g, ""))}
              numInputs={5}
              inputType="tel"
              renderSeparator={<span style={{ width: "8px" }} />}
              renderInput={(props) => (
                <input
                  {...props}
                  type="tel"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete="one-time-code"
                  style={{
                    width: "46px", height: "52px", fontSize: "22px", fontWeight: 700,
                    textAlign: "center", border: "2px solid",
                    borderColor: error ? "#ef4444" : props.value ? "rgb(0 76 76)" : "#d1d5db",
                    borderRadius: "10px", outline: "none", color: "#0f172a",
                    transition: "border-color 0.2s",
                    background: props.value ? "rgba(0,76,76,0.04)" : "#fff",
                  }}
                  disabled={loading}
                />
              )}
              shouldAutoFocus
            />
          </div>

          {/* Error */}
          {error && (
            <div className="rounded-3 mb-3 px-3 py-2" style={{ background: "#fef2f2", border: "1px solid #fca5a5", fontSize: "13px", color: "#dc2626" }} role="alert">
              {error}
            </div>
          )}

          {/* Success */}
          {success && !error && (
            <div className="rounded-3 mb-3 px-3 py-2" style={{ background: "#f0fdf4", border: "1px solid #86efac", fontSize: "13px", color: "#16a34a" }} role="status">
              {success}
            </div>
          )}

          {/* Verify button */}
          <button
            type="submit"
            disabled={loading || otp.length !== 5}
            style={{
              width: "100%", padding: "12px",
              background: loading || otp.length !== 5 ? "#94a3b8" : "rgb(0 76 76)",
              color: "#fff", border: "none", borderRadius: 10, fontWeight: 700,
              fontSize: "15px", cursor: loading || otp.length !== 5 ? "not-allowed" : "pointer",
              transition: "background 0.2s", marginBottom: "1rem",
            }}
          >
            {loading ? (
              <>
                <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true" />
                Verifying...
              </>
            ) : "Verify OTP"}
          </button>
        </form>

        {/* Change email */}
        <div style={{ fontSize: "13px", color: "#64748b", marginBottom: "0.75rem" }}>
          Wrong email?{" "}
          <a href="/login" style={{ color: "rgb(0 76 76)", fontWeight: 700, textDecoration: "underline" }}>
            Change email
          </a>
        </div>

        {/* Resend */}
        <div style={{ fontSize: "13px", color: "#64748b" }}>
          Didn&apos;t receive it?{" "}
          {cooldown > 0 ? (
            <span style={{ color: "rgb(0 76 76)", fontWeight: 600 }}>Resend in {cooldown}s</span>
          ) : (
            <button
              onClick={sendOtp}
              disabled={sending}
              style={{ background: "none", border: "none", color: "rgb(0 76 76)", fontWeight: 700, cursor: sending ? "not-allowed" : "pointer", padding: 0, textDecoration: "underline" }}
            >
              {sending ? "Sending..." : "Resend OTP"}
            </button>
          )}
        </div>

        <p style={{ fontSize: "11.5px", color: "#94a3b8", marginTop: "1.5rem", marginBottom: 0 }}>
          This verification is valid for <strong>1 hour</strong>. You will be asked to verify again after that.
        </p>
      </div>
    </div>
  );
}

/** john@example.com → jo**@example.com */
function maskEmail(email) {
  const [user, domain] = email.split("@");
  if (!domain) return email;
  return `${user.slice(0, 2)}${"*".repeat(Math.max(user.length - 2, 2))}@${domain}`;
}
