'use client'
import React, { useState, useEffect } from 'react'
import { Select } from "@mantine/core";
import { DatePickerInput } from "@mantine/dates";
import { buildCountryOptions, resolvePhoneAutofill, matchCountryOption, applyCountrySelection } from '@/util/phoneAutofill';
import { DOB_FORMAT, formatDobForApi, getDobBounds, validateDob } from '@/util/checkoutDob';
import { useRouter } from 'next/navigation';
import { notifications } from '@mantine/notifications';
import PackageBookingLoader from '@/components/Loader/PackageBookingLoader';
import { useCurrency } from '@/util/currency';
import { ConvertPrice } from '@/components/Currency/ConvertPrice';
import { BiCreditCard, BiLock } from 'react-icons/bi';
import { BsCheckCircleFill } from 'react-icons/bs';
import { FaArrowLeft, FaArrowRight } from 'react-icons/fa';
import { HiOutlineTrash, HiOutlineUser, HiOutlineUsers } from 'react-icons/hi';
import { MdOutlineChat, MdOutlineMail } from 'react-icons/md';
import Link from 'next/link';
import Autocomplete from "react-google-autocomplete";
import LeadDetail from '@/components/LeadDetail/LeadDetail';
import { DUPLICATE_NAME_MESSAGE, findDuplicateNameIndices } from '@/util/guestNameValidation';
import { useGoogleMapsKey } from '@/contexts/GoogleMapsKeyContext';
import styles from './DetailForm.module.css';

function formatAgeRange(ageFrom, ageTo) {
    if (ageFrom == null && ageTo == null) return '';
    const to = ageTo != null && Number(ageTo) >= 999 ? '99+' : ageTo;
    if (ageFrom != null && to != null) return `(${ageFrom}-${to})`;
    if (ageFrom != null) return `(${ageFrom}+)`;
    return '';
}

function buildGuestFromPax(pax, type) {
    return {
        firstName: '',
        lastName: '',
        gender: 'male',
        type,
        dob: null,
        ageFrom: pax?.ageFrom ?? null,
        ageTo: pax?.ageTo ?? null,
        paxType: pax?.paxType || null,
    };
}

/** Use ageTo for API (0–3 → 3, 4–12 → 12). */
function resolveChildAge(ageTo, ageFrom) {
    if (ageTo != null && Number(ageTo) < 999) return Number(ageTo);
    if (ageFrom != null) return Number(ageFrom);
    return 0;
}

/**
 * Total child price from selected_pax bands (paid + free).
 * Free bands contribute 0; paid bands use amount × quantity.
 */
function calculateChildPrice(activityDetail) {
    const selectedPax = activityDetail?.modality?.selected_pax;
    if (Array.isArray(selectedPax) && selectedPax.length > 0) {
        // Prefer selected child/infant band that has a price (e.g. 3–5 over free 0–3)
        const paidChildPax = selectedPax.find(
            (pax) =>
                (pax.paxType === 'CHILD' || pax.paxType === 'INFANT') &&
                Number(pax.amount || 0) > 0
        );
        if (paidChildPax) {
            return Number(paidChildPax.amount).toFixed(2);
        }
        const childPax = selectedPax.find(
            (pax) => pax.paxType === 'CHILD' || pax.paxType === 'INFANT'
        );
        if (childPax) {
            return Number(childPax.amount || 0).toFixed(2);
        }
    }
    return Number(activityDetail?.price_per_child || 0).toFixed(2);
}

/**
 * Build children_details from selected_pax quantities.
 * Names come from optional guest form entries; age always from the band's upper limit.
 */
function buildChildrenDetails(activityDetail, otherGuestDetail = []) {
    const selectedPax = activityDetail?.modality?.selected_pax;
    const enteredChildren = (otherGuestDetail || []).filter(
        (g) => g.type === 'CH' || g.type === 'IN'
    );
    const details = [];

    if (Array.isArray(selectedPax) && selectedPax.length > 0) {
        for (const pax of selectedPax) {
            if (pax.paxType !== 'CHILD' && pax.paxType !== 'INFANT') continue;
            const qty = Number(pax.quantity || 0);
            const age = resolveChildAge(pax.ageTo, pax.ageFrom);
            for (let i = 0; i < qty; i++) {
                const matchIdx = enteredChildren.findIndex(
                    (g) => g.ageFrom === pax.ageFrom && g.ageTo === pax.ageTo
                );
                let first_name = '';
                let last_name = '';
                let dob = null;
                if (matchIdx >= 0) {
                    const guest = enteredChildren.splice(matchIdx, 1)[0];
                    first_name = guest.firstName?.trim() || '';
                    last_name = guest.lastName?.trim() || '';
                    dob = formatDobForApi(guest.dob);
                }
                details.push({ age, first_name, last_name, dob });
            }
        }
        return details;
    }

    const childrenCount = Number(activityDetail?.children || 0);
    for (let i = 0; i < childrenCount; i++) {
        const guest = enteredChildren[i];
        details.push({
            age: resolveChildAge(guest?.ageTo, guest?.ageFrom),
            first_name: guest?.firstName?.trim() || '',
            last_name: guest?.lastName?.trim() || '',
            dob: formatDobForApi(guest?.dob),
        });
    }
    return details;
}

/** Next child/infant age band still needing a guest slot. */
function getNextPaxSlot(activityDetail, otherGuestDetail, guestType) {
    const selectedPax = activityDetail?.modality?.selected_pax;
    if (!Array.isArray(selectedPax) || !selectedPax.length) {
        return { firstName: '', lastName: '', gender: 'male', type: guestType, dob: null, ageFrom: null, ageTo: null };
    }

    const targetPaxTypes =
        guestType === 'CH' ? ['CHILD'] :
        guestType === 'IN' ? ['INFANT'] :
        ['ADULT', 'SENIOR'];

    for (const pax of selectedPax) {
        if (!targetPaxTypes.includes(pax.paxType)) continue;
        const needed = Number(pax.quantity || 0);
        const used = otherGuestDetail.filter(
            (g) =>
                g.type === guestType &&
                g.ageFrom === pax.ageFrom &&
                g.ageTo === pax.ageTo
        ).length;
        // Lead adult already accounts for one adult outside otherGuestDetail
        const leadOffset =
            guestType === 'AD' && (pax.paxType === 'ADULT' || pax.paxType === 'SENIOR')
                ? (selectedPax.findIndex(
                      (p) => p.paxType === 'ADULT' || p.paxType === 'SENIOR'
                  ) === selectedPax.indexOf(pax)
                    ? 1
                    : 0)
                : 0;
        if (used + leadOffset < needed) {
            return buildGuestFromPax(pax, guestType);
        }
    }

    return { firstName: '', lastName: '', gender: 'male', type: guestType, ageFrom: null, ageTo: null };
}

/** Normalize question codes for mapping (HOTEL_ADDRESS / hotel-address → HOTELADDRESS). */
function normalizeQuestionCode(code) {
    return String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function formatLeadPhone(formData) {
    const code = String(formData?.phoneCode || '').trim();
    const phone = String(formData?.phone || '').trim().replace(/^\+/, '');
    if (!code && !phone) return '';
    if (!code) return phone;
    if (!phone) return code;
    return `${code}${phone}`;
}

/**
 * Resolve an answer from lead form when possible.
 * Returns { fromLead: true, value } or { fromLead: false } if user must type it.
 */
function resolveQuestionFromLead(code, formData) {
    const key = normalizeQuestionCode(code);
    switch (key) {
        case 'PHONENUMBER':
        case 'PHONE':
        case 'TELEPHONE':
        case 'TEL':
        case 'NCCTEL':
        case 'TLFCONTACTO':
        case 'CONTACTPHONE':
        case 'CONTACTNUMBER':
            return { fromLead: true, value: formatLeadPhone(formData) };
        case 'EMAIL':
        case 'EMAILADDRESS':
        case 'EMAILCONTACTO':
        case 'MAIL':
            return { fromLead: true, value: formData?.email?.trim() || '' };
        case 'ADDRESS':
        case 'HOLDERADDRESS':
            return { fromLead: true, value: formData?.address?.trim() || '' };
        case 'FIRSTNAME':
            return { fromLead: true, value: formData?.firstName?.trim() || '' };
        case 'NAME':
        case 'HOLDERNAME':
            return {
                fromLead: true,
                value: [formData?.firstName, formData?.lastName].filter(Boolean).join(' ').trim(),
            };
        case 'LASTNAME':
        case 'SURNAME':
            return { fromLead: true, value: formData?.lastName?.trim() || '' };
        case 'COUNTRY':
            return { fromLead: true, value: formData?.country?.trim() || '' };
        case 'TITLE':
            return { fromLead: true, value: formData?.title?.trim() || '' };
        default:
            // HOTEL, HOTELADDRESS, DIRECCIONHTL, pickup points, etc. — ask the user
            return { fromLead: false };
    }
}

function getActivityQuestions(activityDetail) {
    const fromModality = activityDetail?.modality?.questions;
    const fromRoot = activityDetail?.questions;
    if (Array.isArray(fromModality) && fromModality.length) return fromModality;
    if (Array.isArray(fromRoot) && fromRoot.length) return fromRoot;
    return [];
}

export default function DetailForm({ activityDetail }) {
    // console.log(activityDetail)
    const [errors, setErrors] = useState({});
    const router = useRouter();
    const { mapsApiKey } = useGoogleMapsKey();
    const { currency, rates } = useCurrency();
    const [totalPersons, setTotalPersons] = useState({ adults: 0, children: 0 });
    const [otherGuestDetail, setOtherGuestDetail] = useState([]);
    const [otherGuestError, setOtherGuestError] = useState([]);
    const [loading, setLoading] = useState(false);
    const [loaderError, setLoaderError] = useState("");
    const [currencyKey, setCurrencyKey] = useState("");
    const [confirmStatus, setConfirmStatus] = useState("pending"); // "pending" | "booking" | "payment" | "success" | "error"
    const [questionAnswers, setQuestionAnswers] = useState({});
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
    // const [bookingOptionDetails, setBookingOptionDetails] = useState('');

    const activityQuestions = getActivityQuestions(activityDetail);
    const visibleQuestions = activityQuestions.filter(
        (q) => !resolveQuestionFromLead(q?.code, formData).fromLead
    );

    const bankInfo = {
        accountName: "Al Hijaz Tours Ltd",
        accountNumber: "58516868",
        // iban: "GB29NWBK60161331926819",
        sortcode: "309950",
        // branch: "London Branch",
    };

    useEffect(() => {
        setTotalPersons({
            adults: Math.max((activityDetail?.adults || 0) - 1, 0),
            children: activityDetail?.children || 0,
        });
        // Additional travelers are optional — start empty; user adds via "Add New Guest"
        setOtherGuestDetail([]);
        setOtherGuestError([]);
        // Reset manual question answers when activity / questions change
        setQuestionAnswers({});
    }, [activityDetail]);

    useEffect(() => {
        const callCurrencyAPI = async () => {
            if (!activityDetail?.id) return;
            var APiCurrency = currency;
            if (Object.keys(rates).length === 1) {
                APiCurrency = activityDetail?.currency;
            }
            try {
                const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/activities/checkout/currency`, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        model_id: activityDetail?.id,
                        type: "activity",
                        display_currency: APiCurrency,
                        model_currency: activityDetail?.currency,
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
    }, [currency, activityDetail]);

    const countryOptions = buildCountryOptions();
    const dialCodeOptions = [...new Set(countryOptions.map((item) => item.code).filter(Boolean))];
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

    const handleQuestionAnswerChange = (code, value) => {
        setQuestionAnswers((prev) => ({ ...prev, [code]: value }));
        const errorKey = `question_${code}`;
        if (errors[errorKey]) {
            setErrors((prev) => {
                const updated = { ...prev };
                delete updated[errorKey];
                return updated;
            });
        }
    };

    /** Build answers for booking: lead-mapped values + user-entered fields. */
    const buildQuestionAnswers = () => {
        return activityQuestions.map((q) => {
            const fromLead = resolveQuestionFromLead(q?.code, formData);
            const answer = fromLead.fromLead
                ? fromLead.value
                : String(questionAnswers[q.code] ?? '').trim();
            return {
                code: q.code,
                answer,
            };
        });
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

        // Validate activity questions that are not auto-filled from the lead form
        visibleQuestions.forEach((q) => {
            const code = q?.code;
            if (!code) return;
            const isRequired = q.required !== false;
            const value = String(questionAnswers[code] ?? '').trim();
            if (isRequired && !value) {
                newErrors[`question_${code}`] = 'This field is required.';
            }
        });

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

    const handleGuestAdd = () => {
        const totalAllowed = totalPersons?.adults + totalPersons?.children;
        const currentAdults = otherGuestDetail.filter(g => g.type === 'AD').length;
        const currentChildren = otherGuestDetail.filter(g => g.type === 'CH').length;
        if (otherGuestDetail.length >= totalAllowed) {
            return;
        }
        setOtherGuestError([])
        if (currentAdults < totalPersons?.adults) {
            setOtherGuestDetail([
                ...otherGuestDetail,
                getNextPaxSlot(activityDetail, otherGuestDetail, 'AD'),
            ]);
        } else if (currentChildren < totalPersons?.children) {
            setOtherGuestDetail([
                ...otherGuestDetail,
                getNextPaxSlot(activityDetail, otherGuestDetail, 'CH'),
            ]);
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
        const packageCurrency = activityDetail?.currency;
        const grandTotal = Number(activityDetail?.grand_total);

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

        const request = {
            activity_id: activityDetail?.id,
            currency_uuid: currencyKey,
            special_request: formData.requests,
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
            travel_date: activityDetail?.travel_date,
            adults: activityDetail?.adults,
            adult_price: Number(activityDetail?.price_per_adult || 0).toFixed(2),
            children: activityDetail?.children,
            child_price: calculateChildPrice(activityDetail),
            grand_total: grandTotal,
            other_passengers: NewOtherPassenger,
            customer_currency: customerCurrency,
            customer_exchange_rate: customerExchangeRate,
            customer_total: customerTotalAfterDiscount,
            additional_services: activityDetail?.selected_services || [],
            provider: activityDetail.provider,
            payment_method: 'stripe',
            language: activityDetail?.modality?.language?.code || '',
            languagedescription: activityDetail?.modality?.language?.description || "",
            modality_code: activityDetail?.modality.code,
            rate_key: activityDetail?.modality.rate_key,
            children_details: buildChildrenDetails(activityDetail, otherGuestDetail),
            ...(activityQuestions.length > 0
                ? { question_answers: buildQuestionAnswers() }
                : {}),
        };
           
        try {
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/activities/booking`, {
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
            'success_url': `${domain}/activities/voucher/${data?.booking?.booking_reference}`,
            'cancel_url': `${checkoutUrl}`
        }
        localStorage.setItem('lead_details_fill', JSON.stringify(formData));
        try {
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/activities/payment/checkout`, {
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
                // Keep loader open until Stripe page takes over (avoids modal close + scroll jump)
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
        };

        let adultIndex = 2;  // adult count starts from 2
        let childIndex = 1;  // child starts from 1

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
        });

        return result;
    };

    return (
        <div className={`activity-guest-form ${styles.formWrapper}`}>
            <LeadDetail setFormData={setFormData} />
            {loading && (
                <PackageBookingLoader
                    errorMessage={loaderError}
                    showLoader={loading}
                    onComplete={handleLoaderComplete}
                    confirmStatus={confirmStatus}
                    componentName="Activity"
                />
            )}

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
                            className={`${styles.guestInput} ${styles.guestSelect} ${errors.title ? styles.inputError : ""}`}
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
                            className={`${styles.guestInput} ${errors.firstName ? styles.inputError : ""}`}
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
                            className={`${styles.guestInput} ${errors.lastName ? styles.inputError : ""}`}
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
                            className={`${styles.guestInput} ${errors.email ? styles.inputError : ""}`}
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
                                    className={styles.dialCode}
                                    value={formData.phoneCode || ""}
                                    onChange={handlePhoneCodeChange}
                                    aria-label="Country calling code"
                                >
                                    <option value="">+__</option>
                                    {dialCodeOptions.map((code) => (
                                        <option key={code} value={code}>{code}</option>
                                    ))}
                                </select>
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
                                    className={`${styles.guestInput} ${styles.mobileInput} ${errors.phone ? styles.inputError : ""}`}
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

                <div className={styles.addressRow}>
                    <div className={styles.fieldGroup}>
                        <label htmlFor="address" className={styles.guestLabel}>
                            Address <span className={styles.required}>*</span>
                        </label>
                        <Autocomplete
                            apiKey={mapsApiKey}
                            placeholder="House No. / Street"
                            className={`${styles.guestInput} ${errors.address ? styles.inputError : ""}`}
                            id="address"
                            name="address"
                            value={formData.address}
                            onChange={handleChange}
                            onPlaceSelected={handlePlaceSelected}
                            options={{
                                types: ["geocode", "establishment"],
                            }}
                        />
                        {errors.address && <p className={styles.errorText}>{errors.address}</p>}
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

                <div className={styles.genderRowWrap}>
                    <div className={styles.fieldGroup}>
                        <label className={styles.guestLabel}>
                            Gender <span className={styles.required}>*</span>
                        </label>
                        <div className={styles.genderRow}>
                            <label className={`${styles.genderOption} ${formData.gender === "male" ? styles.genderOptionActive : ""}`} htmlFor="leadRadio1">
                                <input checked={formData.gender === "male"} type="radio" onChange={handleChange} name="gender" id="leadRadio1" value="male" />
                                Male
                            </label>
                            <label className={`${styles.genderOption} ${formData.gender === "female" ? styles.genderOptionActive : ""}`} htmlFor="leadRadio2">
                                <input checked={formData.gender === "female"} type="radio" onChange={handleChange} name="gender" id="leadRadio2" value="female" />
                                Female
                            </label>
                        </div>
                    </div>
                </div>

                <p className={styles.contactNote}>
                    This information will be used for all booking confirmations and communications. Ensure that the name matches travel documents.
                </p>
            </div>

            {visibleQuestions.length > 0 && (
                <div className={styles.otherCard}>
                    <div className={styles.otherHeader}>
                        <div className={styles.otherTitleWrap}>
                            <MdOutlineChat className={styles.guestCardIcon} aria-hidden="true" />
                            <h2 className={styles.guestCardTitle}>Additional information</h2>
                            <span className={styles.requiredBadge}>Required</span>
                        </div>
                    </div>
                    <p className={styles.otherEmpty}>
                        Required details for this activity.
                    </p>
                    <div className={styles.questionsGrid}>
                        {visibleQuestions.map((q) => {
                            const errorKey = `question_${q.code}`;
                            const isRequired = q.required !== false;
                            return (
                                <div className={styles.fieldGroup} key={q.code}>
                                    <label className={styles.guestLabel}>
                                        {q.text || q.code}
                                        {isRequired ? <span className={styles.required}> *</span> : ''}
                                    </label>
                                    <input
                                        type="text"
                                        value={questionAnswers[q.code] || ''}
                                        onChange={(e) =>
                                            handleQuestionAnswerChange(q.code, e.target.value)
                                        }
                                        className={`${styles.guestInput} ${errors[errorKey] ? styles.inputError : ""}`}
                                        placeholder={q.text || 'Your answer'}
                                        autoComplete="off"
                                    />
                                    {errors[errorKey] && (
                                        <p className={styles.errorText}>{errors[errorKey]}</p>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            <div className={styles.otherCard}>
                <div className={styles.otherHeader}>
                    <div className={styles.otherTitleWrap}>
                        <HiOutlineUsers className={styles.guestCardIcon} aria-hidden="true" />
                        <h2 className={styles.guestCardTitle}>Other guests</h2>
                        <span className={styles.optionalBadge}>Optional</span>
                    </div>
                    <button
                        type="button"
                        onClick={handleGuestAdd}
                        className={styles.otherAddBtn}
                    >
                        <span aria-hidden="true">+</span>
                        Add new guest
                    </button>
                </div>

                {otherGuestDetail.length === 0 && (
                    <p className={styles.otherEmpty}>
                        Add details for other guests in your group (optional).
                    </p>
                )}

                {otherGuestDetail.map((item, index) => {
                    const ageLabel = formatAgeRange(item.ageFrom, item.ageTo);
                    const guestTypeLabel =
                        item.type === 'CH' ? `Child${ageLabel ? ` ${ageLabel}` : ''}` :
                        item.type === 'IN' ? `Infant${ageLabel ? ` ${ageLabel}` : ''}` :
                        '';
                    return (
                        <div key={index} className={styles.otherGuestRow}>
                            <div className={styles.otherGuestIndex}>
                                <span>{index + 2}</span>
                                {guestTypeLabel && <em>{guestTypeLabel}</em>}
                            </div>
                            <div className={styles.otherGuestFields}>
                                <div className={styles.otherNameGrid}>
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
                                            className={`${styles.guestInput} ${otherGuestError[index]?.firstName ? styles.inputError : ""}`}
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
                                            className={`${styles.guestInput} ${otherGuestError[index]?.lastName ? styles.inputError : ""}`}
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
                                        minDate={getDobBounds(item.type === "CH" ? "child" : item.type === "IN" ? "infant" : "adult").minDate}
                                        maxDate={getDobBounds(item.type === "CH" ? "child" : item.type === "IN" ? "infant" : "adult").maxDate}
                                        defaultDate={item.dob || getDobBounds(item.type === "CH" ? "child" : item.type === "IN" ? "infant" : "adult").defaultDate}
                                        placeholder="DD-MM-YYYY"
                                        valueFormat={DOB_FORMAT}
                                        clearable
                                        error={otherGuestError[index]?.dob}
                                        value={item.dob || null}
                                        onChange={(date) => handleGuestDobChange(date, index)}
                                        classNames={{ root: styles.guestDate }}
                                    />
                                </div>
                                <div className={styles.otherGender}>
                                    <label className={styles.guestLabel}>Gender</label>
                                    <div className={styles.genderRow}>
                                        <label className={`${styles.genderOption} ${item.gender === "male" ? styles.genderOptionActive : ""}`} htmlFor={`male_${index}`}>
                                            <input checked={item.gender === "male"} type="radio" onChange={(e) => handleGuestChange(e, index)} name={`gender_${index}`} id={`male_${index}`} value="male" />
                                            Male
                                        </label>
                                        <label className={`${styles.genderOption} ${item.gender === "female" ? styles.genderOptionActive : ""}`} htmlFor={`female_${index}`}>
                                            <input checked={item.gender === "female"} type="radio" onChange={(e) => handleGuestChange(e, index)} name={`gender_${index}`} id={`female_${index}`} value="female" />
                                            Female
                                        </label>
                                    </div>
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
                    );
                })}
            </div>

            <div className={styles.otherCard}>
                <div className={styles.otherHeader}>
                    <div className={styles.otherTitleWrap}>
                        <MdOutlineChat className={styles.guestCardIcon} aria-hidden="true" />
                        <h2 className={styles.guestCardTitle}>Special requests</h2>
                        <span className={styles.optionalBadge}>Optional</span>
                    </div>
                </div>
                <p className={styles.otherEmpty}>
                    Special requests cannot be guaranteed — we&apos;ll do our best to fulfill them.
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
                        placeholder="Please write your request..."
                    />
                </div>
            </div>

            <div className={styles.otherCard}>
                <div className={styles.otherHeader}>
                    <div className={styles.otherTitleWrap}>
                        <BiCreditCard className={styles.guestCardIcon} size={20} />
                        <h2 className={styles.guestCardTitle}>Payment</h2>
                    </div>
                </div>
                <p className={styles.otherEmpty}>Pay safely with your debit or credit card</p>
                <div className={styles.stripeBar}>
                    <div className={styles.stripeLeft}>
                        <BiLock size={16} />
                        All card details are encrypted and processed through a secure payment gateway.
                    </div>
                    <div className={styles.trustBadges}>
                        <span className={styles.trustBadge}><BsCheckCircleFill size={11} /> 256-bit SSL</span>
                        <span className={styles.trustBadge}><BsCheckCircleFill size={11} /> Secure checkout</span>
                    </div>
                </div>
                <p className={styles.payHint}>
                    Your information remains completely safe and protected.
                </p>
            </div>

            <div className={`${styles.termsCard} ${errors.terms ? styles.termsCardError : ""}`}>
                <div className={styles.termsRow}>
                    <input
                        className={`${styles.termsCheckbox} ${errors.terms ? styles.termsCheckboxError : ""}`}
                        type="checkbox"
                        name="terms"
                        id="terms"
                        checked={formData.terms}
                        onChange={handleChange}
                        aria-invalid={!!errors.terms}
                        aria-describedby={errors.terms ? "terms-error" : undefined}
                    />
                    <label className={`${styles.termsLabel} ${errors.terms ? styles.termsLabelError : ""}`} htmlFor="terms">
                        I agree to the{" "}
                        <Link target="_blank" href="/terms-and-conditions" className={`${styles.termsLink} ${errors.terms ? styles.termsLinkError : ""}`}>
                            terms and conditions
                        </Link>
                        . <span className={styles.required}>*</span>
                    </label>
                </div>
                {errors.terms && (
                    <p id="terms-error" className={styles.errorText} role="alert">
                        {errors.terms}
                    </p>
                )}
            </div>

            {/* {(Object.keys(errors).length > 0 || otherGuestError.some((err) => err && Object.keys(err).length > 0)) && (
                <p className={styles.formAlert} role="alert">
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
                        if (activityDetail?.slug) {
                            router.push(`/activities/${activityDetail.slug}`);
                            return;
                        }
                        router.push("/activities");
                    }}
                >
                    <FaArrowLeft aria-hidden="true" />
                    Back
                </button>
                <button
                    type="button"
                    onClick={handleCheckout}
                    className={styles.submitBtn}
                    disabled={loading}
                >
                    {loading ? "Processing..." : "Confirm & Pay Securely"}
                    {!loading && <FaArrowRight aria-hidden="true" />}
                </button>
            </div>
        </div>
    )
}
