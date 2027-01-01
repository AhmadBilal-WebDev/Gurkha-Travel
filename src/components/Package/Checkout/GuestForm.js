'use client'
import React, { useState, useEffect } from 'react'
import { Select } from "@mantine/core";
import { DatePickerInput } from "@mantine/dates";
import { buildCountryOptions, resolvePhoneAutofill, matchCountryOption, applyCountrySelection } from '@/util/phoneAutofill';
import { DOB_FORMAT, formatDobForApi, getDobBounds, validateDob } from '@/util/checkoutDob';
import { TiDeleteOutline } from "react-icons/ti";
import { useRouter } from 'next/navigation';
import { notifications } from '@mantine/notifications';
import PackageBookingLoader from '@/components/Loader/PackageBookingLoader';
import { useCurrency } from '@/util/currency';
import { ConvertPrice } from '@/components/Currency/ConvertPrice';
import LeadDetail from '@/components/LeadDetail/LeadDetail';
import Autocomplete from "react-google-autocomplete";
import Link from 'next/link';
import { IoPersonAddOutline, IoShieldCheckmarkOutline, IoLockClosed, IoMailOutline } from 'react-icons/io5';
import { FaCcAmex, FaCcDiscover, FaCcMastercard, FaCcVisa } from 'react-icons/fa';
import moment from 'moment';
import { DUPLICATE_NAME_MESSAGE, findDuplicateNameIndices } from '@/util/guestNameValidation';
import PriceDisplay from '@/components/Currency/PriceDisplay';
import { useGoogleMapsKey } from '@/contexts/GoogleMapsKeyContext';
import styles from './GuestForm.module.css';

export default function GuestForm({
    packageDetail,
    servicesTotal,
    selectedServices,
    expandedRooms,
    onStepChange,
}) {
    const [errors, setErrors] = useState({});
    const router = useRouter();
    const { mapsApiKey } = useGoogleMapsKey();
    const { currency, rates } = useCurrency();
    const [totalPersons, setTotalPersons] = useState({ adults: 0, children: 0, infants: 0 });
    const [otherGuestDetail, setOtherGuestDetail] = useState([]);
    const [otherGuestError, setOtherGuestError] = useState([]);
    const [loading, setLoading] = useState(false);
    const [loaderError, setLoaderError] = useState("");
    const [confirmStatus, setConfirmStatus] = useState("pending"); // "pending" | "booking" | "payment" | "success" | "error"
    const [checkoutStep, setCheckoutStep] = useState('details'); // details | review
    const [formData, setFormData] = useState({
        title: "",
        address: "",
        firstName: "",
        lastName: "",
        email: "",
        dob: null,
        country: "",
        phoneCode: "",
        phone: "",
        requests: "",
        gender: "male",
        terms: false,
    });

    useEffect(() => {
        onStepChange?.(checkoutStep);
    }, [checkoutStep, onStepChange]);

    // iOS Safari often ignores scrollTo during the same tick as a large re-render;
    // scroll after paint so payment/details always open from the top.
    useEffect(() => {
        if (typeof window === 'undefined') return;

        const scrollToTop = () => {
            window.scrollTo(0, 0);
            document.documentElement.scrollTop = 0;
            document.body.scrollTop = 0;
        };

        scrollToTop();
        const raf = requestAnimationFrame(() => {
            scrollToTop();
            requestAnimationFrame(scrollToTop);
        });
        const t = window.setTimeout(scrollToTop, 50);

        return () => {
            cancelAnimationFrame(raf);
            window.clearTimeout(t);
        };
    }, [checkoutStep]);

    const grandTotal = Number(packageDetail?.total_amount || 0) + Number(servicesTotal || 0);
    useEffect(() => {
        const totals = packageDetail?.selected_rooms ? packageDetail?.selected_rooms.reduce(
            (acc, item) => {
                acc.adults += Number(item.adults);
                acc.children += Number(item.children);
                acc.infants += Number(item.infants);
                return acc;
            },
            { adults: 0, children: 0, infants: 0 }
        ) : [{ adults: 0, children: 0, infants: 0 }];
        const updatedTotals = {
            ...totals,
            adults: Math.max(totals.adults - 1, 0)
        };

        setTotalPersons(updatedTotals);
    }, [packageDetail]);
    const countryOptions = buildCountryOptions();
    // ---- Handle field change ----
    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        let finalValue = type === "checkbox" ? checked : value;

        if (name === "phone" && typeof finalValue === "string") {
            const resolved = resolvePhoneAutofill(finalValue, countryOptions, {
                country: formData.country,
                phoneCode: formData.phoneCode,
            });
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

        if (errors[name]) {
            setErrors((prev) => {
                const updated = { ...prev };
                delete updated[name];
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

        if (errors.country) {
            setErrors((prev) => {
                const updated = { ...prev };
                delete updated.country;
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

    // ---- Handle address autocomplete selection ----
    const handlePlaceSelected = (place) => {
        if (!place || !place.formatted_address) return;

        // Get formatted address
        const address = place.formatted_address;

        // Extract country from address components
        const countryComponent = place.address_components?.find(
            (component) => component.types.includes("country")
        );

        if (countryComponent) {
            // Find matching country in our country list
            const countryName = countryComponent.long_name;
            const matchedCountry = countryOptions.find(
                (c) => c.value === countryName || c.label === countryName
            );

            if (matchedCountry) {
                setFormData({
                    ...formData,
                    address: address,
                    country: matchedCountry.value,
                    phoneCode: matchedCountry.code || "",
                });

                // Clear errors
                setErrors((prev) => {
                    const updated = { ...prev };
                    delete updated.address;
                    delete updated.country;
                    return updated;
                });
            } else {
                // Country not found in our list, just set address
                setFormData({
                    ...formData,
                    address: address,
                });

                if (errors.address) {
                    setErrors((prev) => {
                        const updated = { ...prev };
                        delete updated.address;
                        return updated;
                    });
                }
            }
        } else {
            // No country component, just set address
            setFormData({
                ...formData,
                address: address,
            });

            if (errors.address) {
                setErrors((prev) => {
                    const updated = { ...prev };
                    delete updated.address;
                    return updated;
                });
            }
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
        if (!formData.phone) newErrors.phone = "Phone number is required.";
        if (formData.phone) {
            if (formData.phone.length > 15 || formData.phone.length < 6) {
                newErrors.phone = "Phone number must be between 6 and 15 digits.";
            }
        }
        if (!formData.address) newErrors.address = "Address is required.";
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
                if (!guest.firstName.trim()) {
                    guestErrors.firstName = "First name is required";
                }
                if (!guest.lastName.trim()) {
                    guestErrors.lastName = "Last name is required";
                }
                const guestDobError = validateDob(
                    guest.dob,
                    guest.type === "CH" ? "child" : guest.type === "IN" ? "infant" : "adult"
                );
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

    const goToReview = () => {
        if (!validateForm()) return;
        setCheckoutStep('review');
    };

    const handleGuestAdd = () => {
        const totalAllowed = totalPersons?.adults + totalPersons?.children + totalPersons?.infants;
        const currentAdults = otherGuestDetail.filter(g => g.type === 'AD').length;
        const currentChildren = otherGuestDetail.filter(g => g.type === 'CH').length;
        const currentInfant = otherGuestDetail.filter(g => g.type === 'IN').length;
        if (otherGuestDetail.length >= totalAllowed) {
            return;
        }
        setOtherGuestError([])
        if (currentAdults < totalPersons?.adults) {
            setOtherGuestDetail([...otherGuestDetail, { firstName: '', lastName: '', gender: 'male', type: 'AD', dob: null }]);
        } else if (currentChildren < totalPersons?.children) {
            setOtherGuestDetail([...otherGuestDetail, { firstName: '', lastName: '', gender: 'male', type: 'CH', dob: null }]);
        } else if (currentInfant < totalPersons?.infants) {
            setOtherGuestDetail([...otherGuestDetail, { firstName: '', lastName: '', gender: 'male', type: 'IN', dob: null }]);
        }

    };
    const handleGuestRemove = (index) => {
        const updatedGuests = otherGuestDetail.filter((_, i) => i !== index);
        setOtherGuestDetail(updatedGuests);
    };
    const handleGuestChange = (e, index) => {
        let field = e.target.name;
        const value = e.target.value;

        // Normalize gender field
        if (field.startsWith("gender_")) {
            field = "gender";
        }

        const updatedGuests = [...otherGuestDetail];
        updatedGuests[index][field] = value;
        setOtherGuestDetail(updatedGuests);

        // Clear error if exists
        const updatedErrors = [...otherGuestError];
        if (updatedErrors[index]?.[field]) {
            updatedErrors[index][field] = "";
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
    // ---- Submit handler ----

    const handleCheckout = async () => {
        if (!validateForm()) return;
        setConfirmStatus("pending");
        setLoading(true);
        await new Promise(resolve => setTimeout(resolve, 1500));
        setConfirmStatus("validate");
        var NewOtherPassenger = {};
        if (otherGuestDetail.length > 0) {
            NewOtherPassenger = convertPassengers(otherGuestDetail);
        }

        // Calculate currency conversion
        const packageCurrency = packageDetail?.currency_code || 'GBP';
        const grandTotal = Number(packageDetail?.total_amount) + servicesTotal;

        let customerCurrency = currency;
        let customerExchangeRate = 1;
        let customerTotalAfterDiscount = grandTotal;

        // If currencies are different, convert the price
        if (currency !== packageCurrency && rates[packageCurrency] && rates[currency]) {
            const conversion = ConvertPrice(grandTotal, packageCurrency, currency, rates);
            customerCurrency = conversion.newcurrency;
            customerTotalAfterDiscount = parseFloat(conversion.newprice);

            // Calculate exchange rate
            customerExchangeRate = (rates[currency] / rates[packageCurrency]);
        } else {
            // Same currency, use original values
            customerCurrency = packageCurrency;
            customerExchangeRate = 1;
            customerTotalAfterDiscount = grandTotal;
        }

        const updatedRooms = expandedRooms.map(({ adultsWB, childrenWB, infantsWB, ...rest }) => ({
            ...rest,
            adults_without_bed: adultsWB,
            children_without_bed: childrenWB,
            infants_without_bed: infantsWB
        }));
        const request = {
            package_id: packageDetail?.id,
            lead_title: formData?.title,
            lead_first_name: formData?.firstName,
            lead_last_name: formData?.lastName,
            lead_email: formData?.email,
            lead_dob: formatDobForApi(formData?.dob),
            lead_address: formData?.address,
            lead_country: formData?.country,
            lead_phone_code: formData?.phoneCode,
            lead_phone: formData?.phone,
            lead_gender: formData?.gender,
            other_passengers: NewOtherPassenger,
            special_request: formData.requests,
            customer_currency: customerCurrency,
            customer_exchange_rate: customerExchangeRate,
            customer_total_after_discount: customerTotalAfterDiscount,
            room_selections: expandedRooms?.length ? updatedRooms : (packageDetail?.selected_rooms || []),
            additional_services: selectedServices || [],
            grand_total_after_discount: customerTotalAfterDiscount
        };
        try {
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/packages/booking`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    // 'ngrok-skip-browser-warning': 'true',
                },
                body: JSON.stringify(request),
            });
            const response = await res.json();
            if (response?.Success) {
                await new Promise(resolve => setTimeout(resolve, 800));
                setConfirmStatus("reserve");
                await handlePayment(response?.Content);
            } else {
                setLoaderError(response?.error?.message || "Booking failed. Please try again.");
                setConfirmStatus("error");
                setTimeout(() => {
                    setLoading(false);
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
            setTimeout(() => setLoading(false), 1000);
        }
    };
    const handlePayment = async (data) => {
        const domain = window.location.origin;
        const checkoutUrl = window.location;
        const request = {
            'booking_reference': data?.booking?.booking_reference,
            'success_url': `${domain}/${packageDetail?.category?.slug}/voucher/${data?.booking?.booking_reference}`,
            'cancel_url': `${checkoutUrl}`
        }
        try {
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/packages/payment/checkout`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    // 'ngrok-skip-browser-warning': 'true', 
                },
                body: JSON.stringify(request),
            });
            const response = await res.json();
            if (response?.Success) {
                setConfirmStatus("payment");
                const checkoutUrl = response?.Content?.checkout_url;
                // Keep loader open until Stripe page takes over
                setTimeout(() => {
                    if (checkoutUrl) {
                        window.location.assign(checkoutUrl);
                    } else {
                        setLoaderError("Payment link missing. Please try again.");
                        setConfirmStatus("error");
                        setTimeout(() => setLoading(false), 1000);
                    }
                }, 600);
            } else {
                setLoaderError(response?.error?.message || "Booking failed. Please try again.");
                setConfirmStatus("error");
                setTimeout(() => {
                    setLoading(false);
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
            setTimeout(() => setLoading(false), 1000);
        }
    };
    const handleLoaderComplete = () => {
    };
    const convertPassengers = (list) => {
        const result = {
            additional_adults: [],
            children_details: [],
            infants_details: [],
        };

        let adultIndex = 2;  // adult count starts from 2
        let childIndex = 1;  // child starts from 1
        let infantIndex = 1; // infant starts from 1

        list.forEach((item) => {
            const formatted = {
                index: null,
                gender: item.gender,
                last_name: item.lastName,
                first_name: item.firstName,
                dob: formatDobForApi(item.dob),
            };

            if (item.type === "AD") {
                formatted.index = adultIndex++;
                result.additional_adults.push(formatted);
            }

            if (item.type === "CH") {
                formatted.index = childIndex++;
                result.children_details.push(formatted);
            }

            if (item.type === "IN") {
                formatted.index = infantIndex++;
                result.infants_details.push(formatted);
            }
        });

        return result;
    };

    const mobileBar = (label, onClick, disabled = false) => (
        <div className={styles.mobileBar}>
            <div className={styles.mobileBarInner}>
                <div>
                    <p className={styles.mobileMeta}>Package total</p>
                    <p className={styles.mobileTotal}>
                        <PriceDisplay price={grandTotal} currency={packageDetail?.currency_code} />
                    </p>
                    <p className={styles.mobileTax}>VAT and tax included</p>
                </div>
                <button
                    type="button"
                    className={styles.primaryBtn}
                    onClick={onClick}
                    disabled={disabled || loading}
                >
                    {label}
                </button>
            </div>
        </div>
    );

    return (
        <div className={styles.form}>
            <LeadDetail setFormData={setFormData} />
            {loading && (
                <PackageBookingLoader
                    errorMessage={loaderError}
                    showLoader={loading}
                    onComplete={handleLoaderComplete}
                    confirmStatus={confirmStatus}
                    componentName="Package"
                />
            )}

            {checkoutStep === 'details' ? (
                <>
                    <section className={styles.card}>
                        <div className={styles.cardHead}>
                            <span className={styles.badge}>1</span>
                            <div>
                                <h5 className={styles.cardTitle}>Booking contact</h5>
                                <p className={styles.cardDesc}>
                                    We&apos;ll use these details for your booking confirmation. They don’t need to be travelling. 
                                </p>
                            </div>
                        </div>

                        <div className={styles.grid}>
                            <div>
                                <label className={styles.label}>Title*</label>
                                <select
                                    name="title"
                                    value={formData.title}
                                    onChange={handleChange}
                                    className={`${styles.select} ${errors.title ? styles.invalid : ''}`}
                                >
                                    <option value="">Select</option>
                                    <option value="MR">Mr</option>
                                    <option value="MRS">Mrs</option>
                                </select>
                                {errors.title && <div className={styles.error}>{errors.title}</div>}
                            </div>

                            <div>
                                <label className={styles.label}>Gender*</label>
                                <div className={styles.genderRow}>
                                    <label>
                                        <input
                                            type="radio"
                                            name="gender"
                                            value="male"
                                            checked={formData.gender === 'male'}
                                            onChange={handleChange}
                                        />{' '}
                                        Male
                                    </label>
                                    <label>
                                        <input
                                            type="radio"
                                            name="gender"
                                            value="female"
                                            checked={formData.gender === 'female'}
                                            onChange={handleChange}
                                        />{' '}
                                        Female
                                    </label>
                                </div>
                            </div>

                            <div>
                                <label className={styles.label}>First name*</label>
                                <input
                                    type="text"
                                    name="firstName"
                                    value={formData.firstName}
                                    onChange={handleChange}
                                    className={`${styles.input} ${errors.firstName ? styles.invalid : ''}`}
                                    placeholder="First name"
                                    autoComplete="off"
                                />
                                {errors.firstName && <div className={styles.error}>{errors.firstName}</div>}
                            </div>

                            <div>
                                <label className={styles.label}>Last name*</label>
                                <input
                                    type="text"
                                    name="lastName"
                                    value={formData.lastName}
                                    onChange={handleChange}
                                    className={`${styles.input} ${errors.lastName ? styles.invalid : ''}`}
                                    placeholder="Last name"
                                    autoComplete="off"
                                />
                                {errors.lastName && <div className={styles.error}>{errors.lastName}</div>}
                            </div>

                            <div className={styles.full}>
                                <label className={styles.label}>Email address*</label>
                                <input
                                    type="email"
                                    name="email"
                                    value={formData.email}
                                    onChange={handleChange}
                                    className={`${styles.input} ${errors.email ? styles.invalid : ''}`}
                                    placeholder="you@example.com"
                                    autoComplete="off"
                                />
                                {errors.email && <div className={styles.error}>{errors.email}</div>}
                            </div>

                            <div>
                                <label className={styles.label}>Date of Birth*</label>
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
                                    classNames={{ root: styles.dateInput }}
                                />
                            </div>

                            <div className={`${styles.full} ${styles.countryPhoneRow}`}>
                                <div>
                                    <label className={styles.label}>Country*</label>
                                    <Select
                                        placeholder="Select country"
                                        searchable
                                        data={countryOptions}
                                        value={formData.country || null}
                                        limit={50}
                                        onChange={handleCountryChange}
                                        onBlur={handleCountryAutofillBlur}
                                        inputProps={{
                                            autoComplete: 'country-name',
                                            name: 'country',
                                        }}
                                        className={errors.country ? styles.invalid : ''}
                                    />
                                    {errors.country && <div className={styles.error}>{errors.country}</div>}
                                </div>
                                <div>
                                    <label className={styles.label}>Mobile number*</label>
                                    <div className={styles.phoneRow}>
                                        <span className={styles.phoneCode}>{formData.phoneCode || '+__'}</span>
                                        <input
                                            type="tel"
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
                                            className={`${styles.input} ${styles.phoneInput} ${errors.phone ? styles.invalid : ''}`}
                                            placeholder="e.g. 7700900000"
                                            autoComplete="tel"
                                            inputMode="tel"
                                        />
                                    </div>
                                    {errors.phone && <div className={styles.error}>{errors.phone}</div>}
                                </div>
                            </div>

                            <div className={styles.full}>
                                <label className={styles.label}>Contact address*</label>
                                <Autocomplete
                                    apiKey={mapsApiKey}
                                    placeholder="House No. / Street / Area"
                                    className={`${styles.input} ${errors.address ? styles.invalid : ''}`}
                                    name="address"
                                    value={formData.address}
                                    onChange={handleChange}
                                    onPlaceSelected={handlePlaceSelected}
                                    options={{
                                        types: ['geocode', 'establishment'],
                                    }}
                                />
                                {errors.address && <div className={styles.error}>{errors.address}</div>}
                            </div>
                        </div>

                        <p className={styles.note}>
                            This information will be used for booking confirmations. Ensure the name matches travel documents.
                        </p>
                    </section>

                    <section className={styles.card}>
                        <div className={styles.cardHead}>
                            <span className={styles.badge}>2</span>
                            <div>
                                <h5 className={styles.cardTitle}>Who&apos;s travelling?</h5>
                                <p className={styles.cardDesc}>
                                    Enter names exactly as shown on passports. Guests below match your selected rooms.
                                </p>
                            </div>
                        </div>

                        <button type="button" onClick={handleGuestAdd} className={styles.addGuest}>
                            <IoPersonAddOutline size={16} /> Add New Guest
                        </button>

                        {otherGuestDetail.map((item, index) => (
                            <div key={index} className={styles.guestCard}>
                                <div className={styles.guestHead}>
                                    <h6>
                                        Traveler {index + 2}
                                        {(item.type === 'CH' || item.type === 'IN') && (
                                            <span className={styles.typeBadge}>
                                                {item.type === 'CH' ? 'Child' : 'Infant'}
                                            </span>
                                        )}
                                    </h6>
                                    <button
                                        type="button"
                                        className={styles.removeBtn}
                                        onClick={() => handleGuestRemove(index)}
                                        aria-label="Remove guest"
                                    >
                                        <TiDeleteOutline size={20} />
                                    </button>
                                </div>
                                <div className={styles.grid2}>
                                    <div>
                                        <label className={styles.label}>First name</label>
                                        <input
                                            type="text"
                                            name="firstName"
                                            onChange={(e) => handleGuestChange(e, index)}
                                            value={item.firstName}
                                            placeholder="First name"
                                            className={`${styles.input} ${otherGuestError[index]?.firstName ? styles.invalid : ''}`}
                                        />
                                        {otherGuestError[index]?.firstName && (
                                            <div className={styles.error}>{otherGuestError[index]?.firstName}</div>
                                        )}
                                    </div>
                                    <div>
                                        <label className={styles.label}>Last name</label>
                                        <input
                                            type="text"
                                            name="lastName"
                                            onChange={(e) => handleGuestChange(e, index)}
                                            value={item.lastName}
                                            placeholder="Last name"
                                            className={`${styles.input} ${otherGuestError[index]?.lastName ? styles.invalid : ''}`}
                                        />
                                        {otherGuestError[index]?.lastName && (
                                            <div className={styles.error}>{otherGuestError[index]?.lastName}</div>
                                        )}
                                    </div>
                                    <div>
                                        <label className={styles.label}>Date of Birth</label>
                                        <DatePickerInput
                                            minDate={getDobBounds(item.type === "CH" ? "child" : item.type === "IN" ? "infant" : "adult").minDate}
                                            maxDate={getDobBounds(item.type === "CH" ? "child" : item.type === "IN" ? "infant" : "adult").maxDate}
                                            defaultDate={item.dob || getDobBounds(item.type === "CH" ? "child" : item.type === "IN" ? "infant" : "adult").defaultDate}
                                            placeholder="DD-MM-YYYY"
                                            valueFormat={DOB_FORMAT}
                                            clearable
                                            error={otherGuestError[index]?.dob}
                                            value={item.dob || null}
                                            onChange={(date) => handleGuestDobChange(date, index)}
                                            classNames={{ root: styles.dateInput }}
                                        />
                                    </div>
                                    <div className={styles.full}>
                                        <label className={styles.label}>Gender</label>
                                        <div className={styles.genderRow}>
                                            <label>
                                                <input
                                                    className="form-check-input"
                                                    checked={item.gender === 'male'}
                                                    type="radio"
                                                    onChange={(e) => handleGuestChange(e, index)}
                                                    name={`gender_${index}`}
                                                    value="male"
                                                />{' '}
                                                Male
                                            </label>
                                            <label>
                                                <input
                                                    className="form-check-input"
                                                    checked={item.gender === 'female'}
                                                    type="radio"
                                                    onChange={(e) => handleGuestChange(e, index)}
                                                    name={`gender_${index}`}
                                                    value="female"
                                                />{' '}
                                                Female
                                            </label>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </section>

                    <section className={styles.card}>
                        <div className={styles.cardHead}>
                            <span className={styles.badge}>3</span>
                            <div>
                                <h5 className={styles.cardTitle}>Special requests</h5>
                                <p className={styles.cardDesc}>
                                    Optional. Requests are subject to availability and cannot be guaranteed.
                                </p>
                            </div>
                        </div>
                        <label className={styles.label}>Anything you&apos;d like us to know?</label>
                        <textarea
                            className={styles.textarea}
                            rows={4}
                            name="requests"
                            value={formData.requests}
                            onChange={handleChange}
                            placeholder="For example, rooms close together"
                        />
                    </section>

                    <section className={styles.card}>
                        <div className={styles.cardHead}>
                            <span className={styles.badge}>4</span>
                            <div>
                                <h5 className={styles.cardTitle}>Before you continue</h5>
                                <p className={styles.cardDesc}>Please review the terms before payment. </p>
                            </div>
                        </div>

                        {packageDetail?.cancellation_policy && (
                            <div className={styles.cancelBox}>
                                <strong>Check cancellation conditions</strong>
                                {packageDetail?.cancellation_policy?.cancel_policy === 'non-refundable'
                                    ? 'This booking is non-refundable under the package policy.'
                                    : 'Cancellation conditions apply as shown in your booking summary.'}
                            </div>
                        )}

                        <label className={styles.terms}>
                            <input
                                type="checkbox"
                                name="terms"
                                id="terms"
                                checked={formData.terms}
                                onChange={handleChange}
                            />
                            <span>
                                I have reviewed the <Link target="_blank" href="/terms-and-conditions">booking terms </Link> and{' '} cancellation conditions.
                            </span>
                        </label>
                        {errors.terms && <div className={styles.error}>{errors.terms}</div>}
                    </section>

                    {(Object.keys(errors).length > 0 || otherGuestError.some((err) => err && Object.keys(err).length > 0)) && (
                        <p className={styles.error} role="alert">
                            Please fill all the details
                        </p>
                    )}
                    <div className={`${styles.actions} ${styles.desktopActions}`}>
                        <button type="button" className={styles.primaryBtn} onClick={goToReview}>
                            Review booking →
                        </button>
                    </div>
                    {mobileBar('Review booking →', goToReview)}
                </>
            ) : (
                (() => {
                    const packageImage =
                        packageDetail?.gallery_images?.[0] ||
                        packageDetail?.featured_image ||
                        packageDetail?.hotels?.[0]?.hotel?.featured_image ||
                        '/favicon.png';
                    const nights =
                        packageDetail?.start_date && packageDetail?.end_date
                            ? moment(packageDetail.end_date).diff(
                                  moment(packageDetail.start_date),
                                  'days'
                              )
                            : null;
                    const dateRange =
                        packageDetail?.start_date && packageDetail?.end_date
                            ? `${moment(packageDetail.start_date).format('D MMM')} – ${moment(
                                  packageDetail.end_date
                              ).format('D MMM YYYY')}`
                            : '';
                    const departure =
                        packageDetail?.departure_airport ||
                        packageDetail?.departure ||
                        packageDetail?.flights?.[0]?.stops?.[0]?.departure_from ||
                        '';
                    const metaBits = [
                        departure,
                        dateRange,
                        nights != null && nights >= 0
                            ? `${nights} night${nights !== 1 ? 's' : ''}`
                            : null,
                    ].filter(Boolean);

                    return (
                        <div className={styles.payStep}>
                            <button
                                type="button"
                                className={styles.backLink}
                                onClick={() => setCheckoutStep('details')}
                            >
                                ← Back to details
                            </button>

                            <h2 className={styles.payTitle}>Complete your payment</h2>

                            <section className={styles.paySummaryCard}>
                                <div className={styles.paySummaryTop}>
                                    <img
                                        src={packageImage}
                                        alt=""
                                        className={styles.payThumb}
                                    />
                                    <div>
                                        <h3 className={styles.payPackageName}>
                                            {packageDetail?.title || 'Package booking'}
                                        </h3>
                                        {metaBits.length > 0 && (
                                            <p className={styles.payPackageMeta}>
                                                {metaBits.join(' · ')}
                                            </p>
                                        )}
                                    </div>
                                </div>
                                <div className={styles.paySummaryRows}>
                                    <div>
                                        <span>Lead Passenger</span>
                                        <strong>
                                            {formData.firstName} {formData.lastName}
                                        </strong>
                                    </div>
                                    <div>
                                        <span>Booking reference</span>
                                        <strong>Assigned after payment</strong>
                                    </div>
                                    {otherGuestDetail.length > 0 && (
                                        <div>
                                            <span>Additional travellers</span>
                                            <strong>{otherGuestDetail.length}</strong>
                                        </div>
                                    )}
                                </div>
                            </section>

                            <section className={styles.payTotalCard}>
                                <p className={styles.payTotalLabel}>Total to pay</p>
                                <p className={styles.payTotalAmount}>
                                    <PriceDisplay
                                        price={grandTotal}
                                        currency={packageDetail?.currency_code}
                                    />
                                </p>
                                <p className={styles.payTotalHint}>Full package payment</p>
                            </section>

                            <section className={styles.payMethods}>
                                <h4 className={styles.payMethodsTitle}>Payment method</h4>

                                <div className={`${styles.payMethod} ${styles.payMethodActive}`}>
                                    <span className={`${styles.payRadio} ${styles.payRadioOn}`} />
                                    <span className={styles.payMethodBody}>
                                        <strong>Debit or credit card</strong>
                                        <span className={styles.cardBrands}>
                                            <FaCcVisa />
                                            <FaCcMastercard />
                                            <FaCcAmex />
                                            <FaCcDiscover />
                                        </span>
                                    </span>
                                </div>

                                <div className={styles.receiptEmail}>
                                    <IoMailOutline className={styles.receiptIcon} />
                                    <div className={styles.receiptText}>
                                        <span>Receipt email</span>
                                        <strong>{formData.email || '—'}</strong>
                                    </div>
                                    <button
                                        type="button"
                                        className={styles.receiptEdit}
                                        onClick={() => setCheckoutStep('details')}
                                    >
                                        Edit
                                    </button>
                                </div>
                            </section>

                            {(Object.keys(errors).length > 0 || otherGuestError.some((err) => err && Object.keys(err).length > 0)) && (
                                <p className={styles.error} role="alert">
                                    Please fill all the details
                                </p>
                            )}
                            <button
                                type="button"
                                className={styles.payCta}
                                onClick={handleCheckout}
                                disabled={loading}
                            >
                                <IoLockClosed />
                                {loading ? (
                                    'Processing...'
                                ) : (
                                    <>
                                        Pay{' '}
                                        <PriceDisplay
                                            price={grandTotal}
                                            currency={packageDetail?.currency_code}
                                        />
                                    </>
                                )}
                            </button>

                            <p className={styles.paySecureNote}>
                                <IoShieldCheckmarkOutline /> Payment processed securely by{' '}
                                <strong>Stripe</strong>
                            </p>
                            <p className={styles.payLegal}>
                                <Link href="/terms-and-conditions" target="_blank">
                                    Terms
                                </Link>
                                {' · '}
                                <Link href="/privacy-policy" target="_blank">
                                    Privacy
                                </Link>
                            </p>
                        </div>
                    );
                })()
            )}
        </div>
    )
}
