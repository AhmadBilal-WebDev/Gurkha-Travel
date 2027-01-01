'use client'
import React, { useState, useEffect } from 'react'
import { Select } from '@mantine/core';
import { buildCountryOptions, resolvePhoneAutofill, matchCountryOption, applyCountrySelection } from '@/util/phoneAutofill';
import { DUPLICATE_NAME_MESSAGE, findDuplicateNameIndices } from '@/util/guestNameValidation';
import { notifications } from '@mantine/notifications';
import Link from 'next/link';
import { useCurrency } from "@/util/currency";
import { DatePickerInput } from '@mantine/dates';
import PackageBookingLoader from '@/components/Loader/PackageBookingLoader';
import { useRouter } from 'next/navigation';
import { ConvertPrice } from '@/components/Currency/ConvertPrice';
import LeadDetail from '@/components/LeadDetail/LeadDetail';
import { isValidPhoneNumber } from 'libphonenumber-js';
import { BiLock } from 'react-icons/bi';
import { HiOutlineUser, HiOutlineUsers } from 'react-icons/hi';
import { MdOutlineMail } from 'react-icons/md';
import { FaInfoCircle, FaArrowLeft, FaArrowRight, FaChevronDown } from 'react-icons/fa';
import styles from './GuestInformation.module.css';

export default function GuestInformation({ packageConfig, Selectedcurrency, calculatedTotal, selectedData, packagePricing, onBack }) {
    const { currency, rates } = useCurrency();
    const [passengers, setPassengers] = useState([]);
    const [expandedPassengers, setExpandedPassengers] = useState({});
    const [loading, setLoading] = useState(false);
    const [loaderError, setLoaderError] = useState("");
    const [currencyKey, setCurrencyKey] = useState("");
    const [confirmStatus, setConfirmStatus] = useState("pending");
    const router = useRouter();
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
        // passportNumber: '',
        // passportExpiry: '',
        type: 'adult'
    });
    const [errors, setErrors] = useState({});
    const [termsAccepted, setTermsAccepted] = useState(false);
    const hasFlight = !!packageConfig?.selectedServices?.flight;

    const countryOptions = buildCountryOptions();
    const dialCodeOptions = [...new Set(countryOptions.map((item) => item.code).filter(Boolean))];
    useEffect(() => {
        if (packageConfig?.searchData?.totalGuests) {
            const passengerList = [];
            let passengerId = 1;
            const { adults, children, infants } = packageConfig?.searchData?.totalGuests;
            // Count passenger types (infants required when flight is in the package)
            const counts = {
                adult: adults || 0,
                child: children || 0,
                infant: hasFlight ? (infants || 0) : 0,
            };

            // Skip first adult as it's the lead passenger
            if (counts.adult > 0) {
                for (let i = 1; i < counts.adult; i++) {
                    passengerList.push({
                        id: passengerId++,
                        type: 'adult',
                        title: '',
                        firstName: '',
                        lastName: '',
                        gender: 'male',
                        dob: null,
                    });
                }
            }

            // Add children
            if (counts.child > 0) {
                for (let i = 0; i < counts.child; i++) {
                    passengerList.push({
                        id: passengerId++,
                        type: 'child',
                        title: '',
                        firstName: '',
                        lastName: '',
                        gender: 'male',
                        dob: null,
                    });
                }
            }

            // Add infants
            if (counts.infant > 0) {
                for (let i = 0; i < counts.infant; i++) {
                    passengerList.push({
                        id: passengerId++,
                        type: 'infant_without_seat',
                        title: '',
                        firstName: '',
                        lastName: '',
                        gender: 'male',
                        dob: null,
                    });
                }
            }

            setPassengers(passengerList);
            // Flight: all co-travellers open & required. No flight: collapsed & optional.
            setExpandedPassengers(
                Object.fromEntries(passengerList.map((p) => [p.id, hasFlight]))
            );
        }
    }, [packageConfig, hasFlight]);

    useEffect(() => {
        const callCurrencyAPI = async () => {
            if (!selectedData?.packageInfo?.package_id) return;
            var APiCurrency = currency;
            if (Object.keys(rates).length === 1) {
                APiCurrency = selectedData?.packageInfo?.currency;
            }
            try {
                const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/holiday-packages/checkout/currency`, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        model_id: selectedData?.packageInfo?.package_id,
                        type: "holiday-packages",
                        display_currency: APiCurrency,
                        model_currency: selectedData?.packageInfo?.currency,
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
    }, [currency, selectedData]);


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

    const getToday = () => {
        const date = new Date();
        date.setHours(0, 0, 0, 0);
        return date;
    };

    const addYears = (date, years) => {
        const next = new Date(date);
        next.setFullYear(next.getFullYear() + years);
        return next;
    };

    /** Prefer trip check-in for age rules; fall back to today. */
    const getTravelReferenceDate = () => {
        const checkIn =
            selectedData?.hotel?.hotelData?.checkIn ||
            packageConfig?.searchData?.dates?.checkIn ||
            packageConfig?.searchData?.hotel?.dates?.checkIn ||
            packageConfig?.searchData?.hotel?.dates?.check_in;
        if (checkIn) {
            const parsed = new Date(checkIn);
            if (!Number.isNaN(parsed.getTime())) {
                parsed.setHours(0, 0, 0, 0);
                return parsed;
            }
        }
        return getToday();
    };

    const getAgeInYears = (dob, referenceDate = getTravelReferenceDate()) => {
        const birth = dob instanceof Date ? dob : new Date(dob);
        if (Number.isNaN(birth.getTime())) return null;
        const ref = new Date(referenceDate);
        let age = ref.getFullYear() - birth.getFullYear();
        const monthDiff = ref.getMonth() - birth.getMonth();
        if (monthDiff < 0 || (monthDiff === 0 && ref.getDate() < birth.getDate())) {
            age -= 1;
        }
        return age;
    };

    const getDobBounds = (passengerType = 'adult') => {
        const reference = getTravelReferenceDate();
        const today = getToday();
        const type = String(passengerType || 'adult').toLowerCase();

        if (type === 'child') {
            // Age 1–17 on travel date (up to the day before turning 18)
            const minDate = addYears(reference, -18);
            minDate.setDate(minDate.getDate() + 1);
            const maxDateRaw = addYears(reference, -1);
            const maxDate = maxDateRaw > today ? today : maxDateRaw;
            return {
                minDate,
                maxDate,
                // Open near a typical child age (~8 years)
                defaultDate: addYears(reference, -8),
                message: 'Child age must be between 1 and 17 years',
            };
        }

        if (type.includes('infant')) {
            // Under 1 year on travel date
            const minDate = addYears(reference, -1);
            minDate.setDate(minDate.getDate() + 1);
            return {
                minDate,
                maxDate: today,
                defaultDate: addYears(reference, -0),
                message: 'Infant must be under 1 year old',
            };
        }

        // Adult 18+ — open calendar at the youngest allowed adult DOB (18 years ago)
        const maxDateRaw = addYears(reference, -18);
        const maxDate = maxDateRaw > today ? today : maxDateRaw;
        return {
            minDate: addYears(reference, -120),
            maxDate,
            defaultDate: maxDate,
            message: 'Adult must be 18 years or older',
        };
    };

    const fieldLabels = {
        title: 'Title',
        firstName: 'First name',
        lastName: 'Last name',
        email: 'Email',
        dob: 'Date of birth',
        gender: 'Gender',
        country: 'Country',
        phoneCode: 'Country code',
        phone: 'Phone number',
        passportNumber: 'Passport number',
    };

    const getFieldLabel = (name) => fieldLabels[name] || 'This field';

    const validateDobForType = (dob, passengerType = 'adult') => {
        if (dob == null || dob === '') return 'Date of birth is required';
        const birth = dob instanceof Date ? dob : new Date(dob);
        if (Number.isNaN(birth.getTime())) return 'Please enter a valid date of birth';

        const age = getAgeInYears(birth);
        if (age == null) return 'Please enter a valid date of birth';

        const type = String(passengerType || 'adult').toLowerCase();
        if (type === 'child') {
            if (age < 1 || age > 17) return 'Child age must be between 1 and 17 years';
            return '';
        }
        if (type.includes('infant')) {
            if (age >= 1) return 'Infant must be under 1 year old';
            return '';
        }
        if (age < 18) return 'Adult must be 18 years or older';
        return '';
    };

    const validateField = (name, value, isLeadPassenger = true, passengerData = null) => {
        const isEmpty =
            value == null ||
            value === '' ||
            (typeof value === 'string' && value.trim() === '');

        if (name === 'dob') {
            const type = isLeadPassenger ? 'adult' : (passengerData?.type || 'adult');
            if (isEmpty) return 'Date of birth is required';
            return validateDobForType(value, type);
        }

        if (name === 'phoneCode') {
            if (isEmpty) return 'Country code is required';
            return '';
        }

        if (name === 'phone') {
            if (isEmpty) return 'Phone number is required';
            const phoneCode = isLeadPassenger ? leadPassenger.phoneCode : passengerData?.phoneCode;
            const phone = isLeadPassenger ? leadPassenger.phone : passengerData?.phone;
            if (phoneCode && phone) {
                const phoneNumber = isValidPhoneNumber(`${phoneCode}${String(phone).replace(/\D/g, '')}`);
                if (!phoneNumber) {
                    return 'Please enter a valid phone number';
                }
            }
            return '';
        }

        if (isEmpty) {
            return `${getFieldLabel(name)} is required`;
        }

        if (name === 'email' && isLeadPassenger && !validateEmail(value)) {
            return 'Please enter a valid email address';
        }

        if (name === 'passportNumber' && value.length < 6) {
            return 'Passport number must be at least 6 characters';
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
            phoneCode: applied.phoneCode,
            phone: applied.phone,
        }));

        if (errors['lead_country'] || (applied.phoneCode && errors.lead_phoneCode)) {
            setErrors(prev => {
                const newErrors = { ...prev };
                delete newErrors['lead_country'];
                if (applied.phoneCode) delete newErrors.lead_phoneCode;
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

    const handleLeadPhoneCodeChange = (e) => {
        setLeadPassenger((prev) => ({ ...prev, phoneCode: e.target.value }));
        if (errors.lead_phoneCode || errors.lead_phone) {
            setErrors((prev) => {
                const newErrors = { ...prev };
                delete newErrors.lead_phoneCode;
                delete newErrors.lead_phone;
                return newErrors;
            });
        }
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
        }));

        if (errors.lead_phone || (resolved.phoneCode && errors.lead_phoneCode) || (resolved.country && errors.lead_country)) {
            setErrors(prev => {
                const newErrors = { ...prev };
                delete newErrors.lead_phone;
                if (resolved.phoneCode) delete newErrors.lead_phoneCode;
                if (resolved.country) delete newErrors.lead_country;
                return newErrors;
            });
        }
    };

    const handlePassengerChange = (id, field, value) => {
        // Only allow numbers for phone field
        let finalValue = value;
        if (field === 'phone') {
            finalValue = value.replace(/[^0-9]/g, '');
        } else if (field === 'firstName' || field === 'lastName') {
            // Only allow alphabets and spaces for name fields
            finalValue = value.replace(/[^a-zA-Z\s]/g, '');
        }

        setPassengers(prev => prev.map(p =>
            p.id === id ? { ...p, [field]: finalValue } : p
        ));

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

    const isPassengerFilled = (passenger) =>
        Boolean((passenger?.firstName || '').trim() || (passenger?.lastName || '').trim());

    const togglePassengerExpanded = (id) => {
        setExpandedPassengers((prev) => ({ ...prev, [id]: !prev[id] }));
    };

    const validateForm = () => {
        const newErrors = {};

        // Validate lead passenger
        const leadFields = ['title', 'firstName', 'lastName', 'email', 'dob', 'gender', 'country', 'phoneCode', 'phone'];
        leadFields.forEach(field => {
            const error = validateField(field, leadPassenger[field], true);
            if (error) {
                newErrors[`lead_${field}`] = error;
            }
        });

        // Co-travellers are required only when flight is included;
        // if a guest is partially filled without flight, still validate DOB age rules.
        passengers.forEach(passenger => {
            const shouldValidatePassenger = hasFlight || isPassengerFilled(passenger);
            if (!shouldValidatePassenger) return;

            const passengerFields = hasFlight
                ? ['title', 'firstName', 'lastName', 'gender', 'dob']
                : (passenger.dob ? ['dob'] : []);

            passengerFields.forEach(field => {
                const error = validateField(field, passenger[field], false, passenger);
                if (error) {
                    newErrors[`passenger_${passenger.id}_${field}`] = error;
                }
            });
        });

        const guestsForDuplicateCheck = hasFlight
            ? [leadPassenger, ...passengers]
            : [leadPassenger, ...passengers.filter(isPassengerFilled)];
        const duplicateIndices = findDuplicateNameIndices(guestsForDuplicateCheck);
        if (duplicateIndices.has(0)) {
            newErrors.lead_firstName = DUPLICATE_NAME_MESSAGE;
            newErrors.lead_lastName = DUPLICATE_NAME_MESSAGE;
        }
        guestsForDuplicateCheck.slice(1).forEach((passenger, offset) => {
            if (duplicateIndices.has(offset + 1)) {
                newErrors[`passenger_${passenger.id}_firstName`] = DUPLICATE_NAME_MESSAGE;
                newErrors[`passenger_${passenger.id}_lastName`] = DUPLICATE_NAME_MESSAGE;
            }
        });

        // Validate terms
        if (!termsAccepted) {
            newErrors['terms'] = 'You must accept the terms and conditions';
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!validateForm()) {
            return;
        }
        setLoaderError("");
        setLoading(true);
        setConfirmStatus("pending");
        await new Promise(resolve => setTimeout(resolve, 1500));
        setConfirmStatus("validate");
        const coTravellers = hasFlight ? passengers : passengers.filter(isPassengerFilled);
        const otherAdults = coTravellers.filter(item => item.type === 'adult');
        const otherChilds = coTravellers.filter(item => item.type === 'child');
        const otherInfants = coTravellers.filter(item => item.type === 'infant_without_seat');
        const services = [];
        if (packageConfig?.selectedServices?.hotel) services.push("stay");
        if (packageConfig?.selectedServices?.flight) services.push("flight");
        if (packageConfig?.selectedServices?.transfer) services.push("car");
        var Hotelprice = 0;
        var hotelCurrency = "";
        var Flightprice = 0;
        var flightCurrency = "";
        var Transferprice = 0;
        var transferCurrency = "";

        if (packagePricing?.hotelPrice) {
            const NewPrice = ConvertPrice(packagePricing.hotelPrice, packagePricing.hotelCurrency, currency, rates);
            Hotelprice = parseFloat(NewPrice.newprice);
            hotelCurrency = NewPrice.newcurrency;
        }
        if (packagePricing?.flightPrice) {
            const NewPrice = ConvertPrice(packagePricing.flightPrice, packagePricing.flightCurrency, currency, rates);
            Flightprice = parseFloat(NewPrice.newprice);
            flightCurrency = NewPrice.newcurrency;
        }
        if (packagePricing?.transferPrice) {
            const NewPrice = ConvertPrice(packagePricing.transferPrice, packagePricing.transferCurrency, currency, rates);
            Transferprice = parseFloat(NewPrice.newprice);
            transferCurrency = NewPrice.newcurrency;
        }
        const newroomlist = selectedData?.hotel?.hotelData?.rooms
            ?.filter(item =>
                selectedData?.hotel?.selectedRoom?.some(room => room?.roomId === item.id)
            )
            ?.flatMap(item =>
                item?.rates
                    ?.filter(rate =>
                        selectedData?.hotel?.selectedRoom?.some(
                            room => room?.ratekey === rate.rate_key
                        )
                    )
                    ?.map(rateItem => ({
                        rateKey: rateItem.rate_key,
                        quantity:
                            selectedData?.hotel?.selectedRoom?.find(
                                room => room?.ratekey === rateItem.rate_key
                            )?.qty || 1,
                        price: rateItem.price,
                        currency: rateItem.currency,
                        displayPrice: rateItem.price,
                        displayCurrency: rateItem.currency,
                        roomType: item.name,
                        boardName: rateItem.board_name,
                        adults: rateItem?.adults,
                        children: rateItem?.children,
                    }))
            );
        const domain = window.location.origin;
        const checkoutUrl = window.location;
        const request = {
            "package_id": selectedData?.packageInfo?.package_id,
            "package_context": {
                "package_id": selectedData?.packageInfo?.package_id,
                "services": services,
                "hotel": packageConfig?.selectedServices?.hotel
                    ? {
                        "id": selectedData?.hotel?.hotelData?.hotel_code,
                        "name": selectedData?.hotel?.hotelData?.hotel_name,
                        "city": selectedData?.hotel?.hotelData?.city,
                        "address": selectedData?.hotel?.hotelData?.address,
                        "checkIn": selectedData?.hotel?.hotelData?.checkIn,
                        "provider": selectedData?.hotel?.hotelData?.provider,
                        "checkOut": selectedData?.hotel?.hotelData?.checkOut,
                        "currency": hotelCurrency,
                    }
                    : null,
                "flight": packageConfig?.selectedServices?.flight
                    ? selectedData?.flight || null
                    : null,
                "transfer": packageConfig?.selectedServices?.transfer
                    ? selectedData?.transfer || null
                    : null,
                "searchData": {
                    "leavingFrom": {
                        "city": packageConfig?.selectedServices.flight ? packageConfig?.searchData?.flight?.from : packageConfig?.searchData?.hotel?.location,
                        "countryCode": packageConfig?.selectedServices.flight ? packageConfig?.searchData?.flight?.fromLocation?.countryCode : packageConfig?.searchData?.hotel?.countryCode,
                        "airportCode": packageConfig?.searchData?.flight?.from,
                        "location": packageConfig?.searchData?.flight?.fromLocation?.airportName,
                        "latitude": packageConfig?.searchData?.flight?.fromLocation?.lat,
                        "longitude": packageConfig?.searchData?.flight?.fromLocation?.lng,


                    },
                    "goingTo": {
                        "city": packageConfig?.selectedServices.flight ? packageConfig?.searchData?.flight?.to : packageConfig?.searchData?.hotel?.location,
                        "countryCode": packageConfig?.selectedServices.flight ? packageConfig?.searchData?.flight?.toLocation?.countryCode : packageConfig?.searchData?.hotel?.countryCode,
                        "airportCode": packageConfig?.searchData?.flight?.to,
                        "location": packageConfig?.searchData?.flight?.toLocation?.airportName,
                        "latitude": packageConfig?.searchData?.flight?.toLocation?.lat,
                        "longitude": packageConfig?.searchData?.flight?.toLocation?.lng,
                    },
                    "hotelDestination": {
                        "city": packageConfig?.searchData?.hotel?.city ?? packageConfig?.searchData?.flight?.toLocation?.city,
                        "countryCode": packageConfig?.searchData?.hotel?.countryCode ?? packageConfig?.searchData?.flight?.toLocation?.countryCode,
                        "location": packageConfig?.searchData?.hotel?.location ?? packageConfig?.searchData?.flight?.toLocation?.formattedAddress,
                        "latitude": packageConfig?.searchData?.hotel?.lat ?? packageConfig?.searchData?.flight?.toLocation?.lat,
                        "longitude": packageConfig?.searchData?.hotel?.lng ?? packageConfig?.searchData?.flight?.toLocation?.lng
                    },
                    "hotelDestinationLabel": packageConfig?.searchData?.hotel?.location ?? packageConfig?.searchData?.flight?.toLocation?.formattedAddress,
                    "dates": {
                        "checkIn": packageConfig?.searchData?.dates?.checkIn,
                        "checkOut": packageConfig?.searchData?.dates?.checkOut
                    },
                    "stayDates": {
                        "checkIn": selectedData?.hotel?.hotelData?.checkIn
                            || packageConfig?.searchData?.hotel?.dates?.checkIn
                            || packageConfig?.searchData?.hotel?.dates?.check_in
                            || packageConfig?.searchData?.dates?.checkIn,
                        "checkOut": selectedData?.hotel?.hotelData?.checkOut
                            || packageConfig?.searchData?.hotel?.dates?.checkOut
                            || packageConfig?.searchData?.hotel?.dates?.check_out
                            || packageConfig?.searchData?.dates?.checkOut
                    },
                    "travelers": (() => {
                        const guests = packageConfig?.searchData?.totalGuests || {};
                        const adultCount = Number(guests.adults) || 1;
                        const childCount = Number(guests.children) || 0;
                        const infantCount = Number(guests.infants) || 0;
                        // Prefer totalGuests so flight+transfer (no stay) is not validated
                        // against the default hotel rooms occupancy (2 adults).
                        const roomsFromGuests = [{
                            adults: adultCount,
                            children: childCount,
                            childrenAges: [],
                        }];
                        if (packageConfig?.selectedServices?.hotel) {
                            return {
                                rooms: packageConfig?.searchData?.rooms?.length
                                    ? packageConfig.searchData.rooms
                                    : roomsFromGuests,
                            };
                        }
                        return {
                            simple: {
                                adults: adultCount,
                                children: childCount,
                                childrenAges: [],
                                infantsLap: infantCount,
                                infantAgesLap: [],
                                infantsSeat: 0,
                                infantAgesSeat: [],
                            },
                            rooms: roomsFromGuests,
                        };
                    })(),
                    "economyClass": packageConfig?.searchData?.flight?.cabinClassName,
                    "transferPickup": {
                        "city": selectedData?.transfer?.searchParams?.pickupLocation,
                        "countryCode": packageConfig?.searchData?.flight?.toLocation?.countryCode,
                        "location": selectedData?.transfer?.searchParams?.pickupLocation + ' ' + selectedData?.transfer?.searchParams?.fromCountry,
                        "latitude": selectedData?.transfer?.searchParams?.fromLat,
                        "longitude": selectedData?.transfer?.searchParams?.fromLng,
                        "airportCode": packageConfig?.searchData?.flight?.toLocation?.airportCode
                    },
                    "transferDropoff": {
                        "city": selectedData?.transfer?.searchParams?.pickupLocation,
                        "countryCode": packageConfig?.searchData?.flight?.toLocation?.countryCode,
                        "location": selectedData?.transfer?.searchParams?.pickupLocation + ' ' + selectedData?.transfer?.searchParams?.fromCountry,
                        "latitude": selectedData?.transfer?.searchParams?.fromLat,
                        "longitude": selectedData?.transfer?.searchParams?.fromLng,
                        "airportCode": packageConfig?.searchData?.flight?.toLocation?.airportCode
                    },
                    "transferDates": {
                        "checkIn": packageConfig?.searchData?.transfer?.dates?.pickup
                            || packageConfig?.searchData?.transfer?.dates?.check_in
                            || packageConfig?.searchData?.dates?.checkIn,
                        "checkOut": packageConfig?.searchData?.transfer?.dates?.dropoff
                            || packageConfig?.searchData?.transfer?.dates?.check_out
                            || packageConfig?.searchData?.dates?.checkOut
                    },
                    "currency": Selectedcurrency
                },
                "selectedHotelRooms": packageConfig?.selectedServices?.hotel
                    ? (newroomlist || [])
                    : null,
                "isFromPackageFlow": true,
                "pricing": {
                    "hotel_price": Hotelprice,
                    "flight_price": Flightprice,
                    "transfer_price": Transferprice,
                    "total_price": calculatedTotal,
                    "currency": Selectedcurrency
                },
                "selectedCurrency": Selectedcurrency
            },
            "lead_person": {
                "title": leadPassenger.title,
                "firstName": leadPassenger.firstName,
                "lastName": leadPassenger.lastName,
                "email": leadPassenger.email,
                "dob": leadPassenger.dob,
                "gender": leadPassenger.gender,
                "country": leadPassenger.country,
                "phoneCode": leadPassenger.phoneCode,
                "phone": leadPassenger.phone
            },
            "other_passengers": {
                "additional_adults": otherAdults,
                "children_details": otherChilds,
                "infants_details": otherInfants
            },
            "booking_source": "website",
            "type": "confirm",
            "booking_type": 1,
            "contact_id": null,
            "success_url": `${domain}/holiday-packages/${selectedData?.packageInfo?.package_id}`,
            "cancel_url": `${checkoutUrl}`,
            "currency_uuid": currencyKey,
            "markup": {
                "enabled": false,
                "type": null,
                "value": 0,
                "amount": 0,
                "price_after_markup": calculatedTotal
            },
        };
        try {
            const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/holiday-packages/booking/confirm`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(request),
            });
            const data = await response.json();
            if (data?.Success) {
                localStorage.setItem('lead_details_fill', JSON.stringify(leadPassenger));
                await new Promise(resolve => setTimeout(resolve, 800));
                setConfirmStatus("payment");
                const checkoutUrl = data?.Content?.checkout_url;
                // Keep loader open until Stripe page takes over
                if (checkoutUrl) {
                    window.location.assign(checkoutUrl);
                } else {
                    setConfirmStatus("error");
                    setLoaderError("Payment link missing. Please try again.");
                    setTimeout(() => setLoading(false), 1000);
                }
            } else {
                setConfirmStatus("error");
                setLoaderError(data?.Description || "Booking failed. Please try again.");
                setTimeout(() => {
                    setLoading(false);
                    notifications.show({
                        title: data?.Title || 'Error',
                        message: data?.Description || "Booking failed. Please try again.",
                        autoClose: 3500,
                        color: 'red'
                    });
                }, 1000);
            }
        } catch (error) {
            setConfirmStatus('error');
            setLoaderError('Something went wrong. Please try again.');
            setTimeout(() => {
                setLoading(false);
                notifications.show({
                    title: 'Error',
                    message: 'Something went wrong. Please try again.',
                    autoClose: 3500,
                    color: 'red'
                });
            }, 1000);
        }
    };

    const handleLoaderComplete = () => {
    };

    return (
        <div className={styles.formWrapper}>
            <LeadDetail setFormData={setLeadPassenger} module="flight" />
            {loading && (
                <PackageBookingLoader
                    errorMessage={loaderError}
                    showLoader={loading}
                    onComplete={handleLoaderComplete}
                    confirmStatus={confirmStatus}
                    componentName="Package"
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
                        <label htmlFor="leadTitle" className={styles.guestLabel}>
                            Title <span className={styles.required}>*</span>
                        </label>
                        <select
                            id="leadTitle"
                            value={leadPassenger.title}
                            onChange={(e) => handleLeadPassengerChange('title', e.target.value)}
                            className={`${styles.guestInput} ${styles.guestSelect} ${errors.lead_title ? styles.inputError : ''}`}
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
                            className={`${styles.guestInput} ${errors.lead_firstName ? styles.inputError : ''}`}
                            placeholder="First name"
                            autoComplete="off"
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
                            className={`${styles.guestInput} ${errors.lead_lastName ? styles.inputError : ''}`}
                            placeholder="Last name"
                            autoComplete="off"
                        />
                        {errors.lead_lastName && <p className={styles.errorText}>{errors.lead_lastName}</p>}
                    </div>
                </div>

                <div className={styles.dobGenderRow}>
                    <div className={styles.fieldGroup}>
                        <label htmlFor="leadDob" className={styles.guestLabel}>
                            Date of birth <span className={styles.required}>*</span>
                        </label>
                        <DatePickerInput
                            minDate={getDobBounds('adult').minDate}
                            maxDate={getDobBounds('adult').maxDate}
                            defaultDate={leadPassenger.dob || getDobBounds('adult').defaultDate}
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
                        <span className={styles.guestLabel}>
                            Gender <span className={styles.required}>*</span>
                        </span>
                        <div className={styles.genderRow}>
                            <label className={`${styles.genderOption} ${leadPassenger.gender === 'male' ? styles.genderOptionActive : ''}`}>
                                <input
                                    type="radio"
                                    name="leadGender"
                                    value="male"
                                    checked={leadPassenger.gender === 'male'}
                                    onChange={(e) => handleLeadPassengerChange('gender', e.target.value)}
                                />
                                Male
                            </label>
                            <label className={`${styles.genderOption} ${leadPassenger.gender === 'female' ? styles.genderOptionActive : ''}`}>
                                <input
                                    type="radio"
                                    name="leadGender"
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
                            className={`${styles.guestInput} ${errors.lead_email ? styles.inputError : ''}`}
                            placeholder="you@example.com"
                            autoComplete="off"
                        />
                        {errors.lead_email && <p className={styles.errorText}>{errors.lead_email}</p>}
                    </div>

                    <div className={styles.fieldGroup}>
                        <label htmlFor="leadPhone" className={styles.guestLabel}>
                            Mobile number <span className={styles.required}>*</span>
                        </label>
                        <div className={styles.mobileRow}>
                            <div className={styles.mobileField}>
                                <select
                                    className={`${styles.dialCode} ${errors.lead_phoneCode ? styles.inputError : ''}`}
                                    value={leadPassenger.phoneCode || ''}
                                    onChange={handleLeadPhoneCodeChange}
                                    aria-label="Country calling code"
                                    aria-invalid={Boolean(errors.lead_phoneCode)}
                                >
                                    <option value="">+__</option>
                                    {dialCodeOptions.map((code) => (
                                        <option key={code} value={code}>{code}</option>
                                    ))}
                                </select>
                                {errors.lead_phoneCode && <p className={styles.errorText}>{errors.lead_phoneCode}</p>}
                            </div>
                            <div className={styles.mobileField}>
                                <input
                                    type="tel"
                                    id="leadPhone"
                                    name="phone"
                                    value={leadPassenger.phone}
                                    onChange={(e) => handleLeadPhoneChange(e.target.value)}
                                    className={`${styles.guestInput} ${styles.mobileInput} ${errors.lead_phone ? styles.inputError : ''}`}
                                    placeholder="7700 900123"
                                    autoComplete="tel"
                                    inputMode="tel"
                                    aria-invalid={Boolean(errors.lead_phone)}
                                />
                                {errors.lead_phone && <p className={styles.errorText}>{errors.lead_phone}</p>}
                            </div>
                        </div>
                    </div>
                </div>

                <div className={styles.countryRow}>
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

                <p className={styles.contactNote}>
                    This information will be used for booking confirmations and communications.
                    Ensure the name matches travel documents.
                </p>
            </div>

            {passengers.length > 0 && (
                <div className={styles.otherCard}>
                    <div className={styles.otherHeader}>
                        <div className={styles.otherTitleWrap}>
                            <HiOutlineUsers className={styles.guestCardIcon} aria-hidden="true" />
                            <h2 className={styles.guestCardTitle}>Other travellers</h2>
                            <span className={hasFlight ? styles.requiredBadge : styles.optionalBadge}>
                                {hasFlight ? 'Required' : 'Optional'}
                            </span>
                        </div>
                    </div>
                    <p className={styles.otherEmpty}>
                        {hasFlight
                            ? 'Additional passengers on this trip'
                            : 'Optional — add details if available'}
                    </p>

                    {passengers.map((passenger, index) => {
                        const isExpanded = hasFlight || !!expandedPassengers[passenger.id];
                        const HeadTag = hasFlight ? 'div' : 'button';
                        return (
                            <div key={passenger.id} className={styles.otherGuestRow}>
                                <div className={styles.otherGuestIndex}>
                                    <span>{index + 2}</span>
                                    <em>{getPassengerTypeLabel(passenger.type)}</em>
                                </div>
                                <div className={styles.otherGuestFields}>
                                    <HeadTag
                                        type={hasFlight ? undefined : 'button'}
                                        className={styles.passengerHead}
                                        onClick={hasFlight ? undefined : () => togglePassengerExpanded(passenger.id)}
                                        aria-expanded={hasFlight ? undefined : isExpanded}
                                    >
                                        <h3 className={styles.passengerName}>Passenger {index + 2}</h3>
                                        {!hasFlight && (
                                            <span className={`${styles.chevron} ${isExpanded ? styles.chevronOpen : ''}`}>
                                                <FaChevronDown />
                                            </span>
                                        )}
                                    </HeadTag>

                                    {isExpanded && (
                                        <>
                                            <div className={styles.otherNameGrid}>
                                                <div className={styles.fieldGroup}>
                                                    <label className={styles.guestLabel} htmlFor={`other-title-${passenger.id}`}>
                                                        Title {hasFlight && <span className={styles.required}>*</span>}
                                                    </label>
                                                    <select
                                                        id={`other-title-${passenger.id}`}
                                                        value={passenger.title}
                                                        onChange={(e) => handlePassengerChange(passenger.id, 'title', e.target.value)}
                                                        className={`${styles.guestInput} ${styles.guestSelect} ${errors[`passenger_${passenger.id}_title`] ? styles.inputError : ''}`}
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
                                                        First name {hasFlight && <span className={styles.required}>*</span>}
                                                    </label>
                                                    <input
                                                        type="text"
                                                        value={passenger.firstName}
                                                        onChange={(e) => handlePassengerChange(passenger.id, 'firstName', e.target.value)}
                                                        placeholder="First name"
                                                        className={`${styles.guestInput} ${errors[`passenger_${passenger.id}_firstName`] ? styles.inputError : ''}`}
                                                    />
                                                    {errors[`passenger_${passenger.id}_firstName`] && (
                                                        <p className={styles.errorText}>{errors[`passenger_${passenger.id}_firstName`]}</p>
                                                    )}
                                                </div>
                                                <div className={styles.fieldGroup}>
                                                    <label className={styles.guestLabel}>
                                                        Last name {hasFlight && <span className={styles.required}>*</span>}
                                                    </label>
                                                    <input
                                                        type="text"
                                                        value={passenger.lastName}
                                                        onChange={(e) => handlePassengerChange(passenger.id, 'lastName', e.target.value)}
                                                        placeholder="Last name"
                                                        className={`${styles.guestInput} ${errors[`passenger_${passenger.id}_lastName`] ? styles.inputError : ''}`}
                                                    />
                                                    {errors[`passenger_${passenger.id}_lastName`] && (
                                                        <p className={styles.errorText}>{errors[`passenger_${passenger.id}_lastName`]}</p>
                                                    )}
                                                </div>
                                            </div>

                                            <div className={styles.dobGenderRow}>
                                                <div className={styles.fieldGroup}>
                                                    <label className={styles.guestLabel}>
                                                        Date of birth {hasFlight && <span className={styles.required}>*</span>}
                                                    </label>
                                                    <DatePickerInput
                                                        minDate={getDobBounds(passenger.type).minDate}
                                                        maxDate={getDobBounds(passenger.type).maxDate}
                                                        defaultDate={
                                                            passenger.dob ||
                                                            getDobBounds(passenger.type).defaultDate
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
                                                    <span className={styles.guestLabel}>
                                                        Gender {hasFlight && <span className={styles.required}>*</span>}
                                                    </span>
                                                    <div className={styles.genderRow}>
                                                        <label className={`${styles.genderOption} ${passenger.gender === 'male' ? styles.genderOptionActive : ''}`}>
                                                            <input
                                                                type="radio"
                                                                name={`gender_${passenger.id}`}
                                                                value="male"
                                                                checked={passenger.gender === 'male'}
                                                                onChange={(e) => handlePassengerChange(passenger.id, 'gender', e.target.value)}
                                                            />
                                                            Male
                                                        </label>
                                                        <label className={`${styles.genderOption} ${passenger.gender === 'female' ? styles.genderOptionActive : ''}`}>
                                                            <input
                                                                type="radio"
                                                                name={`gender_${passenger.id}`}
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
                                            </div>
                                        </>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {hasFlight && (
                <div className={styles.otherCard}>
                    <div className={styles.otherHeader}>
                        <div className={styles.otherTitleWrap}>
                            <FaInfoCircle className={styles.guestCardIcon} aria-hidden="true" />
                            <h2 className={styles.guestCardTitle}>Flight information</h2>
                        </div>
                    </div>
                    <ul className={styles.infoList}>
                        <li>As a guide, arrive at least 3 hours before international flights.</li>
                        <li>A valid passport and visa (if required) must be shown at check-in.</li>
                        <li>Check-in closes 60 minutes before departure.</li>
                        <li>Baggage allowance is subject to the airline’s terms and conditions.</li>
                        <li>Flight times may change. Please reconfirm with the airline 24 hours before departure.</li>
                    </ul>
                </div>
            )}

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
                        aria-invalid={Boolean(errors.terms)}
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

            {/* {Object.keys(errors).length > 0 && (
                <p className={styles.formAlert} role="alert">
                    Please fill all the details
                </p>
            )} */}

            <div className={`${styles.footerActions} ${onBack ? '' : styles.footerActionsSingle}`}>
                {onBack && (
                    <button type="button" onClick={onBack} className={styles.backBtn}>
                        <FaArrowLeft aria-hidden="true" />
                        Back
                    </button>
                )}
                <button onClick={handleSubmit} type="button" className={styles.submitBtn} disabled={loading}>
                    Confirm Booking
                    {!loading && <FaArrowRight aria-hidden="true" />}
                </button>
            </div>
        </div>
    )
}
