'use client'
import React, { useState, useEffect } from 'react'
import Image from 'next/image'
import RoomSummery from './RoomSummery'
import { FaCheck, FaAngleDown, FaAngleUp, FaTag } from 'react-icons/fa';
import { LuBedDouble, LuUsers } from 'react-icons/lu';
import { MdOutlineRestaurant, MdOutlineKingBed } from 'react-icons/md';
import { getRateDiscountOffer } from '@/util/hotelListingHelpers';
import { CiTrash } from "react-icons/ci";
import PriceDisplay from '@/components/Currency/PriceDisplay';
import moment from 'moment';
import { useHolidayPackageStore } from '@/components/Store/HolidayPackageStore';
import { MdInfoOutline } from 'react-icons/md';
import { Tooltip } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useCurrency } from '@/util/currency';
import { ConvertPrice } from '@/components/Currency/ConvertPrice';
import { getRateOccupancy } from './getRateOccupancy';
import { getRateSeqNo, stampAndSortRooms } from '@/components/Hotels/utils/roomSequence';
import styles from './RoomList.module.css';
import { isAnyProvider, isProvider } from '@/util/ProviderCodeList';
import { Swiper, SwiperSlide } from 'swiper/react';

const isHotelstonProvider = (detail) => isProvider(detail, 'hotelston');

function RatesSwiper({ enabled, children }) {
    const slides = React.Children.toArray(children);

    if (!enabled) {
        return <div className={styles.ratesList}>{slides}</div>;
    }

    return (
        <div className={styles.ratesSwiperWrap}>
            <Swiper
                slidesPerView={1.12}
                spaceBetween={10}
                watchOverflow
                observer
                observeParents
                className={styles.ratesSwiper}
            >
                {slides.map((slide, index) => (
                    <SwiperSlide key={slide.key || index} className={styles.ratesSwiperSlide}>
                        {slide}
                    </SwiperSlide>
                ))}
            </Swiper>
        </div>
    );
}

export default function RoomList({ hotelDetail, isPackageMode, isEditMode, isReviseMode = false, detailsSlot = null, afterRoomsSlot = null }) {
    // console.log(hotelDetail, 'hotelDetail');
    const { selectedData } = useHolidayPackageStore();
    const isHotelston = isHotelstonProvider(hotelDetail);
    // RateHawk / LiteAPI: only one room rate can be selected for the hotel
    const isSingleRateProvider = isAnyProvider(hotelDetail, 'ratehawk', 'liteapi');
    const [selectedRooms, setSelectedRooms] = useState([]);
    const [roomData, setRoomData] = useState(hotelDetail?.rooms || []);
    const [filteredRoomData, setFilteredRoomData] = useState(hotelDetail?.rooms || []);
    const [activeFilters, setActiveFilters] = useState([]);
    const [modalPolicy, setModalPolicy] = useState(null);
    const [showModal, setShowModal] = useState(false);
    const { currency, rates } = useCurrency();
    const [amenitiesModal, setAmenitiesModal] = useState(null);
    const [expandedRates, setExpandedRates] = useState({});
    const ROOMS_PER_PAGE = 10;
    const [visibleRoomCount, setVisibleRoomCount] = useState(ROOMS_PER_PAGE);
    const [isMobileRates, setIsMobileRates] = useState(false);

    useEffect(() => {
        const updateMobileRates = () => setIsMobileRates(window.innerWidth < 768);
        updateMobileRates();
        window.addEventListener('resize', updateMobileRates);
        return () => window.removeEventListener('resize', updateMobileRates);
    }, []);

    const prepareRooms = React.useCallback((rooms, selected = []) => {
        if (!isHotelstonProvider(hotelDetail)) return rooms || [];
        return stampAndSortRooms(rooms || [], selected);
    }, [hotelDetail]);

    const totalNights = React.useMemo(() => {
        if (hotelDetail?.checkIn && hotelDetail?.checkOut) {
            const nights = moment(hotelDetail.checkOut).diff(moment(hotelDetail.checkIn), 'days');
            return nights > 0 ? nights : 1;
        }
        return 1;
    }, [hotelDetail?.checkIn, hotelDetail?.checkOut]);

    const toggleRates = (roomIndex) => {
        setExpandedRates(prev => ({ ...prev, [roomIndex]: !prev[roomIndex] }));
    };

    const openAmenitiesModal = (room) => {
        setAmenitiesModal({
            name: room?.name || "Room amenities",
            amenities: Array.isArray(room?.amenities) ? room.amenities : [],
        });
    };

    const rateMatchesStoreSelection = (rate, room, selected, strictType = true) => {
        if (selected?.ratekey !== rate?.rate_key) return false;
        if (isHotelston) {
            const rateSeq = getRateSeqNo(rate, room);
            const selectedSeq = selected?.seqNo ?? selected?.searchRoomIndex;
            if (rateSeq !== null && selectedSeq !== null && selectedSeq !== undefined && selectedSeq !== '') {
                if (Number(selectedSeq) !== Number(rateSeq)) return false;
            }
        }
        if (strictType && selected?.roomTypeId != null && selected.roomTypeId !== '' && rate?.metadata?.room_type_id) {
            return String(rate.metadata.room_type_id) === String(selected.roomTypeId);
        }
        return true;
    };

    const restoreStoreSelectionOnRooms = (rooms, storeSelection) => {
        if (!Array.isArray(storeSelection) || storeSelection.length === 0) return [];
        const restored = [];
        storeSelection.forEach((selected) => {
            let matchedRoom = null;
            let matchedRate = null;
            let matchedRateIndex = -1;
            let matchedRoomIndex = -1;

            const alreadyUsed = (room, rate) =>
                restored.some((item) => item.roomId === room.id && item.ratekey === rate.rate_key);

            const tryMatch = (strictType) => {
                rooms.forEach((room, roomIndex) => {
                    if (matchedRate) return;
                    (room?.rates || []).forEach((rate, rateIndex) => {
                        if (matchedRate) return;
                        if (alreadyUsed(room, rate)) return;
                        if (!rateMatchesStoreSelection(rate, room, selected, strictType)) return;
                        matchedRoom = room;
                        matchedRate = rate;
                        matchedRateIndex = rateIndex;
                        matchedRoomIndex = roomIndex;
                    });
                });
            };

            tryMatch(true);
            if (!matchedRate) tryMatch(false);
            if (!matchedRate || !matchedRoom) return;

            const occupancy = getRateOccupancy(matchedRate);
            const seqNo = getRateSeqNo(matchedRate, matchedRoom);
            restored.push({
                roomId: matchedRoom.id,
                ratekey: matchedRate.rate_key,
                qty: Number(selected.qty) || 1,
                roomTypeId: matchedRate?.metadata?.room_type_id || selected.roomTypeId || '',
                boardTypeId: matchedRate?.metadata?.board_type_id || selected.boardTypeId || '',
                adults: occupancy.adults,
                children: occupancy.children,
                ...(isHotelston ? { seqNo, searchRoomIndex: seqNo } : {}),
                _roomIndex: matchedRoomIndex,
                _rateIndex: matchedRateIndex,
            });
        });
        return restored;
    };

    const applySelectionFlags = (rooms, selection) =>
        (rooms || []).map((room) => ({
            ...room,
            rates: (room.rates || []).map((rate) => ({
                ...rate,
                is_selected: (selection || []).some((selected) => rateMatchesStoreSelection(rate, room, selected, true)
                    || rateMatchesStoreSelection(rate, room, selected, false)),
            })),
        }));

    // Package mode: init selection only when hotel detail loads.
    // Do NOT depend on selectedData — proceed updates the store and would reset qty back to 1.
    useEffect(() => {
        const rawRooms = hotelDetail?.rooms || [];
        const rooms = prepareRooms(rawRooms, []);

        if (isPackageMode) {
            const storeSelection = useHolidayPackageStore.getState()?.selectedData?.hotel?.selectedRoom
                || selectedData?.hotel?.selectedRoom;
            const ratesToExpand = {};
            let lastSelectedRoomIndex = -1;

            const findStoreQty = (rate) => {
                if (!Array.isArray(storeSelection)) return 1;
                const seqNo = getRateSeqNo(rate);
                const match = storeSelection.find((s) => {
                    if (s.ratekey !== rate.rate_key) return false;
                    if (isHotelston && seqNo !== null && (s.seqNo ?? s.searchRoomIndex) != null) {
                        return Number(s.seqNo ?? s.searchRoomIndex) === seqNo;
                    }
                    if (s.roomTypeId != null && s.roomTypeId !== '') {
                        return String(rate?.metadata?.room_type_id || '') === String(s.roomTypeId);
                    }
                    return true;
                });
                return Number(match?.qty) || 1;
            };

            // Checkout Change Room: keep the rooms already chosen, not listing is_selected flags.
            if (isEditMode && Array.isArray(storeSelection) && storeSelection.length > 0) {
                const restored = restoreStoreSelectionOnRooms(rooms, storeSelection);
                if (restored.length > 0) {
                    restored.forEach((item) => {
                        if (item._rateIndex >= 2) ratesToExpand[item._roomIndex] = true;
                        if (item._roomIndex > lastSelectedRoomIndex) lastSelectedRoomIndex = item._roomIndex;
                    });
                    const cleanRestored = restored.map(({ _roomIndex, _rateIndex, ...item }) => item);
                    setSelectedRooms(isSingleRateProvider ? cleanRestored.slice(0, 1) : cleanRestored);
                    if (Object.keys(ratesToExpand).length > 0) {
                        setExpandedRates((prev) => ({ ...prev, ...ratesToExpand }));
                    }
                    const visibleNeeded = lastSelectedRoomIndex + 1;
                    setVisibleRoomCount(
                        visibleNeeded > ROOMS_PER_PAGE
                            ? Math.ceil(visibleNeeded / ROOMS_PER_PAGE) * ROOMS_PER_PAGE
                            : ROOMS_PER_PAGE
                    );
                    const flaggedRooms = applySelectionFlags(rooms, cleanRestored);
                    setRoomData(flaggedRooms);
                    setFilteredRoomData(flaggedRooms);
                    return;
                }
            }

            const preSelected = [];
            rooms.forEach((room, roomIndex) => {
                room?.rates?.forEach((rate, rateIndex) => {
                    if (!rate?.is_selected) return;
                    const occupancy = getRateOccupancy(rate);
                    const seqNo = getRateSeqNo(rate, room);
                    preSelected.push({
                        roomId: room.id,
                        ratekey: rate.rate_key,
                        qty: findStoreQty(rate),
                        roomTypeId: rate?.metadata?.room_type_id || '',
                        boardTypeId: rate?.metadata?.board_type_id || '',
                        adults: occupancy.adults,
                        children: occupancy.children,
                        ...(isHotelston ? { seqNo, searchRoomIndex: seqNo } : {}),
                    });
                    lastSelectedRoomIndex = roomIndex;
                    // Expand rate list when selected rate is beyond the first 2
                    if (rateIndex >= 2) {
                        ratesToExpand[roomIndex] = true;
                    }
                });
            });

            if (preSelected.length > 0) {
                // RateHawk / LiteAPI: keep only one pre-selected rate
                setSelectedRooms(
                    isSingleRateProvider ? preSelected.slice(0, 1) : preSelected
                );
                if (Object.keys(ratesToExpand).length > 0) {
                    setExpandedRates((prev) => ({ ...prev, ...ratesToExpand }));
                }
                // Keep pre-selected rooms within the visible list
                const visibleNeeded = lastSelectedRoomIndex + 1;
                setVisibleRoomCount(
                    visibleNeeded > ROOMS_PER_PAGE
                        ? Math.ceil(visibleNeeded / ROOMS_PER_PAGE) * ROOMS_PER_PAGE
                        : ROOMS_PER_PAGE
                );
            } else {
                // Fallback: cheapest rate (existing behaviour when no is_selected flags)
                let minRate = null;
                let minRoom = null;

                rooms.forEach((room) => {
                    room?.rates?.forEach((rate) => {
                        if (minRate === null || Number(rate.price) < Number(minRate.price)) {
                            minRate = rate;
                            minRoom = room;
                        }
                    });
                });

                const minOccupancy = minRate ? getRateOccupancy(minRate) : null;
                const minSeqNo = minRate ? getRateSeqNo(minRate, minRoom) : null;
                setSelectedRooms(minRate ? [{
                    roomId: minRoom.id,
                    ratekey: minRate.rate_key,
                    qty: findStoreQty(minRate),
                    roomTypeId: minRate?.metadata?.room_type_id || '',
                    boardTypeId: minRate?.metadata?.board_type_id || '',
                    adults: minOccupancy.adults,
                    children: minOccupancy.children,
                    ...(isHotelston ? { seqNo: minSeqNo, searchRoomIndex: minSeqNo } : {}),
                }] : []);
                setVisibleRoomCount(ROOMS_PER_PAGE);
            }
        } else {
            setVisibleRoomCount(ROOMS_PER_PAGE);
        }
        setRoomData(rooms);
        setFilteredRoomData(rooms);
        // eslint-disable-next-line react-hooks/exhaustive-deps -- package qty must not reset when store updates on proceed
    }, [hotelDetail, isPackageMode, isEditMode, prepareRooms, isHotelston, isSingleRateProvider]);

    // Edit / revise only: sync selection from store (hotels package proceed must not hit this)
    // Regular hotel detail never uses this path.
    useEffect(() => {
        const isPackageEdit = isPackageMode && isEditMode && !isReviseMode;
        const isReviseEdit = isEditMode && isReviseMode && !isPackageMode;
        if (!isPackageEdit && !isReviseEdit) return;
        const rooms = hotelDetail?.rooms || [];
        if (!rooms.length) return;
        const storeSelection = selectedData?.hotel?.selectedRoom || [];
        const restored = restoreStoreSelectionOnRooms(prepareRooms(rooms, []), storeSelection)
            .map(({ _roomIndex, _rateIndex, ...item }) => item);
        if (restored.length > 0) {
            setSelectedRooms(isSingleRateProvider ? restored.slice(0, 1) : restored);
        }
    }, [isEditMode, isReviseMode, isPackageMode, selectedData, isSingleRateProvider, hotelDetail, prepareRooms]);

    // rate_key can repeat across rates; room_type_id makes each rate unique.
    // Hotelston: also match seq_no (one searched room slot per sequence).
    const isSameRate = (selected, rate, room) => {
        if (selected?.ratekey !== rate?.rate_key) return false;
        if (isHotelston) {
            const rateSeq = getRateSeqNo(rate, room);
            const selectedSeq = selected?.seqNo ?? selected?.searchRoomIndex;
            if (rateSeq !== null || (selectedSeq !== null && selectedSeq !== undefined && selectedSeq !== '')) {
                return Number(selectedSeq) === Number(rateSeq);
            }
        }
        const selectedTypeId = selected?.roomTypeId != null && selected.roomTypeId !== ''
            ? String(selected.roomTypeId)
            : null;
        const rateTypeId = rate?.metadata?.room_type_id != null
            ? String(rate.metadata.room_type_id)
            : null;
        if (selectedTypeId && rateTypeId) {
            return selectedTypeId === rateTypeId;
        }
        return true;
    };

    const isSeqSlotTaken = (seqNo, rate = null, room = null) => {
        if (!isHotelston || seqNo === null || seqNo === undefined) return false;
        return selectedRooms.some((selected) => {
            if (rate && isSameRate(selected, rate, room)) return false;
            return Number(selected?.seqNo ?? selected?.searchRoomIndex) === Number(seqNo);
        });
    };

    const showSeqLimitMessage = () => {
        notifications.show({
            autoClose: 4000,
            title: 'Room Already Chosen',
            message: 'You’ve already reserved a room for these guests. Remove it first if you want to pick a different one.',
            color: 'red',
        });
    };

    // Holiday package only: flip is_selected on the matching rate in room list data
    const updateRoomDataIsSelected = (targetRate, value, targetRoom) => {
        setRoomData((prev) =>
            prev.map((room) => ({
                ...room,
                rates: (room.rates || []).map((r) => {
                    const sameKey = r.rate_key === targetRate?.rate_key;
                    const sameType =
                        String(r?.metadata?.room_type_id || '') ===
                        String(targetRate?.metadata?.room_type_id || '');
                    const sameSeq = !isHotelston || getRateSeqNo(r, room) === getRateSeqNo(targetRate, targetRoom);
                    return sameKey && sameType && sameSeq ? { ...r, is_selected: value } : r;
                }),
            }))
        );
    };

    const replaceRoomDataIsSelected = (targetRate, targetRoom) => {
        setRoomData((prev) =>
            prev.map((room) => ({
                ...room,
                rates: (room.rates || []).map((r) => {
                    const sameKey = r.rate_key === targetRate?.rate_key;
                    const sameType =
                        String(r?.metadata?.room_type_id || '') ===
                        String(targetRate?.metadata?.room_type_id || '');
                    const sameSeq = !isHotelston || getRateSeqNo(r, room) === getRateSeqNo(targetRate, targetRoom);
                    const isMatch = sameKey && sameType && sameSeq;
                    if (isMatch) return { ...r, is_selected: true };
                    if (r?.is_selected) return { ...r, is_selected: false };
                    return r;
                }),
            }))
        );
    };

    const handleSelectToggle = (roomid, selectedId, rate, room) => {
        const isSelected = selectedRooms.find((r) => isSameRate(r, rate, room));
        const occupancy = getRateOccupancy(rate);
        const seqNo = isHotelston ? getRateSeqNo(rate, room) : null;

        if (isSelected) {
            setSelectedRooms(selectedRooms.filter((r) => !isSameRate(r, rate, room)));
            if (isPackageMode || isEditMode) {
                updateRoomDataIsSelected(rate, false, room);
            }
            return;
        }

        if (isHotelston && seqNo !== null && isSeqSlotTaken(seqNo, rate, room)) {
            showSeqLimitMessage();
            return;
        }

        const nextSelection = {
            roomId: roomid,
            ratekey: selectedId,
            qty: 1,
            roomTypeId: rate?.metadata?.room_type_id || '',
            boardTypeId: rate?.metadata?.board_type_id || '',
            adults: occupancy.adults,
            children: occupancy.children,
            ...(isHotelston ? { seqNo, searchRoomIndex: seqNo } : {}),
        };

        // RateHawk / LiteAPI: only one rate total — replace any existing selection
        if (isSingleRateProvider) {
            if (isPackageMode || isEditMode) {
                replaceRoomDataIsSelected(rate, room);
            }
            setSelectedRooms([nextSelection]);
            return;
        }

        setSelectedRooms([...selectedRooms, nextSelection]);
        if (isPackageMode || isEditMode) {
            updateRoomDataIsSelected(rate, true, room);
        }
    };

    const handleQuantityChange = (rate, quantity, room) => {
        const qty = Math.max(1, Number(quantity) || 1);
        const updatedRooms = selectedRooms.map((selected) => {
            if (isSameRate(selected, rate, room)) {
                return { ...selected, qty };
            }
            return selected;
        });
        setSelectedRooms(updatedRooms);
    };

    const isRoomSelected = (rate, room) => {
        return selectedRooms.some((r) => isSameRate(r, rate, room));
    };

    // Extract available filters from room data
    const availableFilters = React.useMemo(() => {
        const filters = {
            boardTypes: new Set(),
            hasFreeBreakfast: false,
            hasFreeCancellation: false,
        };

        roomData.forEach(room => {
            room?.rates?.forEach(rate => {
                if (rate?.board_name) {
                    filters.boardTypes.add(rate.board_name);
                }

                if (rate?.cancellation_policies && Array.isArray(rate.cancellation_policies) && rate.cancellation_policies.length > 0) {
                    const sortedPolicies = [...rate.cancellation_policies].sort((a, b) =>
                        moment.utc(a.from).valueOf() - moment.utc(b.from).valueOf()
                    );
                    const now = moment.utc();
                    const allDatesInFuture = sortedPolicies.every(policy =>
                        moment.utc(policy.from).isAfter(now)
                    );
                    if (allDatesInFuture) {
                        filters.hasFreeCancellation = true;
                    }
                }

                if (rate?.board_name && (
                    rate.board_name.toLowerCase().includes('breakfast') ||
                    rate.board_name.toLowerCase().includes('bed and breakfast') ||
                    rate.board_name.toLowerCase().includes('bb')
                )) {
                    filters.hasFreeBreakfast = true;
                }
            });
        });

        return {
            ...filters,
            boardTypes: Array.from(filters.boardTypes)
        };
    }, [roomData]);

    const toggleFilter = (filterType, filterValue) => {
        const filterKey = `${filterType}:${filterValue}`;
        
        setActiveFilters(prev => {
            if (prev.includes(filterKey)) {
                return prev.filter(f => f !== filterKey);
            } else {
                return [...prev, filterKey];
            }
        });
    };

    // Only reset pagination when filters change — not when roomData updates on select
    React.useEffect(() => {
        setVisibleRoomCount(ROOMS_PER_PAGE);
    }, [activeFilters]);

    React.useEffect(() => {
        if (activeFilters.length === 0) {
            setFilteredRoomData(roomData);
            return;
        }

        const parseFilter = (filter) => {
            const sep = filter.indexOf(':');
            return {
                type: filter.slice(0, sep),
                value: filter.slice(sep + 1),
            };
        };

        const parsedFilters = activeFilters.map(parseFilter);
        const boardFilters = parsedFilters.filter((f) => f.type === 'board').map((f) => f.value);
        const needsFreeCancellation = parsedFilters.some(
            (f) => f.type === 'cancellation' && f.value === 'free'
        );
        const needsBreakfast = parsedFilters.some(
            (f) => f.type === 'breakfast' && f.value === 'included'
        );

        const rateHasFreeCancellation = (rate) => {
            if (!rate?.cancellation_policies || rate.cancellation_policies.length === 0) return false;
            const sortedPolicies = [...rate.cancellation_policies].sort(
                (a, b) => moment.utc(a.from).valueOf() - moment.utc(b.from).valueOf()
            );
            const now = moment.utc();
            return sortedPolicies.every((policy) => moment.utc(policy.from).isAfter(now));
        };

        const rateHasBreakfast = (rate) =>
            Boolean(
                rate?.board_name &&
                    (rate.board_name.toLowerCase().includes('breakfast') ||
                        rate.board_name.toLowerCase().includes('bed and breakfast') ||
                        rate.board_name.toLowerCase().includes('bb'))
            );

        const filtered = roomData
            .map((room) => {
                const filteredRates = (room.rates || []).filter((rate) => {
                    // Same board type filters are OR; other filter groups stay AND.
                    if (boardFilters.length > 0 && !boardFilters.includes(rate?.board_name)) {
                        return false;
                    }
                    if (needsFreeCancellation && !rateHasFreeCancellation(rate)) {
                        return false;
                    }
                    if (needsBreakfast && !rateHasBreakfast(rate)) {
                        return false;
                    }
                    return true;
                });

                return {
                    ...room,
                    rates: filteredRates,
                };
            })
            .filter((room) => room.rates.length > 0);

        setFilteredRoomData(filtered);
    }, [activeFilters, roomData]);

    const isFilterActive = (filterType, filterValue) => {
        return activeFilters.includes(`${filterType}:${filterValue}`);
    };

    function getCancellationSummary(policyArr, Defaultcurrency) {
        if (!Array.isArray(policyArr) || policyArr.length === 0) {
            return { message: 'Non-refundable', type: 'non-refundable' };
        }

        const sortedPolicies = [...policyArr].sort((a, b) =>
            moment.utc(a.from).valueOf() - moment.utc(b.from).valueOf()
        );

        const now = moment.utc();

        const allDatesInFuture = sortedPolicies.every(policy =>
            moment.utc(policy.from).isAfter(now)
        );

        const nearestPolicy = sortedPolicies[0];
        const nearestDate = moment.utc(nearestPolicy.from);

        if (allDatesInFuture) {
            return {
                message: `Free cancellation before ${nearestDate.format('DD MMMM YYYY')}`,
                type: 'free',
                policy: nearestPolicy
            };
        }

        // Currently active policy = last policy whose 'from' date has already passed
        const passedPolicies = sortedPolicies.filter(policy =>
            !moment.utc(policy.from).isAfter(now)
        );
        const currentPolicy = passedPolicies[passedPolicies.length - 1];

        const ConvertedAmount = ConvertPrice(currentPolicy?.amount, Defaultcurrency, currency, rates);
        return {
            message: `Cancellation fee: ${ConvertedAmount.newcurrency} ${ConvertedAmount.newprice}`,
            type: 'fee',
            policy: currentPolicy
        };
    };

    function handleViewPolicy(policyArr, currency) {
        setModalPolicy({ policies: policyArr, currency });
        setShowModal(true);
    };

    useEffect(() => {
        if (!showModal && !amenitiesModal) return;

        const { body, documentElement: html } = document;
        const scrollbarWidth = window.innerWidth - html.clientWidth;
        const prev = {
            bodyOverflow: body.style.overflow,
            bodyPaddingRight: body.style.paddingRight,
            htmlOverflow: html.style.overflow,
        };

        body.style.overflow = 'hidden';
        html.style.overflow = 'hidden';
        if (scrollbarWidth > 0) {
            body.style.paddingRight = `${scrollbarWidth}px`;
        }

        return () => {
            body.style.overflow = prev.bodyOverflow;
            body.style.paddingRight = prev.bodyPaddingRight;
            html.style.overflow = prev.htmlOverflow;
        };
    }, [showModal, amenitiesModal]);

    function CancellationModal() {
        if (!showModal || !modalPolicy) return null;

        const sortedPolicies = [...modalPolicy.policies].sort((a, b) =>
            moment.utc(a.from).valueOf() - moment.utc(b.from).valueOf()
        );

        return (
            <div
                className={`modal fade show ${styles.modalOverlay}`}
                onClick={() => setShowModal(false)}
            >
                <div className={`modal-dialog modal-dialog-centered modal-dialog-scrollable ${styles.policyDialog}`} onClick={(e) => e.stopPropagation()}>
                    <div className={`modal-content ${styles.modalContent}`}>
                        <div className={styles.policyHeader}>
                            <div>
                                <p className={styles.policyKicker}>Cancellation</p>
                                <h5 className={styles.policyTitle}>Cancellation Policy</h5>
                            </div>
                            <button
                                type="button"
                                className={styles.policyClose}
                                aria-label="Close"
                                onClick={() => setShowModal(false)}
                            >
                                ×
                            </button>
                        </div>
                        <div className={styles.policyBody}>
                            <div className={`${styles.policyCard} ${styles.policyCardFree}`}>
                                <div className={styles.policyCardTop}>
                                    <div>
                                        <span className={styles.policyLabel}>Before</span>
                                        <div className={styles.modalDate}>
                                            {moment.utc(sortedPolicies[0].from).format('MMM DD, YYYY')}
                                        </div>
                                    </div>
                                    <span className={styles.refundBadge}>Full Refund</span>
                                </div>
                                <p className={styles.policyText}>
                                    Cancel your reservation before {moment.utc(sortedPolicies[0].from).format('MMM DD [at] hh:mm A')}, and you&apos;ll get a full refund. Times are based on the property&apos;s local time.
                                </p>
                            </div>

                            {sortedPolicies.map((policy, idx) => {
                                const dateObj = moment.utc(policy.from);
                                return (
                                    <div key={idx} className={`${styles.policyCard} ${styles.policyCardFee}`}>
                                        <div className={styles.policyCardTop}>
                                            <div>
                                                <span className={styles.policyLabel}>From</span>
                                                <div className={styles.modalDate}>
                                                    {dateObj.format('MMM DD, YYYY')}
                                                </div>
                                            </div>
                                            <span className={styles.modalFeeAmount}>
                                                <PriceDisplay price={policy.amount} currency={modalPolicy.currency} />
                                            </span>
                                        </div>
                                        <p className={styles.policyText}>
                                            From {dateObj.format('MMM DD [at] hh:mm A')}, a cancellation fee of <strong><PriceDisplay price={policy.amount} currency={modalPolicy.currency} /></strong> will be charged.
                                        </p>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    return (
        <>
            <CancellationModal />
            {amenitiesModal && (
                <div
                    className={`modal fade show ${styles.modalOverlay}`}
                    onClick={() => setAmenitiesModal(null)}
                >
                    <div
                        className="modal-dialog modal-dialog-centered modal-dialog-scrollable"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <div className={`modal-content ${styles.modalContent}`}>
                            <div className="modal-header">
                                <h5 className="modal-title">{amenitiesModal.name}</h5>
                                <button
                                    type="button"
                                    className="btn-close"
                                    aria-label="Close"
                                    onClick={() => setAmenitiesModal(null)}
                                />
                            </div>
                            <div className="modal-body">
                                <div className={styles.amenityList}>
                                    {amenitiesModal.amenities.map((facility, idx) => (
                                        <div key={idx} className={styles.amenityItem}>
                                            <FaCheck className={styles.amenityIcon} size={12} />
                                            <span>{facility?.description?.content}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
            <div className={`row ${styles.roomsSection}`}>
                <div className="col-12 col-md-8">
                    {detailsSlot}
                    <div className={`${styles.sectionHeader} ${styles.roomsAnchor}`} id="hotel-rooms">
                        <div>
                            <h4 className={styles.sectionTitle}>
                                <LuBedDouble className={styles.sectionTitleIcon} aria-hidden="true" />
                                Choose your room
                            </h4>
                            <p className={styles.sectionMeta}>Choose a room and rate that fits your stay.</p>
                        </div>
                        <span className={styles.roomCount}>
                            {filteredRoomData.length} room{filteredRoomData.length === 1 ? '' : 's'}
                        </span>
                    </div>

                    <div className={styles.filterBar}>
                        <div className={styles.filterRow}>
                            <button
                                type="button"
                                onClick={() => setActiveFilters([])}
                                className={`${styles.filterPill} ${
                                    activeFilters.length === 0 ? styles.filterPillActiveGreen : ''
                                }`}
                            >
                                All rooms
                            </button>
                            {availableFilters.hasFreeCancellation && (
                                <button
                                    type="button"
                                    onClick={() => toggleFilter('cancellation', 'free')}
                                    className={`${styles.filterPill} ${
                                        isFilterActive('cancellation', 'free') ? styles.filterPillActiveGreen : ''
                                    }`}
                                >
                                    Free Cancellation
                                </button>
                            )}

                            {availableFilters.boardTypes.map((boardType, idx) => (
                                <button
                                    type="button"
                                    key={idx}
                                    onClick={() => toggleFilter('board', boardType)}
                                    className={`${styles.filterPill} ${
                                        isFilterActive('board', boardType) ? styles.filterPillActive : ''
                                    }`}
                                >
                                    {boardType}
                                </button>
                            ))}
                        </div>

                        {activeFilters.length > 0 && (
                            <div className={styles.filterStatus}>
                                <span className={styles.filterStatusText}>
                                    {activeFilters.length} filter{activeFilters.length > 1 ? 's' : ''} applied
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setActiveFilters([])}
                                    className={styles.clearAllBtn}
                                >
                                    Clear all
                                </button>
                            </div>
                        )}
                    </div>
                    {filteredRoomData.length === 0 ? (
                        <div className={styles.emptyState}>
                            No rooms match your selected filters. Try adjusting your filters.
                        </div>
                    ) : (
                        <>
                            {filteredRoomData.slice(0, visibleRoomCount).map((room, index) => (
                                <div key={room?.id ?? index} className={styles.roomCard}>
                                    <div className={styles.roomLayout}>
                                        <div className={styles.roomAside}>
                                            <div className={styles.roomImageWrap}>
                                                <Image
                                                    className={styles.roomImage}
                                                    src={room?.images && room.images !== null && room.images.length > 0 ? room.images[0]?.url : '/images/noimage.png'}
                                                    height={200}
                                                    width={300}
                                                    alt={room?.name || "Room image"}
                                                />
                                                <span className={styles.guestBadge}>
                                                    {room?.rates[0]?.adults || 2} GUESTS
                                                </span>
                                            </div>

                                            <div className={styles.roomHead}>
                                            {room?.name && (() => {
                                                const roomsCount = Math.max(
                                                    1,
                                                    ...((room?.rates || []).map((r) =>
                                                        Number(r?.rooms_count ?? r?.metadata?.rooms_count ?? r?.rooms ?? 0) || 1
                                                    )),
                                                    1
                                                );
                                                const roomLabel = roomsCount > 1
                                                    ? `${roomsCount} X ${room.name}`
                                                    : room.name;
                                                const adults = room?.rates?.[0]?.adults;
                                                const allotments = (room?.rates || [])
                                                    .map((rate) => Number(rate?.allotment))
                                                    .filter((value) => value > 0);
                                                const roomsLeft = allotments.length ? Math.min(...allotments) : 0;
                                                const optionCount = room?.rates?.length || 0;
                                                return (
                                                    <>
                                                    <h6 className={styles.roomName}>{roomLabel}</h6>
                                                    <div className={styles.roomMeta}>
                                                        {adults ? (
                                                            <span><LuUsers aria-hidden="true" /> {adults} adult{Number(adults) === 1 ? '' : 's'}</span>
                                                        ) : null}
                                                        {roomsLeft > 0 && roomsLeft <= 3 ? (
                                                            <span><LuBedDouble aria-hidden="true" /> {roomsLeft === 1 ? '1 room left' : `${roomsLeft} rooms left`}</span>
                                                        ) : null}
                                                        {optionCount > 0 ? (
                                                            <span className={styles.roomMetaOptions}>{optionCount} option{optionCount === 1 ? '' : 's'}</span>
                                                        ) : null}
                                                    </div>
                                                    </>
                                                );
                                            })()}

                                            {Array.isArray(room?.amenities) && room.amenities.length > 0 && (
                                                <>
                                                    <button
                                                        type="button"
                                                        className={styles.amenitiesBtn}
                                                        onClick={() => openAmenitiesModal(room)}
                                                    >
                                                        View amenities
                                                    </button>
                                                </>
                                            )}
                                            </div>
                                        </div>

                                        <div className={styles.ratesPane}>
                                            <RatesSwiper enabled={isMobileRates && room?.rates?.length > 1}>
                                            {((isMobileRates || expandedRates[index]) ? room?.rates : room?.rates.slice(0, 2)).map((rate, idx) => {
                                                const rateSeqNo = getRateSeqNo(rate, room);
                                                const selected = isRoomSelected(rate, room);
                                                const seqTaken = isHotelston && rateSeqNo !== null && isSeqSlotTaken(rateSeqNo, rate, room);
                                                const singleRateTaken = isSingleRateProvider && !selected && selectedRooms.length > 0;
                                                const reserveBlocked = seqTaken || singleRateTaken;
                                                const discountOffer = getRateDiscountOffer(rate);
                                                const boardLabel = rate?.board_name || '';
                                                const boardHasBreakfast = Boolean(
                                                    boardLabel && (
                                                        boardLabel.toLowerCase().includes('breakfast') ||
                                                        boardLabel.toLowerCase().includes('bed and breakfast') ||
                                                        boardLabel.toLowerCase().includes('bb')
                                                    )
                                                );

                                                return (
                                                <div
                                                    key={`${rate?.rate_key}-${rateSeqNo ?? idx}`}
                                                    className={`${styles.rateRow} ${selected ? styles.rateRowSelected : ''}`}
                                                >
                                                    <div className={styles.rateRowInner}>
                                                        <div className={styles.rateDetailsTitle}>
                                                            <div className={styles.rateTitleRow}>
                                                                <span className={styles.rateBoardIcon} aria-hidden="true">
                                                                    {boardHasBreakfast ? <MdOutlineRestaurant /> : <MdOutlineKingBed />}
                                                                </span>
                                                                <h6 className={styles.rateBoardTitle}>
                                                                    {boardLabel}
                                                                </h6>
                                                                {discountOffer.show && (
                                                                    <span className={styles.discountBadge}>
                                                                        <FaTag size={11} aria-hidden />
                                                                        {Math.round(discountOffer.discountPct)}% OFF
                                                                    </span>
                                                                )}
                                                                {rate?.board_name && (
                                                                    rate.board_name.toLowerCase().includes('breakfast') ||
                                                                    rate.board_name.toLowerCase().includes('bed and breakfast') ||
                                                                    rate.board_name.toLowerCase().includes('bb')
                                                                ) && (
                                                                    <span className={styles.breakfastBadge}>
                                                                        Daily breakfast
                                                                    </span>
                                                                )}
                                                            </div>
                                                            {Number(rate?.allotment) > 0 && Number(rate?.allotment) <= 3 && (
                                                                <span className={styles.allotmentText}>
                                                                    <MdInfoOutline size={14} aria-hidden />
                                                                    {Number(rate.allotment) === 1
                                                                        ? '1 room left'
                                                                        : `${Number(rate.allotment)} rooms left`}
                                                                </span>
                                                            )}
                                                        </div>

                                                        <div className={styles.rateDetailsGuests}>
                                                            <p className={styles.guestsText}>
                                                                Adults {rate?.adults} · Child {rate?.children}
                                                            </p>
                                                        </div>

                                                        <div className={styles.ratePerNight}>
                                                            <PriceDisplay price={rate?.price / totalNights} currency={rate?.currency} />
                                                            <span className={styles.ratePerNightUnit}>/ night</span>
                                                        </div>

                                                        <div className={styles.rateDetailsCancel}>
                                                            <div className={styles.cancelText}>
                                                                {(() => {
                                                                    const summary = getCancellationSummary(rate?.cancellation_policies, rate?.currency);
                                                                    return (
                                                                        <>
                                                                            {summary.type === 'free' ? (
                                                                                <span className={styles.cancelFree}>
                                                                                    {summary.message}
                                                                                </span>
                                                                            ) : (
                                                                                <span className={summary?.type === 'non-refundable' ? styles.cancelDanger : styles.cancelFee}>
                                                                                    {summary.message}
                                                                                </span>
                                                                            )}
                                                                            {rate?.cancellation_policies && rate.cancellation_policies.length > 0 && (
                                                                                <MdInfoOutline
                                                                                    size={16}
                                                                                    className={styles.infoBtn}
                                                                                    onClick={() => handleViewPolicy(rate?.cancellation_policies, rate?.currency)}
                                                                                />
                                                                            )}
                                                                        </>
                                                                    );
                                                                })()}
                                                            </div>
                                                        </div>

                                                        {rate?.on_request && (
                                                            <div className={styles.rateDetailsOnrequest}>
                                                                <span className={styles.onRequestBadge}>
                                                                    On Request
                                                                    <Tooltip label="This room is not instantly confirmed and requires availability confirmation from the hotel.">
                                                                        <MdInfoOutline size={14} className='cursor-pointer' />
                                                                    </Tooltip>
                                                                </span>
                                                            </div>
                                                        )}

                                                        <div className={styles.rateRowPrice}>
                                                            <small className={styles.nightsLabel}>
                                                                {totalNights} night{totalNights > 1 ? 's' : ''}
                                                            </small>
                                                            <h4 className={styles.priceMobile}>
                                                                <PriceDisplay price={rate?.price} currency={rate?.currency} />
                                                            </h4>
                                                            {discountOffer.show && (
                                                                <span className={styles.priceStrike}>
                                                                    <PriceDisplay
                                                                        price={discountOffer.suggestedSellingPrice}
                                                                        currency={rate?.currency}
                                                                    />
                                                                </span>
                                                            )}
                                                            <small className={styles.vatText}>VAT and taxes included</small>
                                                        </div>

                                                        <div className={styles.rateRowAction}>
                                                            {selected ? (
                                                                <div className={styles.selectedActions}>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleSelectToggle(room?.id, rate?.rate_key, rate, room)}
                                                                        className={styles.selectedBtn}
                                                                    >
                                                                        <FaCheck size={13} aria-hidden="true" />
                                                                        Selected
                                                                    </button>
                                                                    <select
                                                                        value={selectedRooms.find((r) => isSameRate(r, rate, room))?.qty || 1}
                                                                        onChange={(e) => handleQuantityChange(rate, e.target.value, room)}
                                                                        className={styles.qtySelect}
                                                                        aria-label="Room quantity"
                                                                    >
                                                                        {Array(Number(rate?.allotment)).fill(0).map((_, i) => (
                                                                            <option key={i} value={i + 1}>{i + 1}</option>
                                                                        ))}
                                                                    </select>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleSelectToggle(room?.id, rate?.rate_key, rate, room)}
                                                                        className={styles.removeBtn}
                                                                    >
                                                                        <CiTrash size={18} />
                                                                        <span>Remove</span>
                                                                    </button>
                                                                </div>
                                                            ) : reserveBlocked ? (
                                                                <button
                                                                    type="button"
                                                                    disabled
                                                                    className={styles.reserveBtn}
                                                                    title={singleRateTaken
                                                                        ? 'Only one room rate can be selected'
                                                                        : 'A room is already reserved for these guests'}
                                                                >
                                                                    Select
                                                                </button>
                                                            ) : (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleSelectToggle(room?.id, rate?.rate_key, rate, room)}
                                                                    className={styles.reserveBtn}
                                                                >
                                                                    Select
                                                                </button>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                                );
                                            })}
                                            </RatesSwiper>
                                            {!isMobileRates && room?.rates.length > 2 && (
                                                <button
                                                    type="button"
                                                    onClick={() => toggleRates(index)}
                                                    className={styles.viewMoreBtn}
                                                >
                                                    {expandedRates[index]
                                                        ? <><FaAngleUp className='me-1' />Show less rates</>
                                                        : <><FaAngleDown className='me-1' />View {room.rates.length - 2} more rate{room.rates.length - 2 !== 1 ? 's' : ''}</>
                                                    }
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            ))}
                            {visibleRoomCount < filteredRoomData.length && (
                                <div className={styles.loadMoreWrap}>
                                    <button
                                        type="button"
                                        onClick={() => setVisibleRoomCount(prev => prev + ROOMS_PER_PAGE)}
                                        className={styles.viewMoreBtn}
                                    >
                                        <FaAngleDown className="me-1" />
                                        View more rooms
                                    </button>
                                    <div className={styles.loadMoreMeta}>
                                        Showing {Math.min(visibleRoomCount, filteredRoomData.length)} of {filteredRoomData.length} rooms
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                    {afterRoomsSlot}
                </div>
                <div className={`col-12 col-md-4 ${styles.summaryCol}`}>
                    <RoomSummery selectedRooms={selectedRooms} roomList={roomData} detail={hotelDetail} />
                </div>
            </div>
        </>
    )
}
