"use client";
import React, { useEffect, useState, useCallback } from "react";
import { DateTimePicker } from "@mantine/dates";
import { Popover } from "@mantine/core";
import "@mantine/dates/styles.css";
import { notifications } from "@mantine/notifications";
import { useRouter } from "next/navigation";
import moment from "moment";
import { FaCalendarAlt, FaUsers, FaMinus, FaPlus } from "react-icons/fa";
import { FiSearch } from "react-icons/fi";
import { HiOutlineClock, HiOutlineUser } from "react-icons/hi2";
import TransferLocationSelector from './TransferLocationSelector';
import MobileDateSheet from './MobileDateSheet';
import { usePathname , useSearchParams } from "next/navigation";
import { useHolidayPackageStore } from '@/components/Store/HolidayPackageStore';
import '@/components/Transfer/Listing/TransferModifySearch.css';

const toPackageTransferLoc = (loc) => ({
    location: loc?.name || loc?.city || '',
    lat: loc?.lat ?? null,
    lng: loc?.lng ?? null,
    city: loc?.city || loc?.name || '',
    country: loc?.country || '',
    code: loc?.code || '',
});

const emptyLocation = {
    id: "",
    name: "",
    lat: null,
    lng: null,
    city: "",
    country: ""
};

const parseCoord = (value) => {
    const n = typeof value === 'function' ? value() : Number(value);
    return Number.isFinite(n) ? n : null;
};

const hasValidCoords = (loc) =>
    parseCoord(loc?.lat) != null && parseCoord(loc?.lng) != null;

const defaultPassengerState = {
    adults: 1,
    children: 0,
    infants: 0,
};

function getPassengerLabel(adults, children, infants) {
    const parts = [];
    const a = Number(adults) || 0;
    const c = Number(children) || 0;
    const i = Number(infants) || 0;
    if (a > 0) parts.push(`${a} Adult${a !== 1 ? 's' : ''}`);
    if (c > 0) parts.push(`${c} Child${c !== 1 ? 'ren' : ''}`);
    if (i > 0) parts.push(`${i} Infant${i !== 1 ? 's' : ''}`);
    return parts.length ? parts.join(', ') : 'Select passengers';
}

export default function TransferSearch({ onSearch, isModify = false, modifyBar = false }) {
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const { isActive, updateServiceSearchData } = useHolidayPackageStore();
    const [breakPoint, setBreakPoint] = useState(false);
    const [isMobile, setIsMobile] = useState(false);
    const [isLoadingDetail, setIsLoadingDetail] = useState(false);
    const [popoverOpened, setPopoverOpened] = useState(false);
    const [mobileDateField, setMobileDateField] = useState(null); // 'pickup' | 'dropoff' | null
    const mobileMinDateToday = React.useMemo(() => {
        const d = new Date();
        d.setHours(0, 0, 0, 0);
        return d;
    }, []);
    const [formData, setFormData] = useState({
        tripType: "one-way",
        from: { ...emptyLocation },
        to: { ...emptyLocation },
        pickupDateTime: null,
        dropoffDateTime: null,
        ...defaultPassengerState,
    });

    useEffect(() => {
        setBreakPoint(window.innerWidth <= 500);
        setIsMobile(window.innerWidth <= 768);

        const handleResize = () => {
            setBreakPoint(window.innerWidth <= 500);
            setIsMobile(window.innerWidth <= 768);
        };

        if (pathname === '/transfers') {
            const transferType = searchParams.get('transferType');
            const pickupLatitude = searchParams.get('pickupLatitude') || searchParams.get('fromLat');
            const pickupLongitude = searchParams.get('pickupLongitude') || searchParams.get('fromLng');
            const pickupLocation = searchParams.get('pickupLocation');
            const fromCountry = searchParams.get('fromCountry');
            const dropoffLatitude = searchParams.get('dropoffLatitude') || searchParams.get('toLat');
            const dropoffLongitude = searchParams.get('dropoffLongitude') || searchParams.get('toLng');
            const dropoffLocation = searchParams.get('dropoffLocation');
            const toCountry = searchParams.get('toCountry');
            const pickupDate = searchParams.get('pickupDate');
            const pickupTime = searchParams.get('pickupTime');
            const dropoffDate = searchParams.get('dropoffDate');
            const dropoffTime = searchParams.get('dropoffTime');
            const passengers = searchParams.get('passengers');
            const adultsParam = searchParams.get('adults');
            const childrenParam = searchParams.get('children');
            const infantsParam = searchParams.get('infants');

            if (transferType || pickupLatitude || dropoffLatitude || pickupDate) {
                const adults = adultsParam != null
                    ? Math.max(1, Number(adultsParam) || 1)
                    : Math.max(1, Number(passengers) || 1);
                setFormData({
                    tripType: transferType || "one-way",
                    from: {
                        id: "",
                        name: pickupLocation || "",
                        lat: pickupLatitude ? parseFloat(pickupLatitude) : null,
                        lng: pickupLongitude ? parseFloat(pickupLongitude) : null,
                        city: pickupLocation || "",
                        country: fromCountry || ""
                    },
                    to: {
                        id: "",
                        name: dropoffLocation || "",
                        lat: dropoffLatitude ? parseFloat(dropoffLatitude) : null,
                        lng: dropoffLongitude ? parseFloat(dropoffLongitude) : null,
                        city: dropoffLocation || "",
                        country: toCountry || ""
                    },
                    pickupDateTime: pickupDate && pickupTime ? moment(`${pickupDate} ${pickupTime}`, ['YYYY-MM-DD HH:mm:ss', 'YYYY-MM-DD HH:mm']).toDate() : null,
                    dropoffDateTime: dropoffDate && dropoffTime ? moment(`${dropoffDate} ${dropoffTime}`, ['YYYY-MM-DD HH:mm:ss', 'YYYY-MM-DD HH:mm']).toDate() : null,
                    adults,
                    children: Math.max(0, Number(childrenParam) || 0),
                    infants: Math.max(0, Number(infantsParam) || 0),
                });
            } else {
                setFormData({
                    tripType: "one-way",
                    from: { ...emptyLocation },
                    to: { ...emptyLocation },
                    pickupDateTime: null,
                    dropoffDateTime: null,
                    ...defaultPassengerState,
                });
            }
        }
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, [pathname, searchParams]);

    const handleChange = (field, value) => {
        setFormData((prev) => {
            const next = { ...prev, [field]: value };
            // Pickup change invalidates return datetime
            if (field === 'pickupDateTime') {
                next.dropoffDateTime = null;
            }
            // One-way has no return — clear leftover return datetime from Return / All-Round
            if (field === 'tripType' && value === 'one-way') {
                next.dropoffDateTime = null;
            }
            return next;
        });
    };

    const handleCountChange = (type, increment) => {
        setFormData((prev) => {
            const next = { ...prev };
            if (type === 'adults') {
                next.adults = increment
                    ? Math.min(30, prev.adults + 1)
                    : Math.max(1, prev.adults - 1);
            } else if (type === 'children') {
                next.children = increment
                    ? Math.min(30, prev.children + 1)
                    : Math.max(0, prev.children - 1);
            } else if (type === 'infants') {
                next.infants = increment
                    ? Math.min(30, prev.infants + 1)
                    : Math.max(0, prev.infants - 1);
            }
            return next;
        });
    };

    // Name-only updates must clear coords so a prior place's lat/lng are never reused
    const handleFromLocationChange = (e) => {
        const name = e.target.value;
        setFormData((prev) => ({
            ...prev,
            from: {
                ...emptyLocation,
                name,
            }
        }));
    };

    const handleToLocationChange = (e) => {
        const name = e.target.value;
        setFormData((prev) => ({
            ...prev,
            to: {
                ...emptyLocation,
                name,
            }
        }));
    };

    const handleFromPlaceSelected = useCallback((place) => {
        if (!place.geometry) {
            console.error('No geometry in place object');
            return;
        }

        const lat = parseCoord(place.geometry?.location?.lat);
        const lng = parseCoord(place.geometry?.location?.lng);
        if (lat == null || lng == null) {
            console.error('Invalid coordinates in place object');
            notifications.show({
                title: 'Location Error',
                message: 'Could not get coordinates for this pickup location. Please select again.',
                color: 'red',
            });
            return;
        }

        const placeId = place.place_id;
        const placeName = place.displayName || place.formatted_address || place.name;

        let city = "";
        let country = "";

        if (place.address_components) {
            place.address_components.forEach(component => {
                if (component.types.includes('locality')) {
                    city = component.long_name;
                } else if (component.types.includes('postal_town')) {
                    city = component.long_name;
                }
                if (component.types.includes('country')) {
                    country = component.long_name;
                }
            });
        }

        setFormData((prev) => ({
            ...prev,
            from: {
                id: placeId,
                name: placeName,
                lat,
                lng,
                city,
                country,
            },
        }));
    }, []);

    const handleToPlaceSelected = useCallback((place) => {
        if (!place.geometry) {
            console.error('No geometry in place object');
            return;
        }

        const lat = parseCoord(place.geometry?.location?.lat);
        const lng = parseCoord(place.geometry?.location?.lng);
        if (lat == null || lng == null) {
            console.error('Invalid coordinates in place object');
            notifications.show({
                title: 'Location Error',
                message: 'Could not get coordinates for this drop-off location. Please select again.',
                color: 'red',
            });
            return;
        }

        const placeId = place.place_id;
        const placeName = place.displayName || place.formatted_address || place.name;

        let city = "";
        let country = "";

        if (place.address_components) {
            place.address_components.forEach(component => {
                if (component.types.includes('locality')) {
                    city = component.long_name;
                } else if (component.types.includes('postal_town')) {
                    city = component.long_name;
                }
                if (component.types.includes('country')) {
                    country = component.long_name;
                }
            });
        }

        setFormData((prev) => ({
            ...prev,
            to: {
                id: placeId,
                name: placeName,
                lat,
                lng,
                city,
                country,
            },
        }));
    }, []);

    const validateForm = () => {
        if (!formData.from.name) {
            notifications.show({
                title: 'Validation Error',
                message: 'Please select a pickup location',
                color: 'red',
            });
            return false;
        }

        if (!hasValidCoords(formData.from)) {
            notifications.show({
                title: 'Validation Error',
                message: isLoadingDetail
                    ? 'Please wait while we load the pickup location details'
                    : 'Please select a pickup location from the list so we can get its coordinates',
                color: 'red',
            });
            return false;
        }

        // Drop-off is required for one-way / return; optional for all-round (but if set, must have coords)
        if (!formData.to.name && formData.tripType !== 'all-round') {
            notifications.show({
                title: 'Validation Error',
                message: 'Please select a drop-off location',
                color: 'red',
            });
            return false;
        }

        if (
            (formData.tripType !== 'all-round' || formData.to.name) &&
            !hasValidCoords(formData.to)
        ) {
            notifications.show({
                title: 'Validation Error',
                message: isLoadingDetail
                    ? 'Please wait while we load the drop-off location details'
                    : 'Please select a drop-off location from the list so we can get its coordinates',
                color: 'red',
            });
            return false;
        }

        if (!formData.pickupDateTime) {
            notifications.show({
                title: 'Validation Error',
                message: 'Please select pickup date and time',
                color: 'red',
            });
            return false;
        }

        if (formData.tripType === 'return' && !formData.dropoffDateTime) {
            notifications.show({
                title: 'Validation Error',
                message: 'Please select return date and time for return trip',
                color: 'red',
            });
            return false;
        }

        if (!formData.adults || Number(formData.adults) < 1) {
            notifications.show({
                title: 'Validation Error',
                message: 'Please select at least 1 adult',
                color: 'red',
            });
            return false;
        }

        const now = new Date();
        if (formData.pickupDateTime < now) {
            notifications.show({
                title: 'Validation Error',
                message: 'Pickup date and time cannot be in the past',
                color: 'red',
            });
            return false;
        }

        if (formData.tripType === 'return' && formData.dropoffDateTime) {
            if (formData.dropoffDateTime <= formData.pickupDateTime) {
                notifications.show({
                    title: 'Validation Error',
                    message: 'Return date and time must be after pickup date and time',
                    color: 'red',
                });
                return false;
            }
        }

        return true;
    };

    const handleSearch = () => {
        if (!validateForm()) {
            return;
        }

        const adults = Number(formData.adults) || 1;
        const children = Number(formData.children) || 0;
        const infants = Number(formData.infants) || 0;
        const totalPassengers = adults + children + infants;

        const fromLat = parseCoord(formData.from.lat);
        const fromLng = parseCoord(formData.from.lng);
        const toLat = parseCoord(formData.to.lat);
        const toLng = parseCoord(formData.to.lng);

        const queryParams = new URLSearchParams();
        queryParams.append('transferType', formData.tripType);
        queryParams.append('pickupLatitude', String(fromLat));
        queryParams.append('pickupLongitude', String(fromLng));
        queryParams.append('pickupLocation', formData.from.name);
        if (formData.from.country) {
            queryParams.append('fromCountry', formData.from.country);
        }
        // Include drop-off for all-round when user selected one (so it persists after search)
        const includeDropoff =
            formData.tripType !== 'all-round' ||
            (Boolean(formData.to.name) && toLat != null && toLng != null);

        if (includeDropoff) {
            queryParams.append('dropoffLatitude', String(toLat));
            queryParams.append('dropoffLongitude', String(toLng));
            queryParams.append('dropoffLocation', formData.to.name || '');
            if (formData.to.country) {
                queryParams.append('toCountry', formData.to.country);
            }
        }
        queryParams.append('pickupDate', moment(formData.pickupDateTime).format('YYYY-MM-DD'));
        queryParams.append('pickupTime', moment(formData.pickupDateTime).format('HH:mm'));
        if (formData.dropoffDateTime) {
            queryParams.append('dropoffDate', moment(formData.dropoffDateTime).format('YYYY-MM-DD'));
            queryParams.append('dropoffTime', moment(formData.dropoffDateTime).format('HH:mm'));
        }
        queryParams.append('adults', String(adults));
        queryParams.append('children', String(children));
        queryParams.append('infants', String(infants));
        queryParams.append('passengers', String(totalPassengers));
        // Force re-search even when criteria are unchanged (same as hotels/flights)
        queryParams.set('r', String(Date.now()));

        const isPackageContext =
            searchParams.get('packageMode') === 'true' ||
            searchParams.get('edit') === 'true';

        if (isPackageContext) {
            if (searchParams.get('packageMode') === 'true' || isActive) {
                queryParams.set('packageMode', 'true');
            }
            if (searchParams.get('edit') === 'true') {
                queryParams.set('edit', 'true');
            }

            const pickupDate = moment(formData.pickupDateTime).format('YYYY-MM-DD');
            const dropoffDate = formData.dropoffDateTime
                ? moment(formData.dropoffDateTime).format('YYYY-MM-DD')
                : pickupDate;

            updateServiceSearchData(
                'transfer',
                {
                    pickup: toPackageTransferLoc(formData.from),
                    dropoff: toPackageTransferLoc(formData.to),
                    sameAsPickup: false,
                    dates: {
                        pickup: pickupDate,
                        dropoff: dropoffDate,
                        check_in: pickupDate,
                        check_out: dropoffDate,
                    },
                    totalGuests: {
                        adults,
                        children,
                        infants,
                    },
                }
            );
        }

        if (onSearch) onSearch();
        router.push(`/transfers?${queryParams.toString()}`);
    };

    const passengerLabel = getPassengerLabel(formData.adults, formData.children, formData.infants);
    const pickupDateLabel = formData.pickupDateTime
        ? moment(formData.pickupDateTime).format('ddd DD MMM · hh:mm A')
        : 'Select date and time';
    const returnDateLabel = formData.dropoffDateTime
        ? moment(formData.dropoffDateTime).format('ddd DD MMM · hh:mm A')
        : 'Select return date';
    const modifyPassengerLabel = (() => {
        const parts = [];
        if (formData.adults > 0) parts.push(`${formData.adults} adult${formData.adults !== 1 ? 's' : ''}`);
        if (formData.children > 0) parts.push(`${formData.children} child${formData.children !== 1 ? 'ren' : ''}`);
        if (formData.infants > 0) parts.push(`${formData.infants} infant${formData.infants !== 1 ? 's' : ''}`);
        return parts.length ? parts.join(', ') : 'Select passengers';
    })();

    const travelersPopoverContent = (
        <div className="p-2" style={{ minWidth: 260 }}>
            <div className="e484bb5b7a mt-2">
                <div className="c5aae0350e">
                    <label className="small mb-0 fw-semibold">Adults</label>
                    <div className="text-muted" style={{ fontSize: '0.75rem' }}>Age 12+</div>
                </div>
                <div className="e301a14002">
                    <div className="e301a14002">
                        <button type="button" onClick={() => handleCountChange('adults', false)} className="adult-modal-btn"><FaMinus /></button>
                        <span className="mx-2" aria-hidden="true">{formData.adults}</span>
                        <button type="button" onClick={() => handleCountChange('adults', true)} className="adult-modal-btn"><FaPlus /></button>
                    </div>
                </div>
            </div>
            <div className="e484bb5b7a mt-3">
                <div className="c5aae0350e">
                    <label className="small mb-0 fw-semibold">Children</label>
                    <div className="text-muted" style={{ fontSize: '0.75rem' }}>Age 2–11</div>
                </div>
                <div className="e301a14002">
                    <div className="e301a14002">
                        <button type="button" onClick={() => handleCountChange('children', false)} className="adult-modal-btn"><FaMinus /></button>
                        <span className="mx-2" aria-hidden="true">{formData.children}</span>
                        <button type="button" onClick={() => handleCountChange('children', true)} className="adult-modal-btn"><FaPlus /></button>
                    </div>
                </div>
            </div>
            <div className="e484bb5b7a mt-3">
                <div className="c5aae0350e">
                    <label className="small mb-0 fw-semibold">Infants</label>
                    <div className="text-muted" style={{ fontSize: '0.75rem' }}>Under 2</div>
                </div>
                <div className="e301a14002">
                    <div className="e301a14002">
                        <button type="button" onClick={() => handleCountChange('infants', false)} className="adult-modal-btn"><FaMinus /></button>
                        <span className="mx-2" aria-hidden="true">{formData.infants}</span>
                        <button type="button" onClick={() => handleCountChange('infants', true)} className="adult-modal-btn"><FaPlus /></button>
                    </div>
                </div>
            </div>
            <button
                onClick={() => setPopoverOpened(false)}
                type="button"
                className="btn mt-3 w-100 btn-outline-success"
            >
                Done
            </button>
        </div>
    );

    if (isModify && modifyBar) {
        return (
            <div className="transfer-modify-search">
                <div className="transfer-modify-toggle">
                    <button
                        type="button"
                        className={`transfer-modify-toggle__item${formData.tripType === 'one-way' ? ' is-active' : ''}`}
                        onClick={() => handleChange("tripType", "one-way")}
                    >
                        One-Way
                    </button>
                    <button
                        type="button"
                        className={`transfer-modify-toggle__item${formData.tripType === 'return' ? ' is-active' : ''}`}
                        onClick={() => handleChange("tripType", "return")}
                    >
                        Return
                    </button>
                    <button
                        type="button"
                        className={`transfer-modify-toggle__item${formData.tripType === 'all-round' ? ' is-active' : ''}`}
                        onClick={() => handleChange("tripType", "all-round")}
                    >
                        All-Round
                    </button>
                </div>

                <div className="transfer-modify-summary">
                    <div className="transfer-modify-summary__fields">
                        <div className="transfer-modify-summary__field transfer-modify-summary__field--control">
                            <TransferLocationSelector
                                value={formData.from.name}
                                onChange={handleFromLocationChange}
                                detailLoader={setIsLoadingDetail}
                                onPlaceSelected={handleFromPlaceSelected}
                                isMobile={false}
                                listingUI
                                fieldLabel="Pick-up"
                                placeholder="Pickup location"
                                inputName="pickupLocationModify"
                            />
                        </div>
                        <div className="transfer-modify-summary__field transfer-modify-summary__field--control">
                            <TransferLocationSelector
                                value={formData.to.name}
                                onChange={handleToLocationChange}
                                detailLoader={setIsLoadingDetail}
                                onPlaceSelected={handleToPlaceSelected}
                                isMobile={false}
                                listingUI
                                fieldLabel="Drop-off"
                                placeholder={formData.tripType === 'all-round' ? 'Drop off location (optional)' : 'Drop off location'}
                                inputName="dropoffLocationModify"
                            />
                        </div>
                        <div className="transfer-modify-summary__field transfer-modify-summary__field--dates">
                            <HiOutlineClock className="transfer-modify-summary__icon" aria-hidden="true" />
                            <div className="transfer-modify-summary__text">
                                <span className="transfer-modify-summary__label">Date and time</span>
                                <span className="transfer-modify-summary__value">{pickupDateLabel}</span>
                            </div>
                            <div className="transfer-modify-summary__dates-picker">
                                <DateTimePicker
                                    value={formData.pickupDateTime}
                                    variant="unstyled"
                                    valueFormat="DD/MM/YYYY hh:mm A"
                                    onChange={(date) => handleChange("pickupDateTime", date)}
                                    placeholder="Pick up date and time"
                                    minDate={mobileMinDateToday}
                                    popoverProps={{ withinPortal: true, zIndex: 10060 }}
                                    timePickerProps={{
                                        format: '12h',
                                        withDropdown: true,
                                        popoverProps: { withinPortal: true },
                                    }}
                                />
                            </div>
                        </div>
                        {formData.tripType !== 'one-way' && (
                            <div className="transfer-modify-summary__field transfer-modify-summary__field--dates">
                                <HiOutlineClock className="transfer-modify-summary__icon" aria-hidden="true" />
                                <div className="transfer-modify-summary__text">
                                    <span className="transfer-modify-summary__label">Return</span>
                                    <span className="transfer-modify-summary__value">{returnDateLabel}</span>
                                </div>
                                <div className="transfer-modify-summary__dates-picker">
                                    <DateTimePicker
                                        value={formData.dropoffDateTime}
                                        variant="unstyled"
                                        valueFormat="DD/MM/YYYY hh:mm A"
                                        onChange={(date) => handleChange("dropoffDateTime", date)}
                                        placeholder="Return date and time"
                                        minDate={formData.pickupDateTime || mobileMinDateToday}
                                        defaultDate={formData.dropoffDateTime || formData.pickupDateTime || mobileMinDateToday}
                                        popoverProps={{ withinPortal: true, zIndex: 10060 }}
                                        timePickerProps={{
                                            format: '12h',
                                            withDropdown: true,
                                            popoverProps: { withinPortal: true },
                                        }}
                                    />
                                </div>
                            </div>
                        )}
                        <div className="transfer-modify-summary__field transfer-modify-summary__field--guests">
                            <Popover
                                width={300}
                                opened={popoverOpened}
                                onChange={setPopoverOpened}
                                position="bottom-end"
                                withArrow
                                shadow="md"
                                withinPortal
                                zIndex={10060}
                                clickOutsideEvents={["mouseup", "touchend"]}
                            >
                                <Popover.Target>
                                    <button
                                        type="button"
                                        className="transfer-modify-summary__guest-btn"
                                        onClick={() => setPopoverOpened((o) => !o)}
                                    >
                                        <HiOutlineUser className="transfer-modify-summary__icon" aria-hidden="true" />
                                        <span className="transfer-modify-summary__text">
                                            <span className="transfer-modify-summary__label">Passengers</span>
                                            <span className="transfer-modify-summary__value">{modifyPassengerLabel}</span>
                                        </span>
                                    </button>
                                </Popover.Target>
                                <Popover.Dropdown>
                                    {travelersPopoverContent}
                                </Popover.Dropdown>
                            </Popover>
                        </div>
                    </div>
                    <button
                        type="button"
                        className="transfer-modify-summary__btn"
                        onClick={handleSearch}
                        disabled={isLoadingDetail}
                    >
                        {isLoadingDetail ? (
                            <>
                                <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true" />
                                Search
                            </>
                        ) : (
                            <>
                                <FiSearch size={15} aria-hidden="true" />
                                Modify search
                            </>
                        )}
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="p-2">
            <div className="d-flex gap-2 flex-wrap justify-content-between align-items-center">
                <div className="flight-type gap-2 d-flex search-radio-butons align-items-start text-start">
                    <div onClick={() => handleChange("tripType", "one-way")} className={`${formData.tripType === 'one-way' ? 'active' : ''}  small`}>
                        <span>One-Way</span>
                    </div>
                    <div onClick={() => handleChange("tripType", "return")} className={`${formData.tripType === 'return' ? 'active' : ''}  small`}>
                        <span>Return</span>
                    </div>
                    <div onClick={() => handleChange("tripType", "all-round")} className={`${formData.tripType === 'all-round' ? 'active' : ''}  small`}>
                        <span>All-Round</span>
                    </div>
                </div>
                <div className="traveller mt-3 mt-md-0">
                    <Popover
                        width={300}
                        opened={popoverOpened}
                        onChange={setPopoverOpened}
                        position="bottom-end"
                        withArrow
                        shadow="md"
                        clickOutsideEvents={["mouseup", "touchend"]}
                    >
                        <Popover.Target>
                            <button
                                type="button"
                                className={`form-select form-select-sm text-start ${breakPoint ? 'w-100' : ''}`}
                                style={{
                                    minWidth: breakPoint ? '100%' : 220,
                                    paddingLeft: breakPoint ? 40 : undefined,
                                    position: 'relative',
                                }}
                                onClick={() => setPopoverOpened((o) => !o)}
                            >
                                {breakPoint && (
                                    <FaUsers
                                        size={18}
                                        style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#222020bb' }}
                                    />
                                )}
                                {passengerLabel}
                            </button>
                        </Popover.Target>
                        <Popover.Dropdown>
                            {travelersPopoverContent}
                        </Popover.Dropdown>
                    </Popover>
                </div>
            </div>
            <div className="row gy-2 gx-lg-2 gx-3 mt-1">
                <div className="col-xl-5 col-lg-12 col-md-12 col-12">
                    <div className="row gy-2 gx-lg-2 gx-3">
                        <div className="col-lg-6">
                            <TransferLocationSelector
                                value={formData.from.name}
                                onChange={handleFromLocationChange}
                                detailLoader={setIsLoadingDetail}
                                onPlaceSelected={handleFromPlaceSelected}
                                isMobile={isMobile}
                                placeholder="Pickup Location"
                                inputName="pickupLocation"
                            />
                        </div>
                        <div className="col-lg-6">
                            <TransferLocationSelector
                                value={formData.to.name}
                                onChange={handleToLocationChange}
                                detailLoader={setIsLoadingDetail}
                                onPlaceSelected={handleToPlaceSelected}
                                isMobile={isMobile}
                                placeholder="Drop off Location"
                                inputName="dropoffLocation"
                            />
                        </div>
                    </div>
                </div>
                <div className="col-xl-7 col-lg-12 col-md-12 col-12">
                    <div className="row  gy-2 gx-lg-2 gx-3">
                        <div className="col-lg-4">
                            <div className="d-flex align-items-center position-relative">
                                <div className="position-absolute" style={{ left: '12px', zIndex: 10, color: '#222020bb' }}>
                                    <FaCalendarAlt size={20} />
                                </div>
                                <div className="form-floating w-100">
                                    {isMobile ? (
                                        <input
                                            type="text"
                                            id="transfer-pickup-mobile"
                                            className="form-control hotel-date-range"
                                            style={{ paddingLeft: '40px', cursor: 'pointer', fontSize: '16px' }}
                                            placeholder=" "
                                            readOnly
                                            value={formData.pickupDateTime ? moment(formData.pickupDateTime).format('DD/MM/YYYY hh:mm A') : ''}
                                            onClick={() => setMobileDateField('pickup')}
                                        />
                                    ) : (
                                        <DateTimePicker
                                            value={formData.pickupDateTime}
                                            variant="unstyled"
                                            valueFormat="DD/MM/YYYY hh:mm A"
                                            id="floatingInput"
                                            onChange={(date) => handleChange("pickupDateTime", date)}
                                            className="form-control hotel-date-range"
                                            placeholder="Pick up date and time"
                                            minDate={mobileMinDateToday}
                                            style={{ paddingLeft: '40px' }}
                                            timePickerProps={{
                                                format: '12h',
                                                withDropdown: true,
                                                popoverProps: { withinPortal: false },
                                                styles: {
                                                    field: { fontSize: 16 },
                                                    input: { fontSize: 16 },
                                                },
                                            }}
                                        />
                                    )}
                                    <label style={{ paddingLeft: '40px' }} htmlFor={isMobile ? 'transfer-pickup-mobile' : 'floatingInput'}>Pickup Date/Time</label>
                                </div>
                            </div>
                        </div>
                        <div className="col-lg-4">
                            <div className="d-flex align-items-center position-relative">
                                <div className="position-absolute" style={{ left: '12px', zIndex: 10, color: '#222020bb' }}>
                                    <FaCalendarAlt size={20} />
                                </div>
                                <div className="form-floating w-100">
                                    {isMobile ? (
                                        <input
                                            type="text"
                                            id="transfer-return-mobile"
                                            className="form-control hotel-date-range"
                                            style={{
                                                paddingLeft: '40px',
                                                cursor: formData.tripType === 'one-way' ? 'not-allowed' : 'pointer',
                                                fontSize: '16px',
                                                opacity: formData.tripType === 'one-way' ? 0.6 : 1,
                                            }}
                                            placeholder=" "
                                            readOnly
                                            value={formData.dropoffDateTime ? moment(formData.dropoffDateTime).format('DD/MM/YYYY hh:mm A') : ''}
                                            onClick={() => {
                                                if (formData.tripType === 'one-way') return;
                                                setMobileDateField('dropoff');
                                            }}
                                        />
                                    ) : (
                                        <DateTimePicker
                                            value={formData.dropoffDateTime}
                                            onChange={(date) => handleChange("dropoffDateTime", date)}
                                            className="form-control hotel-date-range"
                                            placeholder="Return date and time"
                                            valueFormat="DD/MM/YYYY hh:mm A"
                                            variant="unstyled"
                                            id="floatingInput"
                                            minDate={formData.pickupDateTime || mobileMinDateToday}
                                            defaultDate={formData.dropoffDateTime || formData.pickupDateTime || mobileMinDateToday}
                                            readOnly={formData.tripType === 'one-way'}
                                            style={{ paddingLeft: '40px' }}
                                            timePickerProps={{
                                                format: '12h',
                                                withDropdown: true,
                                                popoverProps: { withinPortal: false },
                                                styles: {
                                                    field: { fontSize: 16 },
                                                    input: { fontSize: 16 },
                                                },
                                            }}
                                        />
                                    )}
                                    <label style={{ paddingLeft: '40px' }} htmlFor={isMobile ? 'transfer-return-mobile' : 'floatingInput'}>Return Date/Time</label>
                                </div>
                            </div>
                        </div>

                        <MobileDateSheet
                            isOpen={Boolean(mobileDateField)}
                            onClose={() => setMobileDateField(null)}
                            mode="single"
                            withTime
                            title="Choose date & time"
                            startLabel={mobileDateField === 'dropoff' ? 'Return' : 'Pickup'}
                            subtitle={mobileDateField === 'dropoff' ? 'Select return date and time' : 'Select pickup date and time'}
                            value={mobileDateField === 'dropoff' ? formData.dropoffDateTime : formData.pickupDateTime}
                            timeValue={
                                (mobileDateField === 'dropoff' ? formData.dropoffDateTime : formData.pickupDateTime)
                                || '10:00'
                            }
                            minDate={
                                mobileDateField === 'dropoff'
                                    ? (formData.pickupDateTime || mobileMinDateToday)
                                    : mobileMinDateToday
                            }
                            onApply={({ value }) => {
                                if (mobileDateField === 'dropoff') {
                                    handleChange('dropoffDateTime', value);
                                } else {
                                    handleChange('pickupDateTime', value);
                                }
                            }}
                        />

                        <div className="col-lg-4 pt-md-0">
                            <button
                                className="btn btn-success bg-color search-btn-styling-home w-100 h-100"
                                onClick={handleSearch}
                                disabled={isLoadingDetail}
                                type="button"
                            >
                                {isModify ? 'Modify search' : 'Search'}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
