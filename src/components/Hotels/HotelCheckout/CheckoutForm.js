"use client";

import React, { useState, useEffect } from "react";
import { Select } from "@mantine/core";
import { DatePickerInput } from "@mantine/dates";
import { buildCountryOptions, resolvePhoneAutofill, matchCountryOption, applyCountrySelection } from "@/util/phoneAutofill";
import { DOB_FORMAT, formatDobForApi, getDobBounds, validateDob } from "@/util/checkoutDob";
import { DUPLICATE_NAME_MESSAGE, findDuplicateNameIndices } from "@/util/guestNameValidation";
import { isValidPhoneNumber } from "libphonenumber-js";
import PackageBookingLoader from "@/components/Loader/PackageBookingLoader";
import { notifications } from "@mantine/notifications";
import { useRouter } from "next/navigation";
import { BiCreditCard, BiLock } from "react-icons/bi";
import { BsBank, BsCheckCircleFill } from "react-icons/bs";
import { GoCheckCircle } from "react-icons/go";
import { HiOutlineTrash, HiOutlineUser, HiOutlineUsers } from "react-icons/hi";
import { MdOutlineChat, MdOutlineMail, MdVerified } from "react-icons/md";
import { FaArrowLeft, FaArrowRight } from "react-icons/fa";
import LeadDetail from '@/components/LeadDetail/LeadDetail';
import Link from "next/link";
import moment from "moment";
import { ConvertPrice } from "@/components/Currency/ConvertPrice";
import styles from "./CheckoutForm.module.css";
import { isProvider } from "@/util/ProviderCodeList";

export default function CheckoutForm({ data, currency, rates }) {
    const [showLoader, setShowLoader] = useState(false);
    const [loaderError, setLoaderError] = useState("");
    const [currencyKey, setCurrencyKey] = useState("");
    const [otherGuestDetail, setOtherGuestDetail] = useState([]);
    const [otherGuestError, setOtherGuestError] = useState([]);
    const [roomOnRequest, setRoomOnRequest] = useState(false);
    const [confirmStatus, setConfirmStatus] = useState("pending");
    const [searchData, setSearchData] = useState({});
    const [paymentMethod, setPaymentMethod] = useState("card");
    const router = useRouter();
    useEffect(() => {
        if (!data?.rooms) return;
        const totals = data?.rooms ? data?.rooms.reduce(
            (acc, room) => {
                room.rates.forEach(rate => {
                    acc.adults += rate.adults || 0;
                    acc.children += rate.children || 0;
                });
                return acc;
            },
            { adults: 0, children: 0 }
        ) : [];
        const adjustedTotals = {
            ...totals,
            adults: Math.max(totals.adults - 1, 0),
        };
        setSearchData(adjustedTotals);
        const isAnyRoomOnRequest = data.rooms.some(room =>
            room.rates.some(rate => rate.on_request === true)
        );
        setRoomOnRequest(isAnyRoomOnRequest);
    }, [data]);

    useEffect(() => {
        const callCurrencyAPI = async () => {
            if (!data?.hotel_code) return;
            var APiCurrency = currency;
            if (Object.keys(rates).length === 1) {
                APiCurrency = data?.currency;
            }
            try {
                const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/hotel/checkout/currency`, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        model_id: data?.hotel_code,
                        type: "hotel",
                        display_currency: APiCurrency,
                        model_currency: data?.currency,
                    }),
                });
                const result = await response.json();
                if (result?.success) {
                    setCurrencyKey(result?.data?.uuid);
                }
            } catch (error) {
                console.error("Error calling currency API:", error);
            }
        };

        callCurrencyAPI();
    }, [currency, data]);
    // ---- Create country list array ----
    const countryOptions = buildCountryOptions();
    const dialCodeOptions = [...new Set(countryOptions.map((item) => item.code).filter(Boolean))];

    // ---- Form state ----
    const [formData, setFormData] = useState({
        title: "",
        firstName: "",
        lastName: "",
        email: "",
        dob: null,
        country: "",
        phoneCode: "",
        phone: "",
        requests: "",
        cardNumber: "",
        expiry: "",
        cvv: "",
        terms: false,
    });

    // ---- Validation errors ----
    const [errors, setErrors] = useState({});

    // ---- Handle field change ----
    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        let finalValue = type === "checkbox" ? checked : value;

        let resolvedPhoneCode = "";
        if (name === "phone" && typeof finalValue === "string") {
            const resolved = resolvePhoneAutofill(finalValue, countryOptions, {
                country: formData.country,
                phoneCode: formData.phoneCode,
            });
            resolvedPhoneCode = resolved.phoneCode || "";
            setFormData((prev) => ({
                ...prev,
                phone: resolved.phone || "",
                ...(resolved.phoneCode ? { phoneCode: resolved.phoneCode } : {}),
                ...(resolved.country ? { country: resolved.country } : {}),
            }));
        } else {
            setFormData({
                ...formData,
                [name]: finalValue,
            });
        }

        if (errors[name] || (name === "phone" && resolvedPhoneCode && errors.phoneCode)) {
            setErrors((prev) => {
                const updated = { ...prev };
                delete updated[name];
                if (name === "phone" && resolvedPhoneCode) {
                    delete updated.phoneCode;
                }
                return updated;
            });
        }
    };

    // ---- Handle country selection ----
    const handleCountryChange = (value) => {
        const applied = applyCountrySelection(value, countryOptions, formData.phone);
        setFormData({
            ...formData,
            country: applied.country,
            phoneCode: applied.phoneCode,
            phone: applied.phone,
        });

        if (errors.country || errors.phoneCode) {
            setErrors((prev) => {
                const updated = { ...prev };
                delete updated.country;
                if (applied.phoneCode) delete updated.phoneCode;
                return updated;
            });
        }
    };

    const handleCountryAutofillBlur = (e) => {
        const typed = e?.target?.value;
        if (!typed || formData.country === typed) return;
        const matched = matchCountryOption(typed, countryOptions);
        if (matched) handleCountryChange(matched.value);
    };

    const handlePhoneCodeChange = (e) => {
        setFormData((prev) => ({ ...prev, phoneCode: e.target.value }));
        if (errors.phoneCode) {
            setErrors((prev) => {
                const updated = { ...prev };
                delete updated.phoneCode;
                return updated;
            });
        }
    };
    // ---- Validation ----
    const validateForm = () => {
        const newErrors = {};
        const otherGuestErrors = [];
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!formData.title) newErrors.title = "Please select a title.";
        if (!formData.firstName) newErrors.firstName = "First name is required.";
        if (!formData.lastName) newErrors.lastName = "Last name is required.";
        if (!formData.email) {
            newErrors.email = "Email is required.";
        } else if (emailRegex.test(formData.email) === false) {
            newErrors.email = "Please enter a valid email address.";
        }
        const leadDobError = validateDob(formData.dob, "adult");
        if (leadDobError) newErrors.dob = leadDobError;
        if (!formData.country) newErrors.country = "Please select a country.";
        if (!formData.phoneCode) {
            newErrors.phoneCode = "Country code is required.";
        }
        const phoneValue = formData.phone?.trim();
        if (!phoneValue) {
            newErrors.phone = "Phone number is required.";
        } else if (formData.phoneCode) {
            const fullPhone = `${formData.phoneCode}${phoneValue.replace(/\D/g, "")}`;
            if (!isValidPhoneNumber(fullPhone)) {
                newErrors.phone = "Please enter a valid phone number.";
            }
        } else if (phoneValue.replace(/\D/g, "").length < 7) {
            newErrors.phone = "Please enter a valid phone number.";
        }
        // if (!formData.cardNumber) newErrors.cardNumber = "Card number is required.";
        // if (!formData.expiry) newErrors.expiry = "Expiry date is required.";
        // if (!formData.cvv) newErrors.cvv = "CVV is required.";
        if (!formData.terms) newErrors.terms = "You must agree to terms.";

        const allGuests = [
            { firstName: formData.firstName, lastName: formData.lastName },
            ...otherGuestDetail,
        ];
        const duplicateIndices = findDuplicateNameIndices(allGuests);
        if (duplicateIndices.has(0)) {
            newErrors.firstName = DUPLICATE_NAME_MESSAGE;
            newErrors.lastName = DUPLICATE_NAME_MESSAGE;
        }

        if (otherGuestDetail.length > 0) {
            otherGuestDetail.forEach((guest, index) => {
                const guestErrors = {};
                if (!guest.title) {
                    guestErrors.title = "Please select a title.";
                }
                if (!guest.firstName.trim()) {
                    guestErrors.firstName = "First name is required";
                }
                if (!guest.lastName.trim()) {
                    guestErrors.lastName = "Last name is required";
                }
                const guestDobError = validateDob(guest.dob, guest.type === "CH" ? "child" : "adult");
                if (guestDobError) {
                    guestErrors.dob = guestDobError;
                }
                if (duplicateIndices.has(index + 1)) {
                    guestErrors.firstName = DUPLICATE_NAME_MESSAGE;
                    guestErrors.lastName = DUPLICATE_NAME_MESSAGE;
                }
                otherGuestErrors[index] = guestErrors;
            });

            setOtherGuestError(otherGuestErrors);
        }
        setErrors(newErrors);
        return Object.keys(newErrors).length === 0 && otherGuestErrors.every(err => Object.keys(err).length === 0);
    };
    // ---- Submit handler ----
    const handleCheckout = async () => {
        if (!validateForm()) return;
        setLoaderError("");
        setConfirmStatus("pending");
        setShowLoader(true);

        // Wait for first two steps (2 seconds each)
        await new Promise(resolve => setTimeout(resolve, 1500));
        setConfirmStatus("validate");

        const otherAdults = otherGuestDetail
            .filter(item => item.type === 'AD')
            .map((item) => ({
                ...item,
                dob: formatDobForApi(item.dob),
            }));
        const childAges = (data?.request?.rooms || []).flatMap((room) => room?.children || []).map((child) => child?.age);
        const otherChilds = otherGuestDetail
            .filter(item => item.type === 'CH')
            .map((item, index) => ({
                ...item,
                age: childAges[index],
                dob: formatDobForApi(item.dob),
            }));
        let selectedPaymentMethod = 'stripe';
        if (paymentMethod === 'bank') {
            selectedPaymentMethod = 'bank_transfer';
        }
        // Calculate currency conversion
        const hotelCurrency = data?.currency;
        const grandTotal = Number(data?.total_net);

        let customerCurrency = currency;
        let customerExchangeRate = 1;
        let customerTotalAfterDiscount = grandTotal;
        if (currency !== hotelCurrency && rates[hotelCurrency] && rates[currency]) {
            const conversion = ConvertPrice(data?.total_net, data?.currency, currency, rates);
            customerCurrency = conversion.newcurrency;
            customerTotalAfterDiscount = parseFloat(conversion.newprice);

            // Calculate exchange rate
            customerExchangeRate = (rates[currency] / rates[hotelCurrency]);
        } else {
            customerCurrency = hotelCurrency;
            customerExchangeRate = 1;
            customerTotalAfterDiscount = grandTotal;
        }
        // Now make the API call
        const domain = window.location.origin;
        const checkoutUrl = window.location;
        const request = {
            "provider": data?.provider,
            "currency_uuid": currencyKey,
            "holder_title": formData?.title,
            "holder_email": formData?.email,
            "checkIn": data?.check_in,
            "checkOut": data?.check_out,
            "holder_phone": formData?.phoneCode + formData?.phone,
            "holder_country": formData?.country,
            "remark": formData?.requests,
            "otherAdults": otherAdults,
            "otherChilds": otherChilds,
            "payment_method": selectedPaymentMethod,
            "holder": {
                "name": formData.firstName,
                "surname": formData.lastName,
                "dob": formatDobForApi(formData.dob),
            },
            "holder_dob": formatDobForApi(formData.dob),
            "rooms": data.rooms.map(item => ({
                code: item.code,
                name: item.name,
                status: item.status,
                rates: item.rates.map(rate => ({
                    rate_key: rate.rate_key,
                    rate_type: rate.rate_type,
                    prebook_id: item?.metadata?.prebook_id || '',
                    rate_id: item?.metadata?.rate_id || '',
                    adults: rate.adults,
                    children: rate.children,
                    rooms: rate.rooms,
                })),
            })),
            "clientReference": `ref_${Date.now()}`,
            "currency": data?.currency,
            "booking_amount": data?.total_net,
            "converted_price": customerTotalAfterDiscount,
            "exchange_rate": customerExchangeRate,
            "converted_currency": customerCurrency,
            "success_url": `${domain}/hotels/voucher`,
            "cancel_url": `${checkoutUrl}`,

            "check_rates_request": {
                "data": data,
            }
        };

        try {
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/hotel/create-booking`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    // 'ngrok-skip-browser-warning': 'true', 
                },
                body: JSON.stringify(request),
            });
            const response = await res.json();
            if (response?.success) {
                setConfirmStatus("reserve");
                if (roomOnRequest || selectedPaymentMethod === 'bank_transfer') {
                    // Keep loader open until voucher page takes over
                    window.location.assign(`/hotels/voucher/${response?.data?.invoice_number}`);
                    return;
                }
                await new Promise(resolve => setTimeout(resolve, 800));
                setConfirmStatus("payment");
                const checkoutUrl = response?.data?.checkout_url;
                // Keep loader open until Stripe page takes over
                setTimeout(() => {
                    if (checkoutUrl) {
                        window.location.assign(checkoutUrl);
                    } else {
                        setLoaderError("Payment link missing. Please try again.");
                        setConfirmStatus("error");
                        setTimeout(() => setShowLoader(false), 1000);
                    }
                }, 600);
            } else {
                setLoaderError(response?.error?.message || "Booking failed. Please try again.");
                setConfirmStatus("error");
                setTimeout(() => {
                    setShowLoader(false);
                    notifications.show({
                        title: 'Error',
                        message: response?.error?.message,
                        autoClose: 3500,
                        color: 'red'
                    })
                }, 1000);

            }
        } catch (err) {
            setLoaderError("A network error occurred. Please try again.");
            setConfirmStatus("error");
            setTimeout(() => setShowLoader(false), 1000);
        }
    };
    const handleGuestAdd = () => {
        const totalAllowed = searchData?.adults + searchData?.children;
        const currentAdults = otherGuestDetail.filter(g => g.type === 'AD').length;
        const currentChildren = otherGuestDetail.filter(g => g.type === 'CH').length;
        if (otherGuestDetail.length >= totalAllowed) {
            return;
        }
        setOtherGuestError([])
        if (currentAdults < searchData?.adults) {
            setOtherGuestDetail([...otherGuestDetail, { title: '', firstName: '', lastName: '', type: 'AD', dob: null }]);
        } else if (currentChildren < searchData?.children) {
            setOtherGuestDetail([...otherGuestDetail, { title: '', firstName: '', lastName: '', type: 'CH', dob: null }]);
        }

    };
    const handleGuestRemove = (index) => {
        const updatedGuests = otherGuestDetail.filter((_, i) => i !== index);
        setOtherGuestDetail(updatedGuests);
    };
    const handleGuestChange = (e, index) => {
        const { name, value } = e.target;
        const updatedGuests = [...otherGuestDetail];
        updatedGuests[index][name] = value;
        setOtherGuestDetail(updatedGuests);

        const updatedErrors = [...otherGuestError];
        if (updatedErrors[index]?.[name]) {
            updatedErrors[index][name] = "";
            setOtherGuestError(updatedErrors);
        }
    };
    const handleLeadDobChange = (date) => {
        setFormData((prev) => ({ ...prev, dob: date }));
        if (errors.dob) {
            setErrors((prev) => {
                const updated = { ...prev };
                delete updated.dob;
                return updated;
            });
        }
    };
    const handleGuestDobChange = (date, index) => {
        const updatedGuests = [...otherGuestDetail];
        updatedGuests[index] = { ...updatedGuests[index], dob: date };
        setOtherGuestDetail(updatedGuests);

        const updatedErrors = [...otherGuestError];
        if (updatedErrors[index]?.dob) {
            updatedErrors[index] = { ...updatedErrors[index], dob: "" };
            setOtherGuestError(updatedErrors);
        }
    };
    const handleLoaderComplete = () => {

    }
    const totalAllowedGuests = (searchData?.adults || 0) + (searchData?.children || 0);
    const canAddGuest = otherGuestDetail.length < totalAllowedGuests;

    return (
        <div className={styles.formWrapper}>
            <LeadDetail setFormData={setFormData} />
            {showLoader && (
                <PackageBookingLoader
                    errorMessage={loaderError}
                    showLoader={showLoader}
                    onComplete={handleLoaderComplete}
                    confirmStatus={confirmStatus}
                    componentName="Room"
                />
            )}

            {/* <div className={styles.alertBanner} role="alert">
                <GoCheckCircle size={18} /> Almost done! Just fill in the required info
            </div> */}

            {/* Lead Guest Info */}
            <div className={styles.guestCard}>
                <div className={styles.guestCardHeader}>
                    <div className={styles.guestCardTitleWrap}>
                        <HiOutlineUser className={styles.guestCardIcon} aria-hidden="true" />
                        <h2 className={styles.guestCardTitle}>Lead guest</h2>
                    </div>
                    <span className={styles.leadBadge}>Lead traveller</span>
                </div>

                <div className={styles.nameGrid}>
                    <div className={styles.fieldGroup}>
                        <label htmlFor="title" className={styles.guestLabel}>
                            Title <span className={styles.required}>*</span>
                        </label>
                        <select
                            id="title"
                            name="title"
                            value={formData.title}
                            onChange={handleChange}
                            className={`${styles.guestInput} ${styles.guestSelect} ${errors.title ? `is-invalid ${styles.inputError}` : ""}`}
                        >
                            <option value="">Select</option>
                            <option value="MR">Mr</option>
                            <option value="MRS">Mrs</option>
                        </select>
                        {errors.title && <p className={styles.errorText}>{errors.title}</p>}
                    </div>

                    <div className={styles.fieldGroup}>
                        <label htmlFor="firstName" className={styles.guestLabel}>
                            First name <span className={styles.required}>*</span>
                        </label>
                        <input
                            type="text"
                            id="firstName"
                            name="firstName"
                            value={formData.firstName}
                            onChange={handleChange}
                            className={`${styles.guestInput} ${errors.firstName ? `is-invalid ${styles.inputError}` : ""}`}
                            placeholder="First name"
                            autoComplete="off"
                        />
                        {errors.firstName && <p className={styles.errorText}>{errors.firstName}</p>}
                    </div>

                    <div className={styles.fieldGroup}>
                        <label htmlFor="lastName" className={styles.guestLabel}>
                            Last name <span className={styles.required}>*</span>
                        </label>
                        <input
                            type="text"
                            id="lastName"
                            name="lastName"
                            value={formData.lastName}
                            onChange={handleChange}
                            className={`${styles.guestInput} ${errors.lastName ? `is-invalid ${styles.inputError}` : ""}`}
                            placeholder="Last name"
                            autoComplete="off"
                        />
                        {errors.lastName && <p className={styles.errorText}>{errors.lastName}</p>}
                    </div>
                </div>
            </div>

            <div className={styles.guestCard}>
                <div className={styles.guestCardHeader}>
                    <div className={styles.guestCardTitleWrap}>
                        <MdOutlineMail className={styles.guestCardIcon} aria-hidden="true" />
                        <h2 className={styles.guestCardTitle}>Contact details</h2>
                    </div>
                    <span className={styles.privateBadge}>
                        <BiLock size={15} aria-hidden="true" />
                        Kept private
                    </span>
                </div>

                <div className={styles.contactGrid}>
                    <div className={styles.fieldGroup}>
                        <label htmlFor="email" className={styles.guestLabel}>
                            Email address <span className={styles.required}>*</span>
                        </label>
                        <input
                            type="email"
                            id="email"
                            name="email"
                            value={formData.email}
                            onChange={handleChange}
                            className={`${styles.guestInput} ${errors.email ? `is-invalid ${styles.inputError}` : ""}`}
                            placeholder="you@example.com"
                            autoComplete="off"
                        />
                        {errors.email && <p className={styles.errorText}>{errors.email}</p>}
                    </div>

                    <div className={styles.fieldGroup}>
                        <label htmlFor="phone" className={styles.guestLabel}>
                            Mobile number <span className={styles.required}>*</span>
                        </label>
                        <div className={styles.mobileRow}>
                            <div className={styles.mobileField}>
                                <select
                                    className={`${styles.dialCode} ${errors.phoneCode ? styles.inputError : ""}`}
                                    value={formData.phoneCode || ""}
                                    onChange={handlePhoneCodeChange}
                                    aria-label="Country calling code"
                                    aria-invalid={Boolean(errors.phoneCode)}
                                >
                                    <option value="">+__</option>
                                    {dialCodeOptions.map((code) => (
                                        <option key={code} value={code}>{code}</option>
                                    ))}
                                </select>
                                {errors.phoneCode && <p className={styles.errorText}>{errors.phoneCode}</p>}
                            </div>
                            <div className={styles.mobileField}>
                                <input
                                    type="tel"
                                    id="phone"
                                    name="phone"
                                    value={formData.phone}
                                    onChange={handleChange}
                                    onKeyDown={(e) => {
                                        if (e.ctrlKey || e.metaKey || e.altKey) return;
                                        if (
                                            !/[0-9+]/.test(e.key) &&
                                            !['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'Tab', 'Home', 'End'].includes(e.key)
                                        ) {
                                            e.preventDefault();
                                        }
                                    }}
                                    className={`${styles.guestInput} ${styles.mobileInput} ${errors.phone ? `is-invalid ${styles.inputError}` : ""}`}
                                    placeholder="7700 900123"
                                    autoComplete="tel"
                                    inputMode="tel"
                                    aria-invalid={Boolean(errors.phone)}
                                />
                                {errors.phone && <p className={styles.errorText}>{errors.phone}</p>}
                            </div>
                        </div>
                    </div>
                </div>

                <div className={styles.countryRow}>
                    <div className={styles.fieldGroup}>
                        <label htmlFor="dob" className={styles.guestLabel}>
                            Date of birth <span className={styles.required}>*</span>
                        </label>
                        <DatePickerInput
                            minDate={getDobBounds("adult").minDate}
                            maxDate={getDobBounds("adult").maxDate}
                            defaultDate={formData.dob || getDobBounds("adult").defaultDate}
                            placeholder="DD-MM-YYYY"
                            valueFormat={DOB_FORMAT}
                            clearable
                            error={errors.dob}
                            value={formData.dob || null}
                            onChange={handleLeadDobChange}
                            classNames={{ root: styles.guestDate }}
                        />
                    </div>
                    <div className={styles.fieldGroup}>
                        <label htmlFor="country" className={styles.guestLabel}>
                            Country of residence <span className={styles.required}>*</span>
                        </label>
                        <Select
                            id="country"
                            placeholder="Select country"
                            searchable
                            data={countryOptions}
                            value={formData.country || null}
                            limit={50}
                            onChange={handleCountryChange}
                            onBlur={handleCountryAutofillBlur}
                            inputProps={{
                                autoComplete: "country-name",
                                name: "country",
                            }}
                            error={errors.country}
                            classNames={{ root: styles.guestCountry }}
                        />
                    </div>
                </div>

                <p className={styles.contactNote}>
                    We&apos;ll send your confirmation and e-tickets here.
                </p>
            </div>

            {/* Other Guest Info */}
            {(canAddGuest || otherGuestDetail.length > 0) && (
                <div className={styles.otherCard}>
                    <div className={styles.otherHeader}>
                        <div className={styles.otherTitleWrap}>
                            <HiOutlineUsers className={styles.guestCardIcon} aria-hidden="true" />
                            <h2 className={styles.guestCardTitle}>Other guests</h2>
                            <span className={styles.optionalBadge}>Optional</span>
                        </div>
                        {canAddGuest && (
                            <button
                                type="button"
                                onClick={handleGuestAdd}
                                className={styles.otherAddBtn}
                            >
                                <span aria-hidden="true">+</span>
                                Add new guest
                            </button>
                        )}
                    </div>

                    {otherGuestDetail.length === 0 && (
                        <p className={styles.otherEmpty}>
                            Add the names of other people in your group (optional).
                        </p>
                    )}

                    {otherGuestDetail.map((item, index) => (
                        <div key={index} className={styles.otherGuestRow}>
                            <div className={styles.otherGuestIndex}>
                                <span>{index + 2}</span>
                                {item.type === 'CH' && <em>Child</em>}
                            </div>
                            <div className={styles.otherGuestFields}>
                                <div className={styles.otherNameGrid}>
                                    <div className={styles.fieldGroup}>
                                        <label className={styles.guestLabel} htmlFor={`other-title-${index}`}>
                                            Title <span className={styles.required}>*</span>
                                        </label>
                                        <select
                                            id={`other-title-${index}`}
                                            name="title"
                                            value={item.title || ""}
                                            onChange={(e) => handleGuestChange(e, index)}
                                            className={`${styles.guestInput} ${styles.guestSelect} ${otherGuestError[index]?.title ? `is-invalid ${styles.inputError}` : ""}`}
                                        >
                                            <option value="">Select</option>
                                            <option value="MR">Mr</option>
                                            <option value="MRS">Mrs</option>
                                        </select>
                                        {otherGuestError[index]?.title && (
                                            <p className={styles.errorText}>{otherGuestError[index].title}</p>
                                        )}
                                    </div>
                                    <div className={styles.fieldGroup}>
                                        <label className={styles.guestLabel}>
                                            First name <span className={styles.required}>*</span>
                                        </label>
                                        <input
                                            type="text"
                                            name="firstName"
                                            onChange={(e) => handleGuestChange(e, index)}
                                            value={item.firstName}
                                            placeholder="First name"
                                            className={`${styles.guestInput} ${otherGuestError[index]?.firstName ? `is-invalid ${styles.inputError}` : ""}`}
                                        />
                                        {otherGuestError[index]?.firstName && (
                                            <p className={styles.errorText}>{otherGuestError[index].firstName}</p>
                                        )}
                                    </div>
                                    <div className={styles.fieldGroup}>
                                        <label className={styles.guestLabel}>
                                            Last name <span className={styles.required}>*</span>
                                        </label>
                                        <input
                                            type="text"
                                            name="lastName"
                                            onChange={(e) => handleGuestChange(e, index)}
                                            value={item.lastName}
                                            placeholder="Last name"
                                            className={`${styles.guestInput} ${otherGuestError[index]?.lastName ? `is-invalid ${styles.inputError}` : ""}`}
                                        />
                                        {otherGuestError[index]?.lastName && (
                                            <p className={styles.errorText}>{otherGuestError[index].lastName}</p>
                                        )}
                                    </div>
                                </div>
                                <div className={styles.otherDob}>
                                    <label className={styles.guestLabel}>
                                        Date of birth <span className={styles.required}>*</span>
                                    </label>
                                    <DatePickerInput
                                        minDate={getDobBounds(item.type === "CH" ? "child" : "adult").minDate}
                                        maxDate={getDobBounds(item.type === "CH" ? "child" : "adult").maxDate}
                                        defaultDate={item.dob || getDobBounds(item.type === "CH" ? "child" : "adult").defaultDate}
                                        placeholder="DD-MM-YYYY"
                                        valueFormat={DOB_FORMAT}
                                        clearable
                                        error={otherGuestError[index]?.dob}
                                        value={item.dob || null}
                                        onChange={(date) => handleGuestDobChange(date, index)}
                                        classNames={{ root: styles.guestDate }}
                                    />
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => handleGuestRemove(index)}
                                className={styles.otherRemoveBtn}
                                aria-label={`Remove guest ${index + 2}`}
                            >
                                <HiOutlineTrash size={18} />
                            </button>
                        </div>
                    ))}
                </div>
            )}

            {/* Special Requests */}
            <div className={styles.otherCard}>
                <div className={styles.otherHeader}>
                    <div className={styles.otherTitleWrap}>
                        <MdOutlineChat className={styles.guestCardIcon} aria-hidden="true" />
                        <h2 className={styles.guestCardTitle}>Special requests</h2>
                        <span className={styles.optionalBadge}>Optional</span>
                    </div>
                </div>
                <p className={styles.otherEmpty}>
                    Special requests cannot be guaranteed – but the property will do its best to meet your needs.
                </p>
                <div className={styles.requestField}>
                    <label htmlFor="requests" className={styles.guestLabel}>
                        Please write your requests in English
                    </label>
                    <textarea
                        id="requests"
                        className={styles.requestTextarea}
                        rows={5}
                        name="requests"
                        value={formData.requests}
                        onChange={handleChange}
                    />
                </div>
            </div>

            {/* Payment */}
            <div className={styles.otherCard}>
                <section>
                    <div className={styles.otherHeader}>
                        <div className={styles.otherTitleWrap}>
                            <BiCreditCard className={styles.guestCardIcon} size={20} />
                            <h2 className={styles.guestCardTitle}>Payment</h2>
                        </div>
                    </div>
                    <p className={styles.otherEmpty}>Select your preferred payment method</p>
                    {roomOnRequest ? (
                        <div className={styles.onRequestNote}>
                            An On Request room is not instantly confirmed and requires approval from the hotel before the booking can be finalized. This means the availability and price are subject to confirmation at the time of request, and the room may not be guaranteed immediately. For this reason, payment cannot be processed during checkout. Once the booking is confirmed, you will be notified and can proceed with the payment to secure your reservation.
                        </div>
                    ) : (
                        <div className={styles.payOptions}>
                            <button
                                type="button"
                                className={`${styles.payOption} ${paymentMethod === "card" ? styles.payOptionActive : ""}`}
                                onClick={() => setPaymentMethod("card")}
                            >
                                <span className={styles.payRadio}>
                                    <span className={styles.payRadioDot}></span>
                                </span>
                                <span className={styles.payIcon}>
                                    <BiCreditCard size={20} />
                                </span>
                                <span className={styles.payCopy}>
                                    <span className={styles.payLabel}>Debit / Credit Card</span>
                                    <span className={styles.payDesc}>Visa, Mastercard, Amex &amp; more</span>
                                </span>
                                <span className={styles.payBrands}>
                                    <span className={`${styles.payBrand} ${styles.payBrandVisa}`}>VISA</span>
                                    <span className={`${styles.payBrand} ${styles.payBrandMc}`}>MC</span>
                                    <span className={`${styles.payBrand} ${styles.payBrandAmex}`}>AMEX</span>
                                </span>
                            </button>

                            {(moment(data?.check_in).isAfter(moment().add(3, 'days')) && isProvider(data, 'custom')) && (
                                <button
                                    type="button"
                                    className={`${styles.payOption} ${paymentMethod === "bank" ? styles.payOptionActive : ""}`}
                                    onClick={() => setPaymentMethod("bank")}
                                >
                                    <span className={styles.payRadio}>
                                        <span className={styles.payRadioDot}></span>
                                    </span>
                                    <span className={`${styles.payIcon} ${styles.payIconBank}`}>
                                        <BsBank size={18} />
                                    </span>
                                    <span className={styles.payCopy}>
                                        <span className={styles.payLabel}>Bank Transfer</span>
                                        <span className={styles.payDesc}>Direct deposit to our account</span>
                                    </span>
                                </button>
                            )}
                        </div>
                    )}

                    {paymentMethod === "card" && !roomOnRequest && (
                        <div className={styles.payContent}>
                            <div className={styles.stripeBar}>
                                <div className={styles.stripeLeft}>
                                    <BiLock size={16} />
                                    Secured &amp; powered by <strong>Stripe</strong>
                                </div>
                                <div className={styles.trustBadges}>
                                    <span className={styles.trustBadge}><BsCheckCircleFill size={11} /> 256-bit SSL</span>
                                    <span className={styles.trustBadge}><BsCheckCircleFill size={11} /> PCI DSS Compliant</span>
                                    <span className={styles.trustBadge}><BsCheckCircleFill size={11} /> 3D Secure</span>
                                </div>
                            </div>
                        </div>
                    )}

                    {paymentMethod === "bank" && !roomOnRequest && (
                        <div className={styles.payContent}>
                            <div className={styles.bankCard}>
                                <div className={styles.bankHeader}>
                                    <BsBank size={18} />
                                    <h3>Our Bank Account Details</h3>
                                </div>
                                <div className={styles.bankRows}>
                                    <div className={styles.bankRow}>
                                        <span className={styles.bankKey}>Account Title</span>
                                        <span className={styles.bankVal}>Al Hijaz Tours Ltd</span>
                                    </div>
                                    <div className={styles.bankRow}>
                                        <span className={styles.bankKey}>Account Number</span>
                                        <span className={styles.bankVal}>58516868</span>
                                    </div>
                                    <div className={styles.bankRow}>
                                        <span className={styles.bankKey}>Sort Code</span>
                                        <span className={styles.bankVal}>309950</span>
                                    </div>
                                </div>
                            </div>
                            <div className={styles.bankNote}>
                                <MdVerified size={15} />
                                <span>
                                    After completing the bank transfer, please send the payment receipt to
                                    {" "}<strong>info@alhijaztours.net</strong> with your booking reference.
                                    Your booking will be confirmed within <strong>24 hours</strong> of payment verification.
                                </span>
                            </div>
                        </div>
                    )}
                </section>
            </div>

            {/* Terms & Submit */}
            <div className={`${styles.termsCard} ${errors.terms ? styles.termsCardError : ""}`}>
                <div className={styles.termsRow}>
                    <input
                        className={`${styles.termsCheckbox} ${errors.terms ? styles.termsCheckboxError : ""}`}
                        type="checkbox"
                        id="terms"
                        name="terms"
                        checked={formData.terms}
                        onChange={handleChange}
                        aria-invalid={Boolean(errors.terms)}
                    />
                    <label className={`${styles.termsLabel} ${errors.terms ? styles.termsLabelError : ""}`} htmlFor="terms">
                        I agree to the{" "}
                        <Link href="/terms-and-conditions" target="_blank" className={`${styles.termsLink} ${errors.terms ? styles.termsLinkError : ""}`}>
                            terms and conditions
                        </Link>
                        . <span className={styles.required}>*</span>
                    </label>
                </div>
                {errors.terms && <p className={styles.errorText}>{errors.terms}</p>}
            </div>

            {/* {(Object.keys(errors).length > 0 || otherGuestError.some((err) => err && Object.keys(err).length > 0)) && (
                <p className={styles.errorText} role="alert">
                    Please fill all the details
                </p>
            )} */}
            <div className={styles.footerActions}>
                    <button
                        type="button"
                        className={styles.backBtn}
                        onClick={() => {
                            if (window.history.length > 1) {
                                router.back();
                                return;
                            }
                            router.push("/hotels");
                        }}
                    >
                        <FaArrowLeft aria-hidden="true" />
                        Back
                    </button>
                    <button
                        onClick={handleCheckout}
                        type="button"
                        className={styles.submitBtn}
                    >
                        Continue to payment
                        <FaArrowRight aria-hidden="true" />
                    </button>
            </div>
        </div>
    );
}

