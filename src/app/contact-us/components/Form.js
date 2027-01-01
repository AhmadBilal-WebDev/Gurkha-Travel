'use client'
import { useState } from "react";
import styles from "../ContactUs.module.css";
import { notifications } from "@mantine/notifications";
import ReCAPTCHA from "react-google-recaptcha";
const initialState = {
  name: "",
  email: "",
  phone: "",
  subject: "",
  message: "",
};
export default function Form() {
  const [formData, setFormData] = useState(initialState);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [captchaToken, setCaptchaToken] = useState(null);
  // Handle input change
  const handleChange = (e) => {
    const { name, value } = e.target;
    const nextValue = name === "phone" ? value.replace(/[^\d+\s()-]/g, "") : value;

    setFormData({
      ...formData,
      [name]: nextValue,
    });

    // remove error on typing
    setErrors({
      ...errors,
      [name]: "",
    });
  };
  const handleCaptcha= (token) => {
    setCaptchaToken(token);
  };
  // Validation
  const validate = () => {
    let newErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = "Name is required";
    }

    if (!formData.email) {
      newErrors.email = "Email is required";
    } else if (
      !/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(formData.email)
    ) {
      newErrors.email = "Invalid email address";
    }

    if (!formData.phone.trim()) {
      newErrors.phone = "Mobile number is required";
    } else {
      const digits = formData.phone.replace(/\D/g, "");
      if (digits.length < 6 || digits.length > 15) {
        newErrors.phone = "Enter a valid mobile number";
      }
    }

    if (!formData.subject.trim()) {
      newErrors.subject = "Subject is required";
    }

    if (!formData.message.trim()) {
      newErrors.message = "Message is required";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Submit handler
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validate()) return;
    if (!captchaToken) {
      setErrorMsg("Please verify captcha");
      return;
    }
    try {
      setLoading(true);
      setErrorMsg("");

      const payload = {
        name: formData.name.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        mobile: formData.phone.trim(),
        subject: formData.subject.trim(),
        message: formData.message.trim(),
      };

      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/contact`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) throw new Error("Failed to submit");
      const response = await res.json();
      notifications.show({
        title: 'Success',
        message: response?.Description,
        color: 'green',
      });
      setFormData(initialState);
    } catch (error) {
      setErrorMsg("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.contactform}>
      <form onSubmit={handleSubmit} className="php-email-form">
        <div className="row gy-4">

          {/* Name */}
          <div className="col-md-6">
            <label className="pb-2">Name</label>
            <input
              type="text"
              name="name"
              className="form-control"
              value={formData.name}
              onChange={handleChange}
              placeholder="Enter Name"
              autoComplete="name"
            />
            {errors.name && <small className="text-danger">{errors.name}</small>}
          </div>

          {/* Email */}
          <div className="col-md-6">
            <label className="pb-2">Email</label>
            <input
              type="email"
              name="email"
              className="form-control"
              value={formData.email}
              onChange={handleChange}
              placeholder="e.g. example@example.com"
              autoComplete="email"
            />
            {errors.email && <small className="text-danger">{errors.email}</small>}
          </div>

          {/* Mobile */}
          <div className="col-md-6">
            <label className="pb-2">Mobile Number</label>
            <input
              type="tel"
              name="phone"
              className="form-control"
              value={formData.phone}
              onChange={handleChange}
              placeholder="e.g. +44 7700 900123"
              autoComplete="tel"
            />
            {errors.phone && <small className="text-danger">{errors.phone}</small>}
          </div>

          {/* Subject */}
          <div className="col-md-6">
            <label className="pb-2">Subject</label>
            <input
              type="text"
              name="subject"
              className="form-control"
              value={formData.subject}
              onChange={handleChange}
              placeholder="e.g. Umrah package enquiry"
            />
            {errors.subject && <small className="text-danger">{errors.subject}</small>}
          </div>

          {/* Message */}
          <div className="col-md-12 mb-2">
            <label className="pb-2">Message</label>
            <textarea
              name="message"
              rows="8"
              className="form-control"
              value={formData.message}
              onChange={handleChange}
              placeholder="Write your message here..."
            />
            {errors.message && <small className="text-danger">{errors.message}</small>}
          </div>

          <ReCAPTCHA
            sitekey="6LdH_IQsAAAAAP8J5zF09QteWVZjAjnWSJjrW64J"
            onChange={handleCaptcha}
          />

          {/* Success Message */}
          {errorMsg && (
            <div className="col-md-12 mt-2 text-success text-center">
              {errorMsg}
            </div>
          )}

          {/* Button */}
          <div className="col-md-12 text-center">
            <button
              className="btn btn-success w-100"
              type="submit"
              disabled={loading}
            >
              {loading ? "Sending..." : "Send Message"}
            </button>
          </div>

        </div>
      </form>
    </div>
  );
}
