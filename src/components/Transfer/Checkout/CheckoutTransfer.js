'use client'
import React, { useState, useEffect } from 'react'
import { Select } from "@mantine/core";
import { DatePickerInput } from "@mantine/dates";
import { buildCountryOptions, resolvePhoneAutofill, matchCountryOption, applyCountrySelection } from '@/util/phoneAutofill';
import { DOB_FORMAT, formatDobForApi, getDobBounds, validateDob } from '@/util/checkoutDob';
import { DUPLICATE_NAME_MESSAGE, findDuplicateNameIndices } from '@/util/guestNameValidation';
import { HiOutlineTrash, HiOutlineUser, HiOutlineUsers } from "react-icons/hi";
import { MdOutlineMail, MdOutlineChat, MdVerified, MdOutlinePlace } from "react-icons/md";
import { BiLock, BiCreditCard } from "react-icons/bi";
import { BsCheckCircleFill } from "react-icons/bs";
import { notifications } from '@mantine/notifications';
import PackageBookingLoader from '@/components/Loader/PackageBookingLoader';
import { useCurrency } from '@/util/currency';
import { ConvertPrice } from '@/components/Currency/ConvertPrice';
import { IoCopyOutline, IoCheckmarkCircleOutline } from 'react-icons/io5';
import { FaUniversity, FaArrowLeft, FaArrowRight } from 'react-icons/fa';
import { useRouter } from "next/navigation";
import Link from 'next/link';
import LeadDetail from '@/components/LeadDetail/LeadDetail';
import Autocomplete from "react-google-autocomplete";
import LocationPicker from './LocationPicker';
import LocationMapModal from './LocationMapModal';
import PriceDisplay from '@/components/Currency/PriceDisplay';
import { useGoogleMapsKey } from '@/contexts/GoogleMapsKeyContext';
import styles from "./CheckoutTransfer.module.css";
import { TRANSFER_PROVIDER_CODES } from "@/util/ProviderCodeList";

/** custom and C00T0001T mean the same transfer provider */
const isTransferCustom = (item) => {
    const provider = item?.provider;
    return (
        provider === 'custom' ||
        provider === TRANSFER_PROVIDER_CODES.custom
    );
};

export default function CheckoutTransfer({ transferDetail, selectedExtras = [], onSelectedExtrasChange }) {
    const [errors, setErrors] = useState({});
    const { currency, rates } = useCurrency();
    const [totalPersons, setTotalPersons] = useState({ adults: 0 });
    const [otherGuestDetail, setOtherGuestDetail] = useState([]);
    const [otherGuestError, setOtherGuestError] = useState([]);
    const [loading, setLoading] = useState(false);
    const [loaderError, setLoaderError] = useState("");
    const [currencyKey, setCurrencyKey] = useState("");
    const [confirmStatus, setConfirmStatus] = useState("pending"); // "pending" | "booking" | "payment" | "success" | "error"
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
        flightNumber: "",
    });
    const [bookingOptionDetails, setBookingOptionDetails] = useState('');
    const [paymentMethod, setPaymentMethod] = useState('stripe'); // 'bank_transfer' | 'stripe'
    const [copiedField, setCopiedField] = useState(null);
    const router = useRouter();

    // Reset bank_transfer selection if provider is not custom
    useEffect(() => {
        if (paymentMethod === 'bank_transfer' && !isTransferCustom(transferDetail)) {
            setPaymentMethod(null);
        }
    }, [transferDetail, paymentMethod]);

    // Location states
    const [pickupLocation, setPickupLocation] = useState({
        address: transferDetail?.searchParams?.pickupLocation || '',
        lat: null,
        lng: null
    });
    const [dropoffLocation, setDropoffLocation] = useState({
        address: transferDetail?.searchParams?.dropoffLocation || '',
        lat: null,
        lng: null
    });
    const [mapModal, setMapModal] = useState({
        isOpen: false,
        type: null, // 'pickup' or 'dropoff'
        initialLocation: null
    });

    const { mapsApiKey, isMapsKeyReady, isMapsScriptLoaded } = useGoogleMapsKey();
    const isLoaded = Boolean(isMapsKeyReady && mapsApiKey && isMapsScriptLoaded);

    // Check if pickup or dropoff is an airport (selected location or original search)
    const isAirportTransfer = () => {
        const locations = [
            pickupLocation?.address,
            dropoffLocation?.address,
            transferDetail?.searchParams?.pickupLocation,
            transferDetail?.searchParams?.dropoffLocation,
        ];
        return locations.some((loc) => (loc || '').toLowerCase().includes('airport'));
    };

    const bankInfo = {
        accountName: "Al Hijaz Tours Ltd",
        accountNumber: "58516868",
        // iban: "GB29NWBK60161331926819",
        sortcode: "309950",
        // branch: "London Branch",
    };

    useEffect(() => {
        setTotalPersons({
            adults: Math.max((transferDetail?.vehicle_details?.passenger_capacity || 0) - 1, 0),
        });

        // Initialize location states from transferDetail
        if (transferDetail?.searchParams) {
            setPickupLocation({
                address: transferDetail.searchParams.pickupLocation || '',
                lat: null,
                lng: null
            });
            setDropoffLocation({
                address: transferDetail.searchParams.dropoffLocation || '',
                lat: null,
                lng: null
            });
        }
    }, [transferDetail]);

    useEffect(() => {
        const callCurrencyAPI = async () => {
            if (!transferDetail?.id) return;
            var APiCurrency = currency;
            if (Object.keys(rates).length === 1) {
                APiCurrency = transferDetail?.currency;
            }
            try {
                const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/transfers/checkout/currency`, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        model_id: transferDetail?.id,
                        type: "transfer",
                        display_currency: APiCurrency,
                        model_currency: transferDetail?.currency,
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
    }, [currency, transferDetail?.id]);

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
        if (!pickupLocation.address || !pickupLocation.address.trim()) {
            newErrors.pickupLocation = "Pickup location is required.";
        }
        if (!dropoffLocation.address || !dropoffLocation.address.trim()) {
            if (transferDetail?.searchParams?.transferType !== 'all-round') {
                newErrors.dropoffLocation = "Dropoff location is required.";
            }
        }
        if (isAirportTransfer() && !formData.flightNumber.trim()) {
            newErrors.flightNumber = "Flight number is required for airport transfers.";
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
            setOtherGuestDetail([...otherGuestDetail, { firstName: '', lastName: '', gender: 'male', type: 'AD', dob: null }]);
        } else if (currentChildren < totalPersons?.children) {
            setOtherGuestDetail([...otherGuestDetail, { firstName: '', lastName: '', gender: 'male', type: 'CH', dob: null }]);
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
        if (!paymentMethod) {
            notifications.show({ title: 'Payment Method Required', message: 'Please select a payment method to continue.', autoClose: 3000, color: 'yellow' });
            return;
        }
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
        const packageCurrency = transferDetail?.currency || 'GBP';
        const extrasTotal = (selectedExtras || []).reduce(
            (sum, extra) => sum + Number(extra?.amount || 0) * Number(extra?.units || 1),
            0
        );
        const grandTotal = Number(transferDetail?.fare || 0) + extrasTotal;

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
        const searchParams = transferDetail?.searchParams || {};
        const searchCriteria = transferDetail?.search_criteria || {};
        const location = transferDetail?.locations?.[0] || {};
        const direction = transferDetail?.direction ;

        const selectedTransfer = {
            id: transferDetail?.id,
            rate_key: transferDetail?.id,
            fare: transferDetail?.fare,
            origin_fare: transferDetail?.origin_fare,
            currency: transferDetail?.currency,
            direction,
            trip_type: transferDetail?.trip_type || searchParams?.transferType,
            provider: transferDetail?.provider,
            vehicle: transferDetail?.vehicle || transferDetail?.vehicle_details?.name,
            search_criteria: searchCriteria,
            locations: transferDetail?.locations || [],
            selected_extras: selectedExtras || [],
            cancel_policy: transferDetail?.cancel_policy ,
            cancellation_policies: transferDetail?.cancellation_policies,
        };

        const request = {
            provider: transferDetail?.provider,
            payment_method: paymentMethod,
            currency_uuid: currencyKey,
            lead_title: formData?.title,
            lead_first_name: formData?.firstName,
            lead_last_name: formData?.lastName,
            email: formData?.email,
            dob: formatDobForApi(formData?.dob),
            phone_number: `${formData?.phoneCode || ''}${formData?.phone || ''}`,
            country: formData?.country,
            address: formData?.address,
            gender: formData?.gender,
            flight_number: formData.flightNumber || '',
            transfer_detail_direction: direction,
            special_request: formData.requests || '',
            passengers: Number(
                searchParams?.passengers ||
                searchCriteria?.passengers ||
                transferDetail?.paxes_distribution?.total ||
                1
            ),
            transfer_type: searchParams?.transferType || transferDetail?.trip_type || 'one-way',
            pickup_date: searchParams?.pickupDate || searchCriteria?.pickup_date,
            pickup_time: searchParams?.pickupTime || searchCriteria?.pickup_time,
            pickup_location: pickupLocation.address || searchParams?.pickupLocation || searchCriteria?.pickup_location,
            dropoff_location: dropoffLocation.address || searchParams?.dropoffLocation || searchCriteria?.dropoff_location,
            booked_qty: 1,
            exact_pickup_point: pickupLocation.address || '',
            exact_dropoff_point: dropoffLocation.address || '',
            guest_details: NewOtherPassenger,
            selected_transfers: [selectedTransfer],
        };

        try {
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/transfers/booking`, {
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
                if (paymentMethod === 'bank_transfer') {
                    setConfirmStatus("success");
                    // Keep loader open until voucher page takes over
                    setTimeout(() => {
                        window.location.assign(`/transfers/voucher/${response?.data?.invoice_number}`);
                    }, 600);
                } else {
                    await handlePayment(response?.data);
                }
            } else {
                setLoaderError(response?.Description);
                setConfirmStatus("error");
                setTimeout(() => {
                    setLoading(false);
                    notifications.show({
                        title: response.Title,
                        message: response?.Description,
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
            'invoice_number': data?.invoice_number,
            'success_url': `${domain}/transfers/voucher/${data?.invoice_number}`,
            'cancel_url': `${checkoutUrl}`
        }
        localStorage.setItem('lead_details_fill', JSON.stringify(formData));
        try {
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/transfers/booking/checkout`, {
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

    const copyToClipboard = (text, field) => {
        if (navigator.clipboard && window.isSecureContext) {
            navigator.clipboard.writeText(text).then(() => {
                setCopiedField(field);
                setTimeout(() => setCopiedField(null), 2000);
            }).catch(() => fallbackCopy(text, field));
        } else {
            fallbackCopy(text, field);
        }
    };

    const fallbackCopy = (text, field) => {
        const el = document.createElement('textarea');
        el.value = text;
        el.style.position = 'fixed';
        el.style.opacity = '0';
        document.body.appendChild(el);
        el.focus();
        el.select();
        try {
            document.execCommand('copy');
            setCopiedField(field);
            setTimeout(() => setCopiedField(null), 2000);
        } catch (err) {
            console.error('Copy failed', err);
        }
        document.body.removeChild(el);
    };

    const convertPassengers = (list) => {
        return list.map((item) => ({
            first_name: item.firstName,
            last_name: item.lastName,
            gender: item.gender,
            dob: formatDobForApi(item.dob),
        }));
    };
    // Handle location picker changes
    const handlePickupLocationChange = (locationData) => {
        setPickupLocation(locationData);
        if (errors.pickupLocation) {
            setErrors((prev) => {
                const updated = { ...prev };
                delete updated.pickupLocation;
                return updated;
            });
        }
    };

    const handleDropoffLocationChange = (locationData) => {
        setDropoffLocation(locationData);
        if (errors.dropoffLocation) {
            setErrors((prev) => {
                const updated = { ...prev };
                delete updated.dropoffLocation;
                return updated;
            });
        }
    };

    // Handle map modal
    const handleOpenMap = (type, currentLocation) => {
        setMapModal({
            isOpen: true,
            type,
            initialLocation: currentLocation
        });
    };

    const handleMapSelectLocation = (locationData) => {
        if (mapModal.type === 'pickup') {
            handlePickupLocationChange(locationData);
        } else if (mapModal.type === 'dropoff') {
            handleDropoffLocationChange(locationData);
        }
    };

    const handleCloseMap = () => {
        setMapModal({
            isOpen: false,
            type: null,
            initialLocation: null
        });
    };

    const availableExtras = Array.isArray(transferDetail?.extras) ? transferDetail.extras : [];
    // Each extra service is capped individually by the vehicle's max passenger capacity
    const maxExtraUnits = Math.max(
        Number(transferDetail?.vehicle_details?.passenger_capacity || 0),
        1
    );

    const getExtraMetaParts = (extra) => {
        const parts = [];
        if (extra?.weight_kg) parts.push(extra.weight_kg);
        if (extra?.age) parts.push(extra.age);
        return parts;
    };

    const getSelectedExtra = (code) =>
        (selectedExtras || []).find((item) => item.code === code);

    const setExtraUnits = (extra, nextUnits) => {
        if (!onSelectedExtrasChange) return;
        const code = extra?.code;
        const units = Math.max(0, Math.min(Number(nextUnits) || 0, maxExtraUnits));
        const withoutCurrent = (selectedExtras || []).filter((item) => item.code !== code);

        if (units <= 0) {
            onSelectedExtrasChange(withoutCurrent);
            return;
        }

        onSelectedExtrasChange([
            ...withoutCurrent,
            {
                ...extra,
                units,
            },
        ]);
    };

    // Render map modal component
    const renderMapModal = () => {
        const params = transferDetail?.searchParams || {};
        const isPickup = mapModal.type === 'pickup';
        const restrictCity = isPickup
            ? (params.pickupLocation || '')
            : (params.dropoffLocation || '');
        const restrictLat = Number(
            isPickup
                ? (params.pickupLatitude ?? params.fromLat)
                : (params.dropoffLatitude ?? params.toLat)
        ) || null;
        const restrictLng = Number(
            isPickup
                ? (params.pickupLongitude ?? params.fromLng)
                : (params.dropoffLongitude ?? params.toLng)
        ) || null;

        return (
            <LocationMapModal
                isOpen={mapModal.isOpen}
                onClose={handleCloseMap}
                locationdata={params}
                onSelectLocation={handleMapSelectLocation}
                initialLocation={mapModal.initialLocation}
                title={isPickup ? 'Select Pickup Location' : 'Select Dropoff Location'}
                restrictCity={restrictCity}
                restrictLat={restrictLat}
                restrictLng={restrictLng}
            />
        );
    };

    return (

        <div className={styles.formWrapper}>
            <LeadDetail setFormData={setFormData} />
            {loading && (
                <PackageBookingLoader
                    errorMessage={loaderError}
                    showLoader={loading}
                    onComplete={handleLoaderComplete}
                    confirmStatus={confirmStatus}
                    componentName="Transfer"
                />
            )}

            {/* Map Modal */}
            {isLoaded ? (
                <>
                    {renderMapModal()}
                    <div className={styles.guestCard}>
                        <section>
                            <div className={styles.guestCardHeader}>
                                <div className={styles.guestCardTitleWrap}>
                                    <MdOutlinePlace className={styles.guestCardIcon} aria-hidden="true" />
                                    <h2 className={styles.guestCardTitle}>Pickup and dropoff</h2>
                                </div>
                            </div>
                            <div className={styles.locationNotice}>
                                <p className={styles.locationNoticeTitle}>Two ways to select a location</p>
                                <p className={styles.locationNoticeText}>
                                    Type an address and pick from the suggestions, or use the map button to pin a place. You can only pick places within your searched city.
                                </p>
                            </div>
                            <div className={styles.locationGrid}>
                                <LocationPicker
                                    label="Pickup location"
                                    value={pickupLocation.address}
                                    onChange={handlePickupLocationChange}
                                    error={errors.pickupLocation}
                                    placeholder={
                                        transferDetail?.searchParams?.pickupLocation
                                            ? `Search in ${transferDetail.searchParams.pickupLocation}…`
                                            : 'Enter pickup location'
                                    }
                                    onOpenMap={(name, location) => handleOpenMap('pickup', location)}
                                    name="pickup"
                                    restrictCity={transferDetail?.searchParams?.pickupLocation || ''}
                                    restrictLat={Number(transferDetail?.searchParams?.pickupLatitude ?? transferDetail?.searchParams?.fromLat) || null}
                                    restrictLng={Number(transferDetail?.searchParams?.pickupLongitude ?? transferDetail?.searchParams?.fromLng) || null}
                                />
                                <LocationPicker
                                    label="Dropoff location"
                                    value={dropoffLocation.address}
                                    onChange={handleDropoffLocationChange}
                                    error={errors.dropoffLocation}
                                    placeholder={
                                        transferDetail?.searchParams?.dropoffLocation
                                            ? `Search in ${transferDetail.searchParams.dropoffLocation}…`
                                            : 'Enter dropoff location'
                                    }
                                    onOpenMap={(name, location) => handleOpenMap('dropoff', location)}
                                    name="dropoff"
                                    restrictCity={transferDetail?.searchParams?.dropoffLocation || ''}
                                    restrictLat={Number(transferDetail?.searchParams?.dropoffLatitude ?? transferDetail?.searchParams?.toLat) || null}
                                    restrictLng={Number(transferDetail?.searchParams?.dropoffLongitude ?? transferDetail?.searchParams?.toLng) || null}
                                />
                                {isAirportTransfer() && (
                                    <div className={`${styles.fieldGroup} ${styles.flightField}`}>
                                        <label htmlFor="flightNumber" className={styles.guestLabel}>
                                            Flight number <span className={styles.required}>*</span>
                                        </label>
                                        <input
                                            type="text"
                                            id="flightNumber"
                                            name="flightNumber"
                                            value={formData.flightNumber}
                                            onChange={handleChange}
                                            className={`${styles.guestInput} ${errors.flightNumber ? styles.inputError : ""}`}
                                            placeholder="e.g., BA123, EK456"
                                            autoComplete="off"
                                        />
                                        {errors.flightNumber && (
                                            <p className={styles.errorText}>{errors.flightNumber}</p>
                                        )}
                                    </div>
                                )}
                            </div>
                        </section>
                    </div>
                </>
            ) : (
                <div className={styles.guestCard}>
                    <section>
                        <div className={styles.guestCardHeader}>
                            <div className={styles.guestCardTitleWrap}>
                                <MdOutlinePlace className={styles.guestCardIcon} aria-hidden="true" />
                                <h2 className={styles.guestCardTitle}>Pickup and dropoff</h2>
                            </div>
                        </div>
                        <div className={styles.loadingLocations}>
                            <div className="spinner-border spinner-border-sm" role="status" />
                            <span>Loading map services...</span>
                        </div>
                    </section>
                </div>
            )}

            {/* Extra Services */}
            {availableExtras.length > 0 && (
                <div className={styles.otherCard}>
                    <section>
                        <div className={styles.extrasHead}>
                            <div className={styles.extrasTitleWrap}>
                                <span className={styles.extrasPlus} aria-hidden="true">+</span>
                                <h2 className={styles.guestCardTitle}>Extras</h2>
                            </div>
                            <span className={styles.optionalBadge}>Optional</span>
                        </div>
                        <p className={styles.extrasDesc}>
                            Optional add-ons for your transfer. Up to {maxExtraUnits} of each.
                        </p>
                        <div className={styles.extrasList}>
                            {availableExtras.map((extra) => {
                                const selected = getSelectedExtra(extra.code);
                                const units = Number(selected?.units || 0);
                                const isSelected = units > 0;
                                const metaParts = getExtraMetaParts(extra);
                                const unitPrice = Number(extra.amount || 0);
                                return (
                                    <div
                                        key={extra.code}
                                        className={`${styles.extraItem} ${isSelected ? styles.extraItemActive : ''}`}
                                    >
                                        <div className={styles.extraCopy}>
                                            <span className={styles.extraName}>
                                                {extra.name || extra.type}
                                            </span>
                                            {metaParts.length > 0 ? (
                                                <span className={styles.extraMetaText}>
                                                    {metaParts.join(' · ')}
                                                </span>
                                            ) : null}
                                            <span className={styles.extraPrice}>
                                                <PriceDisplay
                                                    price={unitPrice}
                                                    currency={transferDetail?.currency}
                                                />
                                                {' '}each
                                            </span>
                                        </div>
                                        <div className={styles.extraStepper}>
                                            <button
                                                type="button"
                                                className={styles.extraStepperBtn}
                                                onClick={() => setExtraUnits(extra, units - 1)}
                                                disabled={units <= 0}
                                                aria-label={`Decrease ${extra.name || 'extra'} units`}
                                            >
                                                −
                                            </button>
                                            <span className={styles.extraStepperValue}>{units}</span>
                                            <button
                                                type="button"
                                                className={`${styles.extraStepperBtn} ${styles.extraStepperPlus}`}
                                                onClick={() => setExtraUnits(extra, units + 1)}
                                                disabled={units >= maxExtraUnits}
                                                aria-label={`Increase ${extra.name || 'extra'} units`}
                                            >
                                                +
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </section>
                </div>
            )}

            {/* Lead Guest Info */}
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
                        {errors.firstName && (
                            <p className={styles.errorText}>{errors.firstName}</p>
                        )}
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
                        {errors.lastName && (
                            <p className={styles.errorText}>{errors.lastName}</p>
                        )}
                    </div>
                </div>

                <div className={styles.genderRow}>
                    <label className={styles.guestLabel}>
                        Gender <span className={styles.required}>*</span>
                    </label>
                    <div className={styles.genderGroup}>
                        <label className={styles.genderOption} htmlFor="leadRadio1">
                            <input
                                checked={formData.gender === "male"}
                                type="radio"
                                onChange={handleChange}
                                name="gender"
                                id="leadRadio1"
                                value="male"
                            />
                            Male
                        </label>
                        <label className={styles.genderOption} htmlFor="leadRadio2">
                            <input
                                checked={formData.gender === "female"}
                                type="radio"
                                onChange={handleChange}
                                name="gender"
                                id="leadRadio2"
                                value="female"
                            />
                            Female
                        </label>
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
                        {errors.email && (
                            <p className={styles.errorText}>{errors.email}</p>
                        )}
                    </div>

                    <div className={styles.fieldGroup}>
                        <label htmlFor="phone" className={styles.guestLabel}>
                            Mobile number <span className={styles.required}>*</span>
                        </label>
                        <div className={`${styles.phoneGroup} ${errors.phone ? styles.phoneGroupError : ""}`}>
                            <span className={styles.phonePrefix}>
                                {formData.phoneCode || "+__"}
                            </span>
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
                                className={`${styles.guestInput} ${styles.phoneInput} ${errors.phone ? styles.inputError : ""}`}
                                placeholder="123456789"
                                autoComplete="tel"
                                inputMode="tel"
                            />
                        </div>
                        {errors.phone && (
                            <p className={styles.errorText}>{errors.phone}</p>
                        )}
                    </div>
                </div>

                <div className={styles.countryRow}>
                    <div className={styles.fieldGroup}>
                        <label htmlFor="dob" className={styles.guestLabel}>
                            Date of birth <span className={styles.required}>*</span>
                        </label>
                        <DatePickerInput
                            id="dob"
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
                            Country <span className={styles.required}>*</span>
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

                <div className={`${styles.fieldGroup} ${styles.addressRow}`}>
                    <label htmlFor="address" className={styles.guestLabel}>
                        Address <span className={styles.required}>*</span>
                    </label>
                    <Autocomplete
                        apiKey={mapsApiKey}
                        id="address"
                        placeholder="House No. / Street "
                        className={`${styles.guestInput} ${errors.address ? styles.inputError : ""}`}
                        name="address"
                        value={formData.address}
                        onChange={handleChange}
                        onPlaceSelected={handlePlaceSelected}
                        options={{
                            types: ["geocode", "establishment"],
                        }}
                    />
                    {errors.address && (
                        <p className={styles.errorText}>{errors.address}</p>
                    )}
                </div>

                <p className={styles.contactNote}>
                    This information will be used for all booking confirmations and
                    communications. Ensure that the name matches travel documents.
                </p>
            </div>
            <div className={styles.otherCard}>
                <div className={styles.otherHeader}>
                    <div className={styles.otherTitleWrap}>
                        <HiOutlineUsers className={styles.guestCardIcon} aria-hidden="true" />
                        <h2 className={styles.guestCardTitle}>Other passengers</h2>
                    </div>
                    <button type="button" onClick={handleGuestAdd} className={styles.otherAddBtn}>
                        <span aria-hidden="true">+</span>
                        Add new guest
                    </button>
                </div>
                <p className={styles.contactNote}>Add details for additional passengers.</p>
                {otherGuestDetail.map((item, index) => (
                    <div key={index} className={styles.otherGuestRow}>
                        <div className={styles.otherGuestIndex}>
                            <span>{index + 2}</span>
                            {(item.type === 'CH' || item.type === 'IN') && (
                                <em>{item.type === 'CH' ? 'Child' : 'Infant'}</em>
                            )}
                        </div>
                        <div className={styles.otherGuestFields}>
                            <div className={styles.otherGuestGrid}>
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
                                        <p className={styles.errorText}>{otherGuestError[index]?.firstName}</p>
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
                                        <p className={styles.errorText}>{otherGuestError[index]?.lastName}</p>
                                    )}
                                </div>
                                <div className={styles.fieldGroup}>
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
                                <div className={styles.fieldGroup}>
                                    <label className={styles.guestLabel}>
                                        Gender <span className={styles.required}>*</span>
                                    </label>
                                    <div className={styles.genderGroup}>
                                        <label className={styles.genderOption} htmlFor={`male_${index}`}>
                                            <input
                                                checked={item.gender === "male"}
                                                type="radio"
                                                onChange={(e) => handleGuestChange(e, index)}
                                                name={`gender_${index}`}
                                                id={`male_${index}`}
                                                value="male"
                                            />
                                            Male
                                        </label>
                                        <label className={styles.genderOption} htmlFor={`female_${index}`}>
                                            <input
                                                checked={item.gender === "female"}
                                                type="radio"
                                                onChange={(e) => handleGuestChange(e, index)}
                                                name={`gender_${index}`}
                                                id={`female_${index}`}
                                                value="female"
                                            />
                                            Female
                                        </label>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => handleGuestRemove(index)}
                            className={styles.otherRemoveBtn}
                            aria-label={`Remove passenger ${index + 2}`}
                        >
                            <HiOutlineTrash size={18} />
                        </button>
                    </div>
                ))}
            </div>
            {/* Special Requests */}
            <div className={styles.otherCard}>
                <div className={styles.otherHeader}>
                    <div className={styles.otherTitleWrap}>
                        <MdOutlineChat className={styles.guestCardIcon} aria-hidden="true" />
                        <h2 className={styles.guestCardTitle}>Special requests</h2>
                        <span className={styles.optionalBadge}>Optional</span>
                    </div>
                </div>
                <p className={styles.contactNote}>
                    Special requests cannot be guaranteed, but we will do our best to fulfill them.
                </p>
                <div className={styles.requestField}>
                    <label htmlFor="requests" className={styles.guestLabel}>Please write your requests in English</label>
                    <textarea
                        id="requests"
                        className={styles.requestTextarea}
                        rows={5}
                        name="requests"
                        value={formData.requests}
                        onChange={handleChange}
                    ></textarea>
                </div>
            </div>
            {/* Payment Method Selection */}
            <div className={styles.otherCard}>
                <section>
                    <div className={styles.otherHeader}>
                        <div className={styles.otherTitleWrap}>
                            <BiCreditCard className={styles.guestCardIcon} size={20} />
                            <h2 className={styles.guestCardTitle}>Payment</h2>
                        </div>
                    </div>
                    <p className={styles.otherEmpty}>Select your preferred payment method</p>

                    <div className={styles.payOptions}>
                        <button
                            type="button"
                            onClick={() => setPaymentMethod('stripe')}
                            className={`${styles.payOption} ${paymentMethod === 'stripe' ? styles.payOptionActive : ''}`}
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

                        {isTransferCustom(transferDetail) && (
                            <button
                                type="button"
                                onClick={() => setPaymentMethod('bank_transfer')}
                                className={`${styles.payOption} ${paymentMethod === 'bank_transfer' ? styles.payOptionActive : ''}`}
                            >
                                <span className={styles.payRadio}>
                                    <span className={styles.payRadioDot}></span>
                                </span>
                                <span className={`${styles.payIcon} ${styles.payIconBank}`}>
                                    <FaUniversity size={18} />
                                </span>
                                <span className={styles.payCopy}>
                                    <span className={styles.payLabel}>Bank Transfer</span>
                                    <span className={styles.payDesc}>Direct deposit to our account</span>
                                </span>
                            </button>
                        )}
                    </div>

                    {paymentMethod === 'stripe' && (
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
                            <p className={styles.paymentDetailText}>
                                You will be securely redirected to Stripe&apos;s payment page to enter your card details. We accept Visa, Mastercard, American Express and more.
                            </p>
                            <p className={styles.paymentDetailNote}>
                                Your card details are never stored on our servers. All transactions are processed securely through Stripe.
                            </p>
                        </div>
                    )}

                    {paymentMethod === 'bank_transfer' && (
                        <div className={styles.payContent}>
                            <div className={styles.bankCard}>
                                <div className={styles.bankHeader}>
                                    <FaUniversity size={18} />
                                    <h3>Our Bank Account Details</h3>
                                </div>
                                <div className={styles.bankRows}>
                                    <div className={styles.bankRow}>
                                        <span className={styles.bankKey}>Account Title</span>
                                        <span className={styles.bankVal}>
                                            {bankInfo.accountName}
                                            <button type="button" className={styles.copyBtn} onClick={() => copyToClipboard(bankInfo.accountName, 'accountName')} title="Copy">
                                                {copiedField === 'accountName' ? <IoCheckmarkCircleOutline size={16} className={styles.copySuccess} /> : <IoCopyOutline size={15} />}
                                            </button>
                                        </span>
                                    </div>
                                    <div className={styles.bankRow}>
                                        <span className={styles.bankKey}>Account Number</span>
                                        <span className={styles.bankVal}>
                                            {bankInfo.accountNumber}
                                            <button type="button" className={styles.copyBtn} onClick={() => copyToClipboard(bankInfo.accountNumber, 'accountNumber')} title="Copy">
                                                {copiedField === 'accountNumber' ? <IoCheckmarkCircleOutline size={16} className={styles.copySuccess} /> : <IoCopyOutline size={15} />}
                                            </button>
                                        </span>
                                    </div>
                                    <div className={styles.bankRow}>
                                        <span className={styles.bankKey}>Sort Code</span>
                                        <span className={styles.bankVal}>
                                            {bankInfo.sortcode}
                                            <button type="button" className={styles.copyBtn} onClick={() => copyToClipboard(bankInfo.sortcode, 'sortcode')} title="Copy">
                                                {copiedField === 'sortcode' ? <IoCheckmarkCircleOutline size={16} className={styles.copySuccess} /> : <IoCopyOutline size={15} />}
                                            </button>
                                        </span>
                                    </div>
                                </div>
                            </div>
                            <div className={styles.bankNote}>
                                <MdVerified size={15} />
                                <span>
                                    After completing your bank transfer, please send the payment proof (screenshot or bank receipt) to our support team via email or WhatsApp. Include your booking reference number in the transfer description. Your booking will be confirmed once payment is verified.
                                </span>
                            </div>
                            <p className={styles.paymentDetailNote}>
                                Reserve now and transfer the amount. Your booking will be confirmed once payment is received.
                            </p>
                        </div>
                    )}

                    {!paymentMethod && (
                        <p className={styles.paymentHint}>
                            Please select a payment method above to continue.
                        </p>
                    )}
                </section>
            </div>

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
                        router.push("/transfers");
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
                    {loading ? "Processing..." : "Confirm booking"}
                    <FaArrowRight aria-hidden="true" />
                </button>
            </div>
        </div>

    )
}
