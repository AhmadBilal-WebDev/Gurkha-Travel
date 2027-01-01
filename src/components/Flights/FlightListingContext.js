"use client";
import { useCallback, useEffect } from "react";
import moment from "moment";
import { createContext, useContext, useState, useMemo } from "react";
const FlightContext = createContext();
import { getOutboundLegTimes, getSlotForHour } from "./Filters/flightTimeSlots";
import {
    getBookingTripType,
    getFlightPolicySummary,
    getIncludedBaggageSummary,
    groupFlightsByItinerary,
} from "./Checkout/flightHelpers";

// Helper function to calculate total duration including layovers for a set of segments
const calculateTotalDuration = (segments) => {
    if (!segments || segments.length === 0) return 0;
    // const firstSegment = segments[0];
    // const lastSegment = segments[segments.length - 1];
    // const departureTime = new Date(firstSegment.departure.datetime);
    // const arrivalTime = new Date(lastSegment.arrival.datetime);
    const totalTime = segments.reduce((acc, seg, idx) => {
        let time = acc + seg.duration;
        const nextSeg = segments[idx + 1];
        if (nextSeg) {
            time += moment(nextSeg.departure.datetime).diff(moment(seg.arrival.datetime), 'minutes');
        }
        return time;
    }, 0);
    return totalTime;
};

// Helper function to group flight segments into legs based on trip type
const getFlightLegs = (flight) => {
    if (!flight.segments || flight.segments.length === 0) {
        return [];
    }

    const criteriaLegs = flight.search_criteria?.legs || [];
    const tripType = getBookingTripType(flight);

    // Prefer search-criteria destinations so stop counts match how legs are shown in UI
    if ((tripType === 'return' || tripType === 'multi_city') && criteriaLegs.length > 0) {
        const groupedLegs = [];
        let currentSegmentIndex = 0;

        criteriaLegs.forEach((leg) => {
            const legSegments = [];
            const destination = leg.destination;

            while (currentSegmentIndex < flight.segments.length) {
                const segment = flight.segments[currentSegmentIndex];
                legSegments.push(segment);
                currentSegmentIndex++;

                if (segment.arrival?.airport_code === destination) {
                    break;
                }
            }

            if (legSegments.length > 0) {
                groupedLegs.push({ segments: legSegments });
            }
        });

        if (groupedLegs.length > 0) {
            return groupedLegs;
        }
    }

    if (tripType === 'return') {
        // Fallback when search criteria legs are missing
        const midpoint = Math.ceil(flight.segments.length / 2);
        return [
            { segments: flight.segments.slice(0, midpoint) },
            { segments: flight.segments.slice(midpoint) }
        ];
    }

    // One-way / unknown: all segments are one leg
    return [{ segments: flight.segments }];
};

const getFlightStopCategory = (flight) => {
    const legs = getFlightLegs(flight);
    if (!legs.length) return 0;
    const maxStops = Math.max(...legs.map((leg) => Math.max(leg.segments.length - 1, 0)));
    return maxStops >= 2 ? 2 : maxStops;
};

// Helper function to get maximum leg duration for a flight (including layovers)
export const getMaxLegDuration = (flight) => {
    const legs = getFlightLegs(flight);
    if (legs.length === 0) return 0;
    return Math.max(...legs.map(leg => calculateTotalDuration(leg.segments)));
};

const getFlightPrice = (flight) => parseFloat(flight?.pricing?.total_amount || 0);

/**
 * Recommended score: lower is better.
 * Mix of price (60%), duration (25%), stops (15%) — normalized across the list.
 */
export const buildRecommendedScores = (flights = []) => {
    const scores = new Map();
    if (!flights.length) return scores;

    const prices = flights.map(getFlightPrice);
    const durations = flights.map((flight) => getMaxLegDuration(flight));
    const minPrice = Math.min(...prices);
    const maxPrice = Math.max(...prices);
    const minDuration = Math.min(...durations);
    const maxDuration = Math.max(...durations);
    const priceRange = maxPrice - minPrice || 1;
    const durationRange = maxDuration - minDuration || 1;

    flights.forEach((flight, index) => {
        const priceNorm = (getFlightPrice(flight) - minPrice) / priceRange;
        const durationNorm = (getMaxLegDuration(flight) - minDuration) / durationRange;
        const stopsNorm = getFlightStopCategory(flight) / 2;
        const score = (0.6 * priceNorm) + (0.25 * durationNorm) + (0.15 * stopsNorm);
        scores.set(flight, { score, index });
    });

    return scores;
};

export const compareRecommended = (a, b, scores) => {
    const scoreA = scores.get(a)?.score ?? Number.POSITIVE_INFINITY;
    const scoreB = scores.get(b)?.score ?? Number.POSITIVE_INFINITY;
    if (scoreA !== scoreB) return scoreA - scoreB;
    // Tie-break: cheaper, then original order
    const priceDiff = getFlightPrice(a) - getFlightPrice(b);
    if (priceDiff !== 0) return priceDiff;
    return (scores.get(a)?.index ?? 0) - (scores.get(b)?.index ?? 0);
};

// Helper function to calculate total layover time for a set of segments
const calculateLayoverTime = (segments) => {
    if (!segments || segments.length <= 1) return 0;

    let totalLayover = 0;
    for (let i = 0; i < segments.length - 1; i++) {
        const arrivalTime = new Date(segments[i].arrival.datetime);
        const nextDepartureTime = new Date(segments[i + 1].departure.datetime);
        const layover = Math.round((nextDepartureTime - arrivalTime) / (1000 * 60)); // in minutes
        totalLayover += layover;
    }
    return totalLayover;
};

// Helper function to get maximum layover time for a flight
const getMaxLayoverTime = (flight) => {
    const legs = getFlightLegs(flight);
    if (legs.length === 0) return 0;
    return Math.max(...legs.map(leg => calculateLayoverTime(leg.segments)));
};
export function FlightProvider({ children, flights, infiniteScroll = false, initialSort = "recommended" }) {
    const [convertedFlights, setConvertedFlights] = useState([]);

    // Filter states
    const [selectedAirlines, setSelectedAirlines] = useState([]);
    const [selectedStops, setSelectedStops] = useState([]);
    const [selectedCabinClass, setSelectedCabinClass] = useState([]);
    const [selectedBaggageCabin, setSelectedBaggageCabin] = useState(false); // only flights with cabin bag included
    const [selectedBaggageChecked, setSelectedBaggageChecked] = useState(false); // only flights with checked bag included
    const [selectedRefundPolicy, setSelectedRefundPolicy] = useState([]); // refundable | free | non_refundable
    const [selectedChangePolicy, setSelectedChangePolicy] = useState([]); // changeable | free | not_allowed
    const [durationRange, setDurationRange] = useState([0, 1440]); // in minutes
    const [layoverRange, setLayoverRange] = useState([0, 1440]); // in minutes
    const [selectedDepartureSlots, setSelectedDepartureSlots] = useState([]);
    const [selectedArrivalSlots, setSelectedArrivalSlots] = useState([]);
    const [sort, setSort] = useState(initialSort);
    const [minDuration, setMinDuration] = useState(0);
    const [maxDuration, setMaxDuration] = useState(1440);
    const [minLayover, setMinLayover] = useState(0);
    const [maxLayover, setMaxLayover] = useState(1440);
    const [currentPage, setCurrentPage] = useState(1);
    const [visibleCount, setVisibleCount] = useState(10);
    const itemsPerPage = 10;
    useEffect(() => {
        // New search / new results → clear previously applied filters
        setSelectedAirlines([]);
        setSelectedStops([]);
        setSelectedCabinClass([]);
        setSelectedBaggageCabin(false);
        setSelectedBaggageChecked(false);
        setSelectedRefundPolicy([]);
        setSelectedChangePolicy([]);
        setSort(initialSort);
        setSelectedDepartureSlots([]);
        setSelectedArrivalSlots([]);
        setCurrentPage(1);
        setVisibleCount(10);

        if (flights && flights.length > 0) {
            // Calculate duration ranges including layovers
            const durations = flights.map(flight => getMaxLegDuration(flight));
            const minDur = Math.min(...durations);
            const maxDur = Math.max(...durations);
            setMinDuration(minDur);
            setMaxDuration(maxDur);
            setDurationRange([minDur, maxDur]);

            // Calculate layover time ranges
            const layovers = flights.map(flight => getMaxLayoverTime(flight));
            const minLay = Math.min(...layovers);
            const maxLay = Math.max(...layovers);
            setMinLayover(minLay);
            setMaxLayover(maxLay);
            setLayoverRange([minLay, maxLay]);

            setConvertedFlights(flights);
        } else {
            setConvertedFlights([]);
            setMinDuration(0);
            setMaxDuration(1440);
            setDurationRange([0, 1440]);
            setMinLayover(0);
            setMaxLayover(1440);
            setLayoverRange([0, 1440]);
        }
    }, [flights, initialSort]);

    const resetFilters = () => {
        setSelectedAirlines([]);
        setSelectedStops([]);
        setSelectedCabinClass([]);
        setSelectedBaggageCabin(false);
        setSelectedBaggageChecked(false);
        setSelectedRefundPolicy([]);
        setSelectedChangePolicy([]);
        setSort(initialSort);
        setDurationRange([minDuration, maxDuration]);
        setLayoverRange([minLayover, maxLayover]);
        setSelectedDepartureSlots([]);
        setSelectedArrivalSlots([]);
        setCurrentPage(1);
        setVisibleCount(10);
    };


    const applyFlightFilters = (
        flightList,
        {
            selectedAirlines: airlinesOverride,
            selectedStops: stopsOverride,
            selectedCabinClass: cabinOverride,
            selectedBaggageCabin: bagCabinOverride,
            selectedBaggageChecked: bagCheckedOverride,
            selectedRefundPolicy: refundOverride,
            selectedChangePolicy: changeOverride,
            durationRange: durationOverride,
            layoverRange: layoverOverride,
            selectedDepartureSlots: depSlotsOverride,
            selectedArrivalSlots: arrSlotsOverride,
        } = {}
    ) => {
        const airlines = airlinesOverride ?? selectedAirlines;
        const stops = stopsOverride ?? selectedStops;
        const cabinClass = cabinOverride ?? selectedCabinClass;
        const bagCabin = bagCabinOverride ?? selectedBaggageCabin;
        const bagChecked = bagCheckedOverride ?? selectedBaggageChecked;
        const refundPolicy = refundOverride ?? selectedRefundPolicy;
        const changePolicy = changeOverride ?? selectedChangePolicy;
        const activeDuration = durationOverride ?? durationRange;
        const activeLayover = layoverOverride ?? layoverRange;
        const depSlots = depSlotsOverride ?? selectedDepartureSlots;
        const arrSlots = arrSlotsOverride ?? selectedArrivalSlots;

        let result = [...flightList];

        if (airlines.length > 0) {
            const selected = new Set(
                airlines.map((c) => String(c || '').trim().toUpperCase()).filter(Boolean),
            );
            result = result.filter((flight) =>
                flight.segments?.some((segment) => {
                    // Match the marketed airline shown on the listing card and details.
                    const code = String(
                        segment.airline?.code || segment.operating_airline?.code || '',
                    )
                        .trim()
                        .toUpperCase();
                    return Boolean(code) && selected.has(code);
                })
            );
        }

        if (stops.length > 0) {
            result = result.filter((flight) => {
                if (!flight.segments) return false;
                return stops.includes(getFlightStopCategory(flight));
            });
        }

        if (cabinClass.length > 0) {
            result = result.filter((flight) =>
                flight.segments?.some((segment) =>
                    cabinClass.includes(segment.cabin_class?.name)
                )
            );
        }

        if (bagCabin || bagChecked) {
            result = result.filter((flight) => {
                const baggage = getIncludedBaggageSummary(flight);
                if (bagCabin && !baggage.hasCabin) return false;
                if (bagChecked && !baggage.hasChecked) return false;
                return true;
            });
        }

        if (refundPolicy.length > 0 || changePolicy.length > 0) {
            const matchesRefund = (policy) => {
                if (!refundPolicy.length) return true;
                return refundPolicy.some((sel) => {
                    if (sel === 'refundable') return policy.refundAllowed;
                    if (sel === 'free') return policy.refundFree;
                    if (sel === 'non_refundable') return !policy.refundAllowed;
                    return false;
                });
            };

            const matchesChange = (policy) => {
                if (!changePolicy.length) return true;
                return changePolicy.some((sel) => {
                    if (sel === 'changeable') return policy.changeAllowed;
                    if (sel === 'free') return policy.changeFree;
                    if (sel === 'not_allowed') return !policy.changeAllowed;
                    return false;
                });
            };

            result = result.filter((flight) => {
                const policy = getFlightPolicySummary(flight);
                return matchesRefund(policy) && matchesChange(policy);
            });
        }

        result = result.filter((flight) => {
            const totalDuration = getMaxLegDuration(flight);
            return totalDuration >= activeDuration[0] && totalDuration <= activeDuration[1];
        });

        result = result.filter((flight) => {
            const totalLayover = getMaxLayoverTime(flight);
            return totalLayover >= activeLayover[0] && totalLayover <= activeLayover[1];
        });

        if (depSlots.length > 0) {
            result = result.filter((flight) => {
                const legTimes = getOutboundLegTimes(flight, getFlightLegs);
                if (!legTimes) return false;
                return depSlots.includes(getSlotForHour(legTimes.departureHour));
            });
        }

        if (arrSlots.length > 0) {
            result = result.filter((flight) => {
                const legTimes = getOutboundLegTimes(flight, getFlightLegs);
                if (!legTimes) return false;
                return arrSlots.includes(getSlotForHour(legTimes.arrivalHour));
            });
        }

        return result;
    };

    const countMatchingFlights = useCallback(
        (draft = {}) => groupFlightsByItinerary(applyFlightFilters(convertedFlights, draft)).length,
        [
            convertedFlights,
            selectedAirlines,
            selectedStops,
            selectedCabinClass,
            selectedBaggageCabin,
            selectedBaggageChecked,
            selectedRefundPolicy,
            selectedChangePolicy,
            durationRange,
            layoverRange,
            selectedDepartureSlots,
            selectedArrivalSlots,
            minDuration,
            maxDuration,
            minLayover,
            maxLayover,
        ]
    );

    const filteredFlights = useMemo(() => {
        const result = applyFlightFilters(convertedFlights);

        if (sort === "price-asc") {
            result.sort((a, b) => getFlightPrice(a) - getFlightPrice(b));
        } else if (sort === "price-desc") {
            result.sort((a, b) => getFlightPrice(b) - getFlightPrice(a));
        } else if (sort === "duration-asc") {
            result.sort((a, b) => getMaxLegDuration(a) - getMaxLegDuration(b));
        } else if (sort === "recommended") {
            const scores = buildRecommendedScores(result);
            result.sort((a, b) => compareRecommended(a, b, scores));
        }

        return result;
    }, [convertedFlights, selectedAirlines, selectedStops, selectedCabinClass, selectedBaggageCabin, selectedBaggageChecked, selectedRefundPolicy, selectedChangePolicy, durationRange, layoverRange, selectedDepartureSlots, selectedArrivalSlots, sort]);

    // Group identical itineraries so listing cards/counts stay in sync
    const groupedAllFlights = useMemo(
        () => groupFlightsByItinerary(convertedFlights),
        [convertedFlights]
    );

    const groupedFilteredFlights = useMemo(
        () => groupFlightsByItinerary(filteredFlights),
        [filteredFlights]
    );

    const allFlightRepresentatives = useMemo(
        () => groupedAllFlights.map((group) => group.representative),
        [groupedAllFlights]
    );

    const filteredFlightRepresentatives = useMemo(
        () => groupedFilteredFlights.map((group) => group.representative),
        [groupedFilteredFlights]
    );

    const totalPages = Math.ceil(groupedFilteredFlights.length / itemsPerPage);
    const paginatedFlightGroups = useMemo(() => {
        const startIndex = (currentPage - 1) * itemsPerPage;
        return groupedFilteredFlights.slice(startIndex, startIndex + itemsPerPage);
    }, [groupedFilteredFlights, currentPage]);

    const visibleFlightGroups = useMemo(() => {
        return groupedFilteredFlights.slice(0, visibleCount);
    }, [groupedFilteredFlights, visibleCount]);

    const pageFlightGroups = infiniteScroll ? visibleFlightGroups : paginatedFlightGroups;

    const hasMore = infiniteScroll && visibleCount < groupedFilteredFlights.length;

    const loadMore = () => {
        if (!infiniteScroll) return;
        setVisibleCount((prev) => Math.min(prev + itemsPerPage, groupedFilteredFlights.length));
    };

    const handleSetCurrentPage = (pageOrFn) => {
        setCurrentPage(prev => {
            const next = typeof pageOrFn === 'function' ? pageOrFn(prev) : pageOrFn;
            if (infiniteScroll) {
                setVisibleCount(next * itemsPerPage);
            }
            return next;
        });
    };

    useEffect(() => {
        if (!infiniteScroll) return;
        setVisibleCount(10);
        setCurrentPage(1);
    }, [
        infiniteScroll,
        selectedAirlines,
        selectedStops,
        selectedCabinClass,
        selectedBaggageCabin,
        selectedBaggageChecked,
        selectedRefundPolicy,
        selectedChangePolicy,
        durationRange,
        layoverRange,
        selectedDepartureSlots,
        selectedArrivalSlots,
        sort,
        convertedFlights.length,
    ]);
    // Unique airlines with counts — group by IATA code so aliases
    // (e.g. Saudia / Saudi Arabian Airlines) appear once
    const airlinesWithCounts = useMemo(() => {
        const airlineCounts = {};

        allFlightRepresentatives.forEach((flight) => {
            const seenInFlight = new Set();

            flight.segments?.forEach((segment) => {
                const rawCode =
                    segment.airline?.code || segment.operating_airline?.code || '';
                const rawName =
                    segment.airline?.name || segment.operating_airline?.name || '';
                const code = String(rawCode).trim().toUpperCase();
                const name = String(rawName).trim() || code;
                if (!code && !name) return;

                const groupKey = code || name.toLowerCase();
                if (seenInFlight.has(groupKey)) return;
                seenInFlight.add(groupKey);

                if (!airlineCounts[groupKey]) {
                    airlineCounts[groupKey] = {
                        code: code || name,
                        name,
                        nameCounts: { [name]: 1 },
                        codes: new Set(code ? [code] : []),
                        count: 0,
                    };
                } else {
                    if (code) {
                        airlineCounts[groupKey].codes.add(code);
                        if (
                            code.length === 2 &&
                            String(airlineCounts[groupKey].code).length !== 2
                        ) {
                            airlineCounts[groupKey].code = code;
                        }
                    }
                    if (name) {
                        airlineCounts[groupKey].nameCounts[name] =
                            (airlineCounts[groupKey].nameCounts[name] || 0) + 1;
                    }
                }
                airlineCounts[groupKey].count++;
            });
        });

        return Object.values(airlineCounts)
            .map(({ code, name, nameCounts, codes, count }) => {
                const bestName =
                    Object.entries(nameCounts || { [name]: 1 }).sort(
                        (a, b) =>
                            b[1] - a[1] ||
                            a[0].length - b[0].length ||
                            a[0].localeCompare(b[0]),
                    )[0]?.[0] ||
                    name ||
                    code;

                return {
                    code,
                    name: bestName || code,
                    codes: codes.size ? [...codes] : [code],
                    count,
                };
            })
            .sort((a, b) => a.name.localeCompare(b.name));
    }, [allFlightRepresentatives]);

    // Get stops with counts
    const stopsWithCounts = useMemo(() => {
        const stopCounts = { 0: 0, 1: 0, 2: 0 };
        allFlightRepresentatives.forEach((flight) => {
            if (!flight.segments) return;
            stopCounts[getFlightStopCategory(flight)]++;
        });
        return stopCounts;
    }, [allFlightRepresentatives]);

    const flightTimeSlotData = useMemo(() => {
        const departure = {};
        const arrival = {};
        let currency = 'GBP';

        allFlightRepresentatives.forEach((flight) => {
            const legTimes = getOutboundLegTimes(flight, getFlightLegs);
            if (!legTimes) return;

            currency = flight.pricing?.currency || currency;
            const price = parseFloat(flight.pricing?.total_amount || 0);
            const depSlot = getSlotForHour(legTimes.departureHour);
            const arrSlot = getSlotForHour(legTimes.arrivalHour);

            [depSlot, arrSlot].forEach((slotId, index) => {
                const bucket = index === 0 ? departure : arrival;
                if (!bucket[slotId]) {
                    bucket[slotId] = { minPrice: price, count: 1 };
                } else {
                    bucket[slotId].count += 1;
                    bucket[slotId].minPrice = Math.min(bucket[slotId].minPrice, price);
                }
            });
        });

        return { departure, arrival, currency };
    }, [allFlightRepresentatives]);

    const flightTimeRoute = useMemo(() => {
        const firstFlight = allFlightRepresentatives[0];
        if (!firstFlight) return null;
        return getOutboundLegTimes(firstFlight, getFlightLegs);
    }, [allFlightRepresentatives]);

    // Get cabin classes with counts
    const cabinClassesWithCounts = useMemo(() => {
        const classCounts = {};
        allFlightRepresentatives.forEach((flight) => {
            flight.segments?.forEach((segment) => {
                const cabinClass = segment.cabin_class?.name;
                if (cabinClass) {
                    classCounts[cabinClass] = (classCounts[cabinClass] || 0) + 1;
                }
            });
        });
        return Object.entries(classCounts).map(([name, count]) => ({ name, count }));
    }, [allFlightRepresentatives]);

    return (
        <FlightContext.Provider
            value={{
                flights: pageFlightGroups.map((group) => group.representative),
                flightGroups: pageFlightGroups,
                totalFlights: groupedFilteredFlights.length,
                allFlights: allFlightRepresentatives,
                filteredFlights: filteredFlightRepresentatives,
                totalPages,
                currentPage,
                setCurrentPage: handleSetCurrentPage,
                hasMore,
                loadMore,
                itemsPerPage,
                // Filter states
                selectedAirlines,
                setSelectedAirlines,
                selectedStops,
                setSelectedStops,
                selectedCabinClass,
                setSelectedCabinClass,
                selectedBaggageCabin,
                setSelectedBaggageCabin,
                selectedBaggageChecked,
                setSelectedBaggageChecked,
                selectedRefundPolicy,
                setSelectedRefundPolicy,
                selectedChangePolicy,
                setSelectedChangePolicy,
                durationRange,
                setDurationRange,
                layoverRange,
                setLayoverRange,
                selectedDepartureSlots,
                setSelectedDepartureSlots,
                selectedArrivalSlots,
                setSelectedArrivalSlots,
                sort,
                setSort,
                minDuration,
                maxDuration,
                minLayover,
                maxLayover,
                // Data for filters
                airlinesWithCounts,
                stopsWithCounts,
                cabinClassesWithCounts,
                flightTimeSlotData,
                flightTimeRoute,
                resetFilters,
                countMatchingFlights,
            }}
        >
            {children}
        </FlightContext.Provider>
    );
}

export function useFlightList() {
    return useContext(FlightContext);
}
