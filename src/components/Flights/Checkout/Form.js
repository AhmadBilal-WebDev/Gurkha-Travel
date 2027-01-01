'use client'
import React, { useState, useEffect } from 'react'
import { Select } from '@mantine/core';
import { buildCountryOptions, resolvePhoneAutofill, matchCountryOption, applyCountrySelection } from '@/util/phoneAutofill';
import { DUPLICATE_NAME_MESSAGE, findDuplicateNameIndices } from '@/util/guestNameValidation';
import Link from 'next/link';
import { ConvertPrice } from '@/components/Currency/ConvertPrice';
import { useCurrency } from '@/util/currency';
import { notifications } from '@mantine/notifications';
import { DatePickerInput } from '@mantine/dates';
import PackageBookingLoader from '@/components/Loader/PackageBookingLoader';
import { useRouter } from 'next/navigation';
import LeadDetail from '@/components/LeadDetail/LeadDetail';
import { isValidPhoneNumber } from 'libphonenumber-js';
import { MdAirlineSeatReclineExtra, MdInfoOutline, MdOutlineBadge, MdOutlineMail } from 'react-icons/md';
import { FaArrowLeft, FaArrowRight, FaSuitcase } from 'react-icons/fa';
import { BiLock } from 'react-icons/bi';
import { HiOutlineUser, HiOutlineUsers } from 'react-icons/hi';
import PriceDisplay from '@/components/Currency/PriceDisplay';
import { getTravelerCounts, getBaggageLabel, getBookingTripType } from './flightHelpers';
import styles from './Form.module.css';
export default function Form({ flightdata, onPassengersChange, mode = 'full', onContinue, ancillarySelections = null }) {
    const { currency, rates } = useCurrency();
    const router = useRouter();
    const [passengers, setPassengers] = useState([]);
    const [loading, setLoading] = useState(false);
    const [currencyKey, setCurrencyKey] = useState("");
    const [loaderError, setLoaderError] = useState("");
    const [confirmStatus, setConfirmStatus] = useState("pending"); // "pending" | "booking" | "payment" | "success" | "error"
    const [leadPassenger, setLeadPassenger] = useState({
        title: '',
        firstName: '',
        lastName: '',
        email: '',
        dob: null,
        gender: 'male',
        country: '',
        phoneCode: '',
        phone: '',
        documentType: '',
        code: '',
        documentNumber: '',
        documentExpiry: null,
        type: 'adult'
    });
    const [errors, setErrors] = useState({});
    const [termsAccepted, setTermsAccepted] = useState(false);

    const countryOptions = buildCountryOptions();

    const createPassenger = (id, type) => ({
        id,
        type,
        title: '',
        firstName: '',
        lastName: '',
        gender: 'male',
        dob: null,
        email: '',
        country: '',
        code: '',
        phoneCode: '',
        phone: '',
        documentType: '',
        documentNumber: '',
        documentExpiry: null,
    });

    const getNationalityCode = (passenger) => {
        if (passenger?.code) return passenger.code;
        const matched = countryOptions.find((c) => c.value === passenger?.country);
        return matched?.cca2 || '';
    };

    useEffect(() => {
        if (!flightdata?.id) return;

        const counts = getTravelerCounts(flightdata);
        const passengerList = [];
        let passengerId = 1;

        // Skip first adult — that is the lead passenger
        for (let i = 1; i < counts.adult; i++) {
            passengerList.push(createPassenger(passengerId++, 'adult'));
        }
        for (let i = 0; i < counts.child; i++) {
            passengerList.push(createPassenger(passengerId++, 'child'));
        }
        for (let i = 0; i < counts.infant; i++) {
            passengerList.push(createPassenger(passengerId++, 'infant_without_seat'));
        }

        setPassengers(passengerList);
    }, [flightdata?.id]);

    useEffect(() => {
        if (!onPassengersChange) return;
        onPassengersChange([
            { id: 'lead', ...leadPassenger, type: leadPassenger.type || 'adult' },
            ...passengers,
        ]);
    }, [leadPassenger, passengers, onPassengersChange]);

    useEffect(() => {
        const callCurrencyAPI = async () => {
            if (!flightdata?.id) return;
            var APiCurrency = currency;
            if (Object.keys(rates).length === 1) {
                APiCurrency = flightdata?.pricing?.currency;
            }
            try {
                const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/flights/checkout/currency`, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        model_id: flightdata?.id,
                        type: "flight",
                        display_currency: APiCurrency,
                        model_currency: flightdata?.pricing?.currency,
                    }),
                });
                const data = await response.json();
                if (data?.success) {
                    setCurrencyKey(data?.data?.uuid);
                }
            } catch (error) {
                console.error("Error calling currency API:", error);
            }
        };

        callCurrencyAPI();
    }, [currency, flightdata?.id]);

    const getPassengerTypeLabel = (type) => {
        if (type === 'adult') return 'Adult';
        if (type === 'child') return 'Child';
        if (type === 'infant_without_seat') return 'Infant';
        return type;
    };

    const validateEmail = (email) => {
        const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return re.test(email);
    };

    // Age rules at travel date: Adult 12+, Child 2–11, Infant under 2
    const getTravelReferenceDate = () => {
        const raw =
            flightdata?.segments?.[0]?.departure?.datetime ||
            flightdata?.segments?.[0]?.departure?.date ||
            flightdata?.search_criteria?.legs?.[0]?.departure_date ||
            null;
        const date = raw ? new Date(raw) : new Date();
        if (Number.isNaN(date.getTime())) {
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            return today;
        }
        date.setHours(0, 0, 0, 0);
        return date;
    };

    const addYears = (baseDate, years) => {
        const date = new Date(baseDate);
        date.setFullYear(date.getFullYear() + years);
        return date;
    };

    const addDays = (baseDate, days) => {
        const date = new Date(baseDate);
        date.setDate(date.getDate() + days);
        return date;
    };

    const addMonths = (baseDate, months) => {
        const date = new Date(baseDate);
        date.setMonth(date.getMonth() + months);
        return date;
    };

    const normalizePassengerType = (type) => {
        const value = String(type || 'adult').toLowerCase();
        if (value.includes('infant') || value === 'inf') return 'infant';
        if (value.includes('child') || value === 'chd') return 'child';
        return 'adult';
    };

    const getDobBounds = (passengerType) => {
        const reference = getTravelReferenceDate();
        const today = getToday();
        const type = normalizePassengerType(passengerType);
        // Soft lower bound so calendar stays usable
        const oldestAllowed = addYears(reference, -120);

        if (type === 'child') {
            // 2 complete years, but under 12 on travel date
            return {
                minDate: addDays(addYears(reference, -12), 1),
                maxDate: addYears(reference, -2),
                defaultDate: addYears(reference, -6),
                message: 'Child age must be 2–11 years on the travel date',
            };
        }

        if (type === 'infant') {
            // Under 2 years on travel date; cannot be a future birth date
            const infantMax = addDays(addYears(reference, -0), 0);
            const maxDate = infantMax > today ? today : infantMax;
            return {
                minDate: addDays(addYears(reference, -2), 1),
                maxDate,
                defaultDate: addYears(reference, -1),
                message: 'Infant must be under 2 years on the travel date',
            };
        }

        // Adult 12+
        return {
            minDate: oldestAllowed,
            maxDate: addYears(reference, -12),
            // Open calendar around 1998–2000 for a usable adult DOB range
            defaultDate: new Date(1999, 0, 1),
            message: 'Adult must be at least 12 years old on the travel date',
        };
    };

    const isDobInRange = (dob, passengerType) => {
        if (!dob) return false;
        const birthDate = dob instanceof Date ? dob : new Date(dob);
        if (Number.isNaN(birthDate.getTime())) return false;
        const { minDate, maxDate } = getDobBounds(passengerType);
        const value = new Date(birthDate);
        value.setHours(0, 0, 0, 0);
        return value >= minDate && value <= maxDate;
    };

    const fieldLabels = {
        title: 'Title',
        firstName: 'First Name',
        lastName: 'Last Name',
        email: 'Email',
        dob: 'Date of Birth',
        gender: 'Gender',
        country: 'Country',
        phone: 'Phone Number',
        documentType: 'ID Type',
        documentNumber: 'ID Number',
        documentExpiry: 'ID Expiry Date',
    };

    const getFieldLabel = (name) => fieldLabels[name] || name;

    const getToday = () => {
        const date = new Date();
        date.setHours(0, 0, 0, 0);
        return date;
    };

    /** ID expiry must be at least 2 months from today */
    const getMinDocumentExpiryDate = () => addMonths(getToday(), 2);

    const isValidDocumentExpiry = (value) => {
        if (!value) return false;
        const expiryDate = value instanceof Date ? value : new Date(value);
        if (Number.isNaN(expiryDate.getTime())) return false;
        const normalized = new Date(expiryDate);
        normalized.setHours(0, 0, 0, 0);
        return normalized >= getMinDocumentExpiryDate();
    };

    const validateField = (name, value, isLeadPassenger = true, passengerData = null) => {
        if (!value || (typeof value === 'string' && value.trim() === '')) {
            return `${getFieldLabel(name)} is required`;
        }

        if (name === 'email' && isLeadPassenger && !validateEmail(value)) {
            return 'Please enter a valid email address';
        }

        if (name === 'phone') {
            const phoneCode = isLeadPassenger ? leadPassenger.phoneCode : passengerData?.phoneCode;
            const phone = isLeadPassenger ? leadPassenger.phone : passengerData?.phone;

            if (phoneCode && phone) {
                const phoneNumber = isValidPhoneNumber(phoneCode + phone);
                if (!phoneNumber) {
                    return 'Please enter a valid phone number';
                }
            }
        }

        if (name === 'dob') {
            const passengerType = isLeadPassenger
                ? (leadPassenger.type || 'adult')
                : (passengerData?.type || 'adult');
            if (!isDobInRange(value, passengerType)) {
                return getDobBounds(passengerType).message;
            }
        }

        if (name === 'documentExpiry' && !isValidDocumentExpiry(value)) {
            return 'ID expiry must be at least 2 months from today';
        }

        return '';
    };

    const handleLeadPassengerChange = (field, value) => {
        // Only allow alphabets and spaces for name fields
        let finalValue = value;
        if (field === 'firstName' || field === 'lastName') {
            finalValue = value.replace(/[^a-zA-Z\s]/g, '');
        }

        setLeadPassenger(prev => ({ ...prev, [field]: finalValue }));

        // Clear error for this field
        if (errors[`lead_${field}`]) {
            setErrors(prev => {
                const newErrors = { ...prev };
                delete newErrors[`lead_${field}`];
                return newErrors;
            });
        }
    };

    const handleLeadCountryChange = (value) => {
        const applied = applyCountrySelection(value, countryOptions, leadPassenger.phone);
        setLeadPassenger(prev => ({
            ...prev,
            country: applied.country,
            code: applied.code || '',
            phoneCode: applied.phoneCode,
            phone: applied.phone,
        }));

        if (errors['lead_country']) {
            setErrors(prev => {
                const newErrors = { ...prev };
                delete newErrors['lead_country'];
                return newErrors;
            });
        }
    };

    const handleLeadCountryAutofillBlur = (e) => {
        const typed = e?.target?.value;
        if (!typed || leadPassenger.country === typed) return;
        const matched = matchCountryOption(typed, countryOptions);
        if (matched) handleLeadCountryChange(matched.value);
    };

    const handleLeadPhoneChange = (value) => {
        const resolved = resolvePhoneAutofill(value, countryOptions, {
            country: leadPassenger.country,
            phoneCode: leadPassenger.phoneCode,
        });
        setLeadPassenger(prev => ({
            ...prev,
            phone: resolved.phone || '',
            ...(resolved.phoneCode ? { phoneCode: resolved.phoneCode } : {}),
            ...(resolved.country ? { country: resolved.country } : {}),
            ...(resolved.code ? { code: resolved.code } : {}),
        }));

        if (errors['lead_phone']) {
            setErrors(prev => {
                const newErrors = { ...prev };
                delete newErrors['lead_phone'];
                return newErrors;
            });
        }
    };

    const handlePassengerChange = (id, field, value) => {
        if (field === 'phone') {
            setPassengers(prev => prev.map(p => {
                if (p.id !== id) return p;
                const resolved = resolvePhoneAutofill(value, countryOptions, {
                    country: p.country,
                    phoneCode: p.phoneCode,
                });
                return {
                    ...p,
                    phone: resolved.phone || '',
                    ...(resolved.phoneCode ? { phoneCode: resolved.phoneCode } : {}),
                    ...(resolved.country ? { country: resolved.country } : {}),
                    ...(resolved.code ? { code: resolved.code } : {}),
                };
            }));
        } else {
            let finalValue = value;
            if (field === 'firstName' || field === 'lastName') {
                finalValue = value.replace(/[^a-zA-Z\s]/g, '');
            }

            setPassengers(prev => prev.map(p =>
                p.id === id ? { ...p, [field]: finalValue } : p
            ));
        }

        // Clear error for this field
        if (errors[`passenger_${id}_${field}`]) {
            setErrors(prev => {
                const newErrors = { ...prev };
                delete newErrors[`passenger_${id}_${field}`];
                return newErrors;
            });
        }
    };

    const handlePassengerCountryChange = (id, value) => {
        setPassengers(prev => prev.map(p => {
            if (p.id !== id) return p;
            const applied = applyCountrySelection(value, countryOptions, p.phone);
            return {
                ...p,
                country: applied.country,
                code: applied.code || '',
                phoneCode: applied.phoneCode,
                phone: applied.phone,
            };
        }));

        if (errors[`passenger_${id}_country`]) {
            setErrors(prev => {
                const newErrors = { ...prev };
                delete newErrors[`passenger_${id}_country`];
                return newErrors;
            });
        }
    };

    const handlePassengerCountryAutofillBlur = (id, e) => {
        const typed = e?.target?.value;
        const passenger = passengers.find(p => p.id === id);
        if (!typed || passenger?.country === typed) return;
        const matched = matchCountryOption(typed, countryOptions);
        if (matched) handlePassengerCountryChange(id, matched.value);
    };

    const validateForm = (options = {}) => {
        const { requireTerms = true } = options;
        const newErrors = {};

        // Validate lead passenger
        const leadFields = ['title', 'firstName', 'lastName', 'email', 'dob', 'gender', 'country', 'phone', 'documentType', 'documentNumber', 'documentExpiry'];
        leadFields.forEach(field => {
            const error = validateField(field, leadPassenger[field], true);
            if (error) {
                newErrors[`lead_${field}`] = error;
            }
        });

        // Validate other passengers
        passengers.forEach(passenger => {
            const passengerFields = ['title', 'firstName', 'lastName', 'gender', 'dob', 'country', 'email', 'phone', 'documentType', 'documentNumber', 'documentExpiry'];
            passengerFields.forEach(field => {
                const error = validateField(field, passenger[field], false, passenger);
                if (error) {
                    newErrors[`passenger_${passenger.id}_${field}`] = error;
                }
            });
        });

        const allGuests = [leadPassenger, ...passengers];
        const duplicateIndices = findDuplicateNameIndices(allGuests);
        if (duplicateIndices.has(0)) {
            newErrors.lead_firstName = DUPLICATE_NAME_MESSAGE;
            newErrors.lead_lastName = DUPLICATE_NAME_MESSAGE;
        }
        passengers.forEach((passenger, index) => {
            if (duplicateIndices.has(index + 1)) {
                newErrors[`passenger_${passenger.id}_firstName`] = DUPLICATE_NAME_MESSAGE;
                newErrors[`passenger_${passenger.id}_lastName`] = DUPLICATE_NAME_MESSAGE;
            }
        });

        // Validate terms
        if (requireTerms && !termsAccepted) {
            newErrors['terms'] = 'You must accept the terms and conditions';
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleContinue = (e) => {
        e.preventDefault();
        if (!validateForm({ requireTerms: false })) {
            notifications.show({
                title: 'Incomplete details',
                message: 'Please fill all required passenger details before continuing.',
                color: 'red',
            });
            return;
        }
        onContinue?.();
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (validateForm()) {
            setConfirmStatus("pending");
            setLoading(true);
            await new Promise(resolve => setTimeout(resolve, 1500));
            setConfirmStatus("validate");

            // Calculate currency conversion
            const packageCurrency = flightdata?.pricing?.currency;
            const grandTotal = Number(flightdata?.pricing?.total_amount);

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

            const addonAmount = Number(ancillarySelections?.total?.amount || 0)
            if (addonAmount > 0) {
                customerTotalAfterDiscount = Number(
                    (Number(customerTotalAfterDiscount) + addonAmount).toFixed(2)
                )
            }

            const ancillaryPayload =
                ancillarySelections?.ancillary?.journeys?.length > 0
                    ? ancillarySelections.ancillary
                    : null

            // Create passengers array with lead passenger at index 0
            const passengersArray = [];
            // Add lead passenger first (index 0)
            passengersArray.push({
                type: leadPassenger.type || "adult",
                title: leadPassenger.title.toLowerCase(),
                firstName: leadPassenger.firstName,
                lastName: leadPassenger.lastName,
                dateOfBirth: leadPassenger.dob,
                gender: leadPassenger.gender === 'male' ? 'm' : 'f',
                email: leadPassenger.email,
                phone: `${leadPassenger.phoneCode}${leadPassenger.phone}`,
                nationality: getNationalityCode(leadPassenger),
                cardType: leadPassenger.documentType,
                cardNum: leadPassenger.documentNumber,
                cardExpiredDate: leadPassenger.documentExpiry,
            });

            // Add other passengers
            passengers.forEach(passenger => {
                passengersArray.push({
                    type: passenger.type,
                    title: passenger.title.toLowerCase(),
                    firstName: passenger.firstName,
                    lastName: passenger.lastName,
                    dateOfBirth: passenger.dob,
                    gender: passenger.gender === 'male' ? 'm' : 'f',
                    email: passenger.email,
                    phone: `${passenger.phoneCode}${passenger.phone}`,
                    nationality: getNationalityCode(passenger),
                    cardType: passenger.documentType,
                    cardNum: passenger.documentNumber,
                    cardExpiredDate: passenger.documentExpiry,
                });
            });
            const request = {
                booking_type: "hold",
                payment_method: "stripe",
                currency_uuid: currencyKey,
                trip_type: getBookingTripType(flightdata),
                provider: flightdata.provider,
                offer_id: flightdata.id,
                passengers: passengersArray,
                grand_total: Number((grandTotal + (addonAmount > 0 ? addonAmount : 0)).toFixed(2)),
                customer_currency: customerCurrency,
                customer_exchange_rate: customerExchangeRate,
                customer_amount: customerTotalAfterDiscount,
                tag: flightdata?.tag || "",
                segments: flightdata?.segments,
                pricing: flightdata?.pricing,
                // Persist search legs so voucher/invoice can group multi-city stops correctly
                search_criteria: flightdata?.search_criteria || null,
                ...(ancillaryPayload ? { ancillary: ancillaryPayload } : {}),
            };
 
            try {
                const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/flights/booking`, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        // 'ngrok-skip-browser-warning': 'true',
                    },
                    body: JSON.stringify(request),
                });
                const response = await res.json();
                if (response?.success) {
                    await new Promise(resolve => setTimeout(resolve, 800));
                    setConfirmStatus("reserve");
                    await handlePayment(response?.data);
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
        } else {
            // Scroll to first error
            const firstError = document.querySelector('.is-invalid');
            if (firstError) {
                firstError.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        }
    };

    const handlePayment = async (data) => {
        const domain = window.location.origin;
        const checkoutUrl = window.location.href;
        const request = {
            "provider": data?.provider,
            'booking_reference': data?.booking_reference,
            'success_url': `${domain}/flights/voucher/${data?.booking_reference}`,
            'cancel_url': `${checkoutUrl}`
        }
        localStorage.setItem('lead_details_fill', JSON.stringify(leadPassenger));
        try {
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/flights/booking/checkout`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    // 'ngrok-skip-browser-warning': 'true', 
                },
                body: JSON.stringify(request),
            });
            const response = await res.json();
            if (response?.success) {
                setConfirmStatus("payment");
                const checkoutUrl = response?.data?.checkout_url;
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

    const showPassengerFields = mode === 'full' || mode === 'passengers';
    const showOverview = mode === 'overview';
    const showPayFooter = mode === 'full' || mode === 'overview' || mode === 'payment';

    const passengerSummary = [
        {
            id: 'lead',
            label: 'Lead passenger',
            name: [leadPassenger.firstName, leadPassenger.lastName].filter(Boolean).join(' ') || '—',
            type: leadPassenger.type || 'adult',
        },
        ...passengers.map((p, idx) => ({
            id: p.id,
            label: `Passenger ${idx + 2}`,
            name: [p.firstName, p.lastName].filter(Boolean).join(' ') || '—',
            type: p.type,
        })),
    ];

    const seatsByPassenger = ancillarySelections?.seats || {};
    const seatSegmentsMeta = ancillarySelections?.seatSegments || [];
    const baggageByPassenger = ancillarySelections?.baggage?.byPassenger || {};
    const baggageItems = ancillarySelections?.baggage?.items || [];

    const getPassengerBags = (passengerId) => {
        if (baggageItems.length) {
            return baggageItems.filter((bag) => String(bag.passengerId) === String(passengerId));
        }
        const byLeg = baggageByPassenger?.[passengerId] || {};
        return Object.entries(byLeg).map(([legId, bag]) => ({
            ...bag,
            legId,
            passengerId,
        }));
    };

    const getPassengerSeats = (passengerId) => {
        const bySegment = seatsByPassenger?.[passengerId] || {};
        return Object.entries(bySegment)
            .filter(([, seat]) => seat?.seatName)
            .map(([segmentKey, seat]) => {
                const meta = seatSegmentsMeta.find((s) => s.segment_key === segmentKey);
                return {
                    segmentKey,
                    seatName: seat.seatName,
                    price: seat.seatPrice ?? seat.price,
                    currency: seat.seatCurrency || seat.currency,
                    route: meta ? `${meta.from} → ${meta.to}` : null,
                };
            });
    };

    return (
        <div className={styles.formWrapper}>
            {showPassengerFields && <LeadDetail setFormData={setLeadPassenger} module="flight" />}
            {loading && (
                <PackageBookingLoader
                    errorMessage={loaderError}
                    showLoader={loading}
                    onComplete={handleLoaderComplete}
                    confirmStatus={confirmStatus}
                    componentName="Flight"
                />
            )}

                {showPassengerFields && (
                <>
                <div className={styles.passportNote} role="note">
                    <MdInfoOutline className={styles.passportNoteIcon} aria-hidden="true" />
                    <p className={styles.passportNoteText}>
                        Enter names <strong>exactly as they appear on the passport</strong>. Name changes may not be possible later.
                    </p>
                </div>

                <div className={styles.guestCard}>
                    <div className={styles.guestCardHeader}>
                        <div className={styles.guestCardTitleWrap}>
                            <HiOutlineUser className={styles.guestCardIcon} aria-hidden="true" />
                            <h2 className={styles.guestCardTitle}>Lead passenger</h2>
                        </div>
                        <span className={styles.leadBadge}>Lead traveller</span>
                    </div>

                    <div className={styles.nameGrid}>
                        <div className={styles.fieldGroup}>
                            <label htmlFor="leadTitle" className={styles.guestLabel}>
                                Title <span className={styles.required}>*</span>
                            </label>
                            <select
                                id="leadTitle"
                                value={leadPassenger.title}
                                onChange={(e) => handleLeadPassengerChange('title', e.target.value)}
                                className={`${styles.guestInput} ${styles.guestSelect} ${errors.lead_title ? `is-invalid ${styles.inputError}` : ''}`}
                            >
                                <option value="">Select</option>
                                <option value="MR">Mr</option>
                                <option value="MRS">Mrs</option>
                            </select>
                            {errors.lead_title && <p className={styles.errorText}>{errors.lead_title}</p>}
                        </div>

                        <div className={styles.fieldGroup}>
                            <label htmlFor="leadFirstName" className={styles.guestLabel}>
                                First name <span className={styles.required}>*</span>
                            </label>
                            <input
                                type="text"
                                id="leadFirstName"
                                value={leadPassenger.firstName}
                                onChange={(e) => handleLeadPassengerChange('firstName', e.target.value)}
                                className={`${styles.guestInput} ${errors.lead_firstName ? `is-invalid ${styles.inputError}` : ''}`}
                                placeholder="First name"
                            />
                            {errors.lead_firstName && <p className={styles.errorText}>{errors.lead_firstName}</p>}
                        </div>

                        <div className={styles.fieldGroup}>
                            <label htmlFor="leadLastName" className={styles.guestLabel}>
                                Last name <span className={styles.required}>*</span>
                            </label>
                            <input
                                type="text"
                                id="leadLastName"
                                value={leadPassenger.lastName}
                                onChange={(e) => handleLeadPassengerChange('lastName', e.target.value)}
                                className={`${styles.guestInput} ${errors.lead_lastName ? `is-invalid ${styles.inputError}` : ''}`}
                                placeholder="Last name"
                            />
                            {errors.lead_lastName && <p className={styles.errorText}>{errors.lead_lastName}</p>}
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
                            <label htmlFor="leadEmail" className={styles.guestLabel}>
                                Email address <span className={styles.required}>*</span>
                            </label>
                            <input
                                type="email"
                                id="leadEmail"
                                value={leadPassenger.email}
                                onChange={(e) => handleLeadPassengerChange('email', e.target.value)}
                                className={`${styles.guestInput} ${errors.lead_email ? `is-invalid ${styles.inputError}` : ''}`}
                                placeholder="you@example.com"
                            />
                            {errors.lead_email && <p className={styles.errorText}>{errors.lead_email}</p>}
                        </div>

                        <div className={styles.fieldGroup}>
                            <label htmlFor="leadPhone" className={styles.guestLabel}>
                                Mobile number <span className={styles.required}>*</span>
                            </label>
                            <div className={`${styles.phoneGroup} ${errors.lead_phone ? styles.phoneGroupError : ''}`}>
                                <span className={styles.phonePrefix}>
                                    {leadPassenger.phoneCode || '+__'}
                                </span>
                                <input
                                    type="tel"
                                    id="leadPhone"
                                    name="phone"
                                    value={leadPassenger.phone}
                                    onChange={(e) => handleLeadPhoneChange(e.target.value)}
                                    className={`${styles.guestInput} ${styles.phoneInput} ${errors.lead_phone ? 'is-invalid' : ''}`}
                                    placeholder="1234567890"
                                    autoComplete="tel"
                                    inputMode="tel"
                                />
                            </div>
                            {errors.lead_phone && <p className={styles.errorText}>{errors.lead_phone}</p>}
                        </div>
                    </div>

                    <div className={styles.countryRow}>
                        <div className={styles.fieldGroup}>
                            <label htmlFor="leadDob" className={styles.guestLabel}>
                                Date of birth <span className={styles.required}>*</span>
                            </label>
                            <DatePickerInput
                                minDate={getDobBounds(leadPassenger.type || 'adult').minDate}
                                maxDate={getDobBounds(leadPassenger.type || 'adult').maxDate}
                                defaultDate={
                                    leadPassenger.dob ||
                                    getDobBounds(leadPassenger.type || 'adult').defaultDate
                                }
                                placeholder="DD-MM-YYYY"
                                valueFormat="DD-MM-YYYY"
                                clearable
                                error={errors.lead_dob}
                                value={leadPassenger.dob || null}
                                onChange={(date) => handleLeadPassengerChange('dob', date)}
                                classNames={{ root: styles.guestDate }}
                            />
                        </div>
                        <div className={styles.fieldGroup}>
                            <label htmlFor="leadCountry" className={styles.guestLabel}>
                                Country of residence <span className={styles.required}>*</span>
                            </label>
                            <Select
                                id="leadCountry"
                                placeholder="Select country"
                                searchable
                                value={leadPassenger.country || null}
                                onChange={handleLeadCountryChange}
                                onBlur={handleLeadCountryAutofillBlur}
                                inputProps={{
                                    autoComplete: "country-name",
                                    name: "country",
                                }}
                                data={countryOptions}
                                limit={50}
                                error={errors.lead_country}
                                classNames={{ root: styles.guestCountry }}
                            />
                        </div>
                    </div>

                    <div className={styles.fieldGrid}>
                        <div className={styles.fieldGroup}>
                            <span className={styles.guestLabel}>
                                Gender <span className={styles.required}>*</span>
                            </span>
                            <div className={styles.genderGroup}>
                                <label className={styles.radioLabel} htmlFor="leadMale">
                                    <input
                                        className={styles.radioInput}
                                        type="radio"
                                        name="leadGender"
                                        id="leadMale"
                                        value="male"
                                        checked={leadPassenger.gender === 'male'}
                                        onChange={(e) => handleLeadPassengerChange('gender', e.target.value)}
                                    />
                                    Male
                                </label>
                                <label className={styles.radioLabel} htmlFor="leadFemale">
                                    <input
                                        className={styles.radioInput}
                                        type="radio"
                                        name="leadGender"
                                        id="leadFemale"
                                        value="female"
                                        checked={leadPassenger.gender === 'female'}
                                        onChange={(e) => handleLeadPassengerChange('gender', e.target.value)}
                                    />
                                    Female
                                </label>
                            </div>
                            {errors.lead_gender && <p className={styles.errorText}>{errors.lead_gender}</p>}
                        </div>
                    </div>

                    <p className={styles.contactNote}>
                        We&apos;ll send your confirmation and e-tickets here.
                    </p>
                </div>

                <div className={styles.guestCard}>
                    <div className={styles.guestCardHeader}>
                        <div className={styles.guestCardTitleWrap}>
                            <MdOutlineBadge className={styles.guestCardIcon} aria-hidden="true" />
                            <h2 className={styles.guestCardTitle}>Travel document</h2>
                        </div>
                    </div>

                    <div className={styles.fieldGrid}>
                        <div className={styles.fieldGroup}>
                            <label htmlFor="leadDocumentType" className={styles.guestLabel}>
                                ID type <span className={styles.required}>*</span>
                            </label>
                            <select
                                id="leadDocumentType"
                                value={leadPassenger.documentType}
                                onChange={(e) => handleLeadPassengerChange('documentType', e.target.value)}
                                className={`${styles.guestInput} ${styles.guestSelect} ${errors.lead_documentType ? `is-invalid ${styles.inputError}` : ''}`}
                            >
                                <option value="">Select</option>
                                <option value="P">Passport</option>
                                {/* <option value="N">ID Card</option> */}
                                <option value="O">Other</option>
                            </select>
                            {errors.lead_documentType && <p className={styles.errorText}>{errors.lead_documentType}</p>}
                        </div>

                        <div className={styles.fieldGroup}>
                            <label htmlFor="leadDocumentNumber" className={styles.guestLabel}>
                                ID number <span className={styles.required}>*</span>
                            </label>
                            <input
                                type="text"
                                id="leadDocumentNumber"
                                value={leadPassenger.documentNumber}
                                onChange={(e) => handleLeadPassengerChange('documentNumber', e.target.value)}
                                className={`${styles.guestInput} ${errors.lead_documentNumber ? `is-invalid ${styles.inputError}` : ''}`}
                                placeholder="e.g. AB1360538"
                            />
                            {errors.lead_documentNumber && <p className={styles.errorText}>{errors.lead_documentNumber}</p>}
                        </div>

                        <div className={styles.fieldGroup}>
                            <label htmlFor="leadDocumentExpiry" className={styles.guestLabel}>
                                ID expiry date <span className={styles.required}>*</span>
                            </label>
                            <DatePickerInput
                                minDate={getMinDocumentExpiryDate()}
                                defaultDate={leadPassenger.documentExpiry || getMinDocumentExpiryDate()}
                                placeholder="DD-MM-YYYY"
                                valueFormat="DD-MM-YYYY"
                                clearable
                                error={errors.lead_documentExpiry}
                                value={leadPassenger.documentExpiry || null}
                                onChange={(date) => handleLeadPassengerChange('documentExpiry', date)}
                                classNames={{ root: styles.guestDate }}
                            />
                        </div>
                    </div>
                </div>

                {passengers.length > 0 && (
                    <div className={styles.otherCard}>
                        <div className={styles.otherHeader}>
                            <div className={styles.otherTitleWrap}>
                                <HiOutlineUsers className={styles.guestCardIcon} aria-hidden="true" />
                                <h2 className={styles.guestCardTitle}>Other passengers</h2>
                            </div>
                        </div>
                        <p className={styles.contactNote}>
                            Enter passenger details exactly as shown on their passport or government-issued ID.
                        </p>

                        {passengers.map((passenger, index) => (
                            <div key={passenger.id} className={styles.passengerBlock}>
                                <div className={styles.passengerHeader}>
                                    <h3 className={styles.passengerTitle}>Passenger {index + 2}</h3>
                                    <span className={styles.passengerBadge}>{getPassengerTypeLabel(passenger.type)}</span>
                                </div>

                                <div className={styles.nameGrid}>
                                    <div className={styles.fieldGroup}>
                                        <label className={styles.guestLabel}>
                                            Title <span className={styles.required}>*</span>
                                        </label>
                                        <select
                                            value={passenger.title}
                                            onChange={(e) => handlePassengerChange(passenger.id, 'title', e.target.value)}
                                            className={`${styles.guestInput} ${styles.guestSelect} ${errors[`passenger_${passenger.id}_title`] ? `is-invalid ${styles.inputError}` : ''}`}
                                        >
                                            <option value="">Select</option>
                                            <option value="MR">Mr</option>
                                            <option value="MRS">Mrs</option>
                                        </select>
                                        {errors[`passenger_${passenger.id}_title`] && (
                                            <p className={styles.errorText}>{errors[`passenger_${passenger.id}_title`]}</p>
                                        )}
                                    </div>

                                    <div className={styles.fieldGroup}>
                                        <label className={styles.guestLabel}>
                                            First name <span className={styles.required}>*</span>
                                        </label>
                                        <input
                                            type="text"
                                            value={passenger.firstName}
                                            onChange={(e) => handlePassengerChange(passenger.id, 'firstName', e.target.value)}
                                            placeholder="First name"
                                            className={`${styles.guestInput} ${errors[`passenger_${passenger.id}_firstName`] ? `is-invalid ${styles.inputError}` : ''}`}
                                        />
                                        {errors[`passenger_${passenger.id}_firstName`] && (
                                            <p className={styles.errorText}>{errors[`passenger_${passenger.id}_firstName`]}</p>
                                        )}
                                    </div>

                                    <div className={styles.fieldGroup}>
                                        <label className={styles.guestLabel}>
                                            Last name <span className={styles.required}>*</span>
                                        </label>
                                        <input
                                            type="text"
                                            value={passenger.lastName}
                                            onChange={(e) => handlePassengerChange(passenger.id, 'lastName', e.target.value)}
                                            placeholder="Last name"
                                            className={`${styles.guestInput} ${errors[`passenger_${passenger.id}_lastName`] ? `is-invalid ${styles.inputError}` : ''}`}
                                        />
                                        {errors[`passenger_${passenger.id}_lastName`] && (
                                            <p className={styles.errorText}>{errors[`passenger_${passenger.id}_lastName`]}</p>
                                        )}
                                    </div>
                                </div>

                                <div className={styles.fieldGrid}>
                                    <div className={styles.fieldGroup}>
                                        <label className={styles.guestLabel}>
                                            Date of birth <span className={styles.required}>*</span>
                                        </label>
                                        <DatePickerInput
                                            minDate={getDobBounds(passenger.type).minDate}
                                            maxDate={getDobBounds(passenger.type).maxDate}
                                            defaultDate={
                                                passenger.dob ||
                                                (normalizePassengerType(passenger.type) === 'adult'
                                                    ? new Date(1999, 0, 1)
                                                    : getDobBounds(passenger.type).defaultDate)
                                            }
                                            placeholder="DD-MM-YYYY"
                                            valueFormat="DD-MM-YYYY"
                                            clearable
                                            error={errors[`passenger_${passenger.id}_dob`]}
                                            value={passenger.dob || null}
                                            onChange={(date) => handlePassengerChange(passenger.id, 'dob', date)}
                                            classNames={{ root: styles.guestDate }}
                                        />
                                    </div>

                                    <div className={styles.fieldGroup}>
                                        <label className={styles.guestLabel}>
                                            Email address <span className={styles.required}>*</span>
                                        </label>
                                        <input
                                            type="text"
                                            value={passenger.email}
                                            onChange={(e) => handlePassengerChange(passenger.id, 'email', e.target.value)}
                                            placeholder="you@example.com"
                                            className={`${styles.guestInput} ${errors[`passenger_${passenger.id}_email`] ? `is-invalid ${styles.inputError}` : ''}`}
                                        />
                                        {errors[`passenger_${passenger.id}_email`] && (
                                            <p className={styles.errorText}>{errors[`passenger_${passenger.id}_email`]}</p>
                                        )}
                                    </div>

                                    <div className={styles.fieldGroup}>
                                        <span className={styles.guestLabel}>
                                            Gender <span className={styles.required}>*</span>
                                        </span>
                                        <div className={styles.genderGroup}>
                                            <label className={styles.radioLabel} htmlFor={`male_${passenger.id}`}>
                                                <input
                                                    className={styles.radioInput}
                                                    type="radio"
                                                    name={`gender_${passenger.id}`}
                                                    id={`male_${passenger.id}`}
                                                    value="male"
                                                    checked={passenger.gender === 'male'}
                                                    onChange={(e) => handlePassengerChange(passenger.id, 'gender', e.target.value)}
                                                />
                                                Male
                                            </label>
                                            <label className={styles.radioLabel} htmlFor={`female_${passenger.id}`}>
                                                <input
                                                    className={styles.radioInput}
                                                    type="radio"
                                                    name={`gender_${passenger.id}`}
                                                    id={`female_${passenger.id}`}
                                                    value="female"
                                                    checked={passenger.gender === 'female'}
                                                    onChange={(e) => handlePassengerChange(passenger.id, 'gender', e.target.value)}
                                                />
                                                Female
                                            </label>
                                        </div>
                                        {errors[`passenger_${passenger.id}_gender`] && (
                                            <p className={styles.errorText}>{errors[`passenger_${passenger.id}_gender`]}</p>
                                        )}
                                    </div>

                                    <div className={styles.fieldGroup}>
                                        <label className={styles.guestLabel}>
                                            Country of residence <span className={styles.required}>*</span>
                                        </label>
                                        <Select
                                            placeholder="Select country"
                                            searchable
                                            value={passenger.country || null}
                                            onChange={(value) => handlePassengerCountryChange(passenger.id, value)}
                                            onBlur={(e) => handlePassengerCountryAutofillBlur(passenger.id, e)}
                                            inputProps={{
                                                autoComplete: "country-name",
                                                name: `passenger_${passenger.id}_country`,
                                            }}
                                            data={countryOptions}
                                            limit={50}
                                            error={errors[`passenger_${passenger.id}_country`]}
                                            classNames={{ root: styles.guestCountry }}
                                        />
                                    </div>

                                    <div className={styles.fieldGroup}>
                                        <label className={styles.guestLabel}>
                                            Mobile number <span className={styles.required}>*</span>
                                        </label>
                                        <div className={`${styles.phoneGroup} ${errors[`passenger_${passenger.id}_phone`] ? styles.phoneGroupError : ''}`}>
                                            <span className={styles.phonePrefix}>
                                                {passenger.phoneCode || '+__'}
                                            </span>
                                            <input
                                                type="tel"
                                                name={`passenger_${passenger.id}_phone`}
                                                value={passenger.phone}
                                                onChange={(e) => handlePassengerChange(passenger.id, 'phone', e.target.value)}
                                                className={`${styles.guestInput} ${styles.phoneInput} ${errors[`passenger_${passenger.id}_phone`] ? 'is-invalid' : ''}`}
                                                placeholder="1234567890"
                                                autoComplete="tel"
                                                inputMode="tel"
                                            />
                                        </div>
                                        {errors[`passenger_${passenger.id}_phone`] && (
                                            <p className={styles.errorText}>{errors[`passenger_${passenger.id}_phone`]}</p>
                                        )}
                                    </div>

                                    <div className={styles.fieldGroup}>
                                        <label className={styles.guestLabel}>
                                            ID type <span className={styles.required}>*</span>
                                        </label>
                                        <select
                                            value={passenger.documentType}
                                            onChange={(e) => handlePassengerChange(passenger.id, 'documentType', e.target.value)}
                                            className={`${styles.guestInput} ${styles.guestSelect} ${errors[`passenger_${passenger.id}_documentType`] ? `is-invalid ${styles.inputError}` : ''}`}
                                        >
                                            <option value="">Select</option>
                                            <option value="P">Passport</option>
                                            {/* <option value="N">ID Card</option> */}
                                            <option value="O">Other</option>
                                        </select>
                                        {errors[`passenger_${passenger.id}_documentType`] && (
                                            <p className={styles.errorText}>{errors[`passenger_${passenger.id}_documentType`]}</p>
                                        )}
                                    </div>

                                    <div className={styles.fieldGroup}>
                                        <label className={styles.guestLabel}>
                                            ID number <span className={styles.required}>*</span>
                                        </label>
                                        <input
                                            type="text"
                                            value={passenger.documentNumber}
                                            onChange={(e) => handlePassengerChange(passenger.id, 'documentNumber', e.target.value)}
                                            placeholder="e.g. AB1360538"
                                            className={`${styles.guestInput} ${errors[`passenger_${passenger.id}_documentNumber`] ? `is-invalid ${styles.inputError}` : ''}`}
                                        />
                                        {errors[`passenger_${passenger.id}_documentNumber`] && (
                                            <p className={styles.errorText}>{errors[`passenger_${passenger.id}_documentNumber`]}</p>
                                        )}
                                    </div>

                                    <div className={styles.fieldGroup}>
                                        <label className={styles.guestLabel}>
                                            ID expiry date <span className={styles.required}>*</span>
                                        </label>
                                        <DatePickerInput
                                            minDate={getMinDocumentExpiryDate()}
                                            defaultDate={passenger.documentExpiry || getMinDocumentExpiryDate()}
                                            placeholder="DD-MM-YYYY"
                                            valueFormat="DD-MM-YYYY"
                                            clearable
                                            error={errors[`passenger_${passenger.id}_documentExpiry`]}
                                            value={passenger.documentExpiry || null}
                                            onChange={(date) => handlePassengerChange(passenger.id, 'documentExpiry', date)}
                                            classNames={{ root: styles.guestDate }}
                                        />
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
                </>
                )}

                {showOverview && (
                    <div className={styles.guestCard}>
                        <div className={styles.guestCardHeader}>
                            <div className={styles.guestCardTitleWrap}>
                                <HiOutlineUsers className={styles.guestCardIcon} aria-hidden="true" />
                                <h2 className={styles.guestCardTitle}>Passenger overview</h2>
                            </div>
                        </div>
                        <p className={styles.contactNote}>
                            Check each passenger&apos;s details, extra baggage, and seats before you pay.
                        </p>
                        <div className={styles.overviewList}>
                            {passengerSummary.map((item) => {
                                const isInfant = String(item.type || '').toLowerCase().includes('infant');
                                const passengerSeats = getPassengerSeats(item.id);
                                const passengerBags = getPassengerBags(item.id);
                                const showAirlineAssigned =
                                    !isInfant &&
                                    flightdata?.ancillary_availability?.paid_seat === true &&
                                    passengerSeats.length === 0;
                                const typeLabel = String(item.type || 'adult')
                                    .replace(/_/g, ' ')
                                    .replace(/\b\w/g, (c) => c.toUpperCase());

                                return (
                                    <div key={item.id} className={styles.overviewItem}>
                                        <div className={styles.overviewLeft}>
                                            <p className={styles.overviewName}>{item.name}</p>
                                            <p className={styles.overviewMeta}>
                                                {item.label} · {typeLabel}
                                            </p>

                                            {(passengerBags.length > 0 ||
                                                (!isInfant &&
                                                    (passengerSeats.length > 0 || showAirlineAssigned))) && (
                                                <div className={styles.overviewDetailRows}>
                                                    {passengerBags.map((bag) => (
                                                        <div
                                                            key={`${item.id}-${bag.legId || bag.ancillary_key}`}
                                                            className={styles.overviewDetailRow}
                                                        >
                                                            <span className={styles.overviewDetailLabel}>
                                                                Extra baggage
                                                                {bag.legLabel ? ` · ${bag.legLabel}` : ''}
                                                            </span>
                                                            <span className={styles.overviewDetailValue}>
                                                                <FaSuitcase className={styles.overviewDetailIcon} />
                                                                {getBaggageLabel(bag)}
                                                                <strong>
                                                                    <PriceDisplay
                                                                        currency={bag.currency}
                                                                        price={bag.price}
                                                                    />
                                                                </strong>
                                                            </span>
                                                        </div>
                                                    ))}

                                                    {!isInfant &&
                                                        (passengerSeats.length > 0
                                                            ? passengerSeats.map((seat) => (
                                                                  <div
                                                                      key={`${item.id}-${seat.segmentKey}`}
                                                                      className={styles.overviewDetailRow}
                                                                  >
                                                                      <span className={styles.overviewDetailLabel}>
                                                                          Seat
                                                                          {seat.route ? ` · ${seat.route}` : ''}
                                                                      </span>
                                                                      <span className={styles.overviewDetailValue}>
                                                                          <MdAirlineSeatReclineExtra
                                                                              className={styles.overviewDetailIcon}
                                                                          />
                                                                          {seat.seatName}
                                                                          {seat.price != null &&
                                                                              seat.price !== '' && (
                                                                                  <strong>
                                                                                      <PriceDisplay
                                                                                          currency={seat.currency}
                                                                                          price={seat.price}
                                                                                      />
                                                                                  </strong>
                                                                              )}
                                                                      </span>
                                                                  </div>
                                                              ))
                                                            : showAirlineAssigned && (
                                                                  <div className={styles.overviewDetailRow}>
                                                                      <span className={styles.overviewDetailLabel}>
                                                                          Seat
                                                                      </span>
                                                                      <span className={styles.overviewDetailMuted}>
                                                                          Airline assigned
                                                                      </span>
                                                                  </div>
                                                              ))}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}

                {showPayFooter && (
                <div className={styles.importantSection}>
                    <h3 className={styles.importantTitle}>Important Information</h3>
                    <ul className={styles.importantList}>
                        <li>Please arrive at the airport at least 3 hours before international flights and 2 hours before domestic flights.</li>
                        <li>A valid passport and visa (if required) must be shown at check-in.</li>
                        <li>Check-in closes 60 minutes before international flights and 45 minutes before domestic flights.</li>
                        <li>Baggage allowance is subject to the airline’s terms and conditions.</li>
                        <li>This is an electronic ticket. No paper ticket is required for travel.</li>
                    </ul>
                </div>
                )}

                {mode === 'passengers' && (
                    <div className={styles.footerActions}>
                        <button
                            type="button"
                            className={styles.backBtn}
                            onClick={() => {
                                if (window.history.length > 1) {
                                    router.back()
                                    return
                                }
                                router.push('/flights')
                            }}
                        >
                            <FaArrowLeft aria-hidden="true" />
                            Back
                        </button>
                        <div>
                            {/* {Object.keys(errors).length > 0 && (
                                <p className={styles.errorText} role="alert">
                                    Please fill all the details
                                </p>
                            )} */}
                            <button onClick={handleContinue} type="button" className={styles.submitBtn}>
                                Continue
                                <FaArrowRight aria-hidden="true" />
                            </button>
                        </div>
                    </div>
                )}

                {showPayFooter && (
                <>
                <div className={`${styles.termsCard} ${errors.terms ? styles.termsCardError : ''}`}>
                    <div className={styles.termsRow}>
                        <input
                            className={`${styles.termsCheckbox} ${errors.terms ? styles.termsCheckboxError : ''}`}
                            type="checkbox"
                            id="terms"
                            checked={termsAccepted}
                            onChange={(e) => {
                                setTermsAccepted(e.target.checked);
                                if (e.target.checked && errors.terms) {
                                    setErrors(prev => {
                                        const newErrors = { ...prev };
                                        delete newErrors.terms;
                                        return newErrors;
                                    });
                                }
                            }}
                        />
                        <label className={`${styles.termsLabel} ${errors.terms ? styles.termsLabelError : ''}`} htmlFor="terms">
                            I agree to the{' '}
                            <Link href="/terms-and-conditions" target="_blank" className={`${styles.termsLink} ${errors.terms ? styles.termsLinkError : ''}`}>
                                terms and conditions
                            </Link>
                            . <span className={styles.required}>*</span>
                        </label>
                    </div>
                    {errors.terms && <p className={styles.errorText}>{errors.terms}</p>}
                </div>

                <div className={`${styles.footerActions} ${styles.footerActionsSingle}`}>
                    {/* {Object.keys(errors).length > 0 && (
                        <p className={styles.errorText} role="alert">
                            Please fill all the details
                        </p>
                    )} */}
                    <button onClick={handleSubmit} type="submit" className={styles.submitBtn}>
                        Confirm Booking
                        <FaArrowRight aria-hidden="true" />
                    </button>
                </div>
                </>
                )}
        </div>
    )
}
