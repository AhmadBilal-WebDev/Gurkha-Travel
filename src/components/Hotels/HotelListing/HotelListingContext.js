"use client";
import { useEffect, useCallback, useRef } from "react";
import { createContext, useContext, useState, useMemo } from "react";
const HotelListContext = createContext();
import { ConvertPrice } from "@/components/Currency/ConvertPrice";
import { useCurrency } from "@/util/currency";
import { groupSimilarHotels } from "@/util/groupSimilarHotels";
import { boardMatchesMealFilters, isAllMealFiltersSelected } from "@/util/normalizeMealType";
import { isProvider } from "@/util/ProviderCodeList";
import {
    getDisplayedRate,
    getHotelGuestRating,
    hotelHasDiscountOffer,
    hotelMatchesGuestRating,
    normalizePropertyType,
} from "@/util/hotelListingHelpers";

function getHolyCity(city, location) {
    const text = `${city || ""} ${location || ""}`.toLowerCase();
    if (text.includes("makkah") || text.includes("mecca") || text.includes("makka")) {
        return "makkah";
    }
    if (
        text.includes("madinah") ||
        text.includes("medina") ||
        text.includes("madina") ||
        text.includes("al-madinah")
    ) {
        return "madinah";
    }
    return null;
}

function getDistanceLandmarkLabel(holyCity) {
    return holyCity === "madinah" ? "from Al-Masjid an-Nabawi" : "from Masjid al-Haram";
}

function getDistanceFilterTitle(holyCity) {
    return holyCity === "madinah"
        ? "Distance from Al-Masjid an-Nabawi"
        : "Distance from Masjid al-Haram";
}

function parseDistanceStringToMeters(distanceStr) {
    if (!distanceStr) return null;
    const match = String(distanceStr).match(/([\d.]+)\s*(m|km)/i);
    if (!match) return null;
    const value = parseFloat(match[1]);
    return match[2].toLowerCase() === "km" ? Math.round(value * 1000) : Math.round(value);
}

function normalizeCity(city) {
    if (!city) return city;
    const c = String(city).toLowerCase();
    if (c === "makkah") return "Makkah";
    if (c === "madinah" || c === "madina") return "Madinah";
    return city.charAt(0).toUpperCase() + city.slice(1);
}

function cacheEntryFromResult(r) {
    if (r && !r.error) {
        return {
            loading: false,
            distance: r.distance,
            walking: r.walking,
            difficulty: r.difficulty,
            distanceMeters: parseDistanceStringToMeters(r.distance),
        };
    }
    return { loading: false, error: true };
}

const BULK_ROUTE_BATCH_SIZE = 10;

function parseDistanceRange(rangeStr) {
    switch (rangeStr) {
        case "0-500":
            return [0, 500];
        case "500-1000":
            return [500, 1000];
        case "1000-2000":
            return [1000, 2000];
        case "2000+":
            return [2000, Infinity];
        default:
            return null;
    }
}

function hotelMatchesDistance(distanceMeters, selectedDistances) {
    if (!selectedDistances?.length) return true;
    return selectedDistances.some((key) => {
        const range = parseDistanceRange(key);
        return range && distanceMeters >= range[0] && distanceMeters <= range[1];
    });
}

export function HotelListProvider({ children, hotels, place, city, location }) {
    const [convertedHotels, setConvertedHotels] = useState([]);
    const [search, setSearch] = useState(null);
    const { currency, rates } = useCurrency();
    const [star, setStar] = useState([]);
    const [sort, setSort] = useState("recommended");
    const [meal, setMeal] = useState([]);
    const [propertyType, setPropertyType] = useState([]);
    const [discountOnly, setDiscountOnly] = useState(false);
    const [guestRating, setGuestRating] = useState([]);
    const [distances, setDistances] = useState([]);
    const [distanceCache, setDistanceCache] = useState({});
    const [minPrice, setMinPrice] = useState(0);
    const [maxPrice, setMaxPrice] = useState(0);
    const [resetPrice, setResetPrice] = useState(0);
    const [priceRange, setPriceRange] = useState([0, 0]);
    const [visibleCount, setVisibleCount] = useState(10);
    const itemsPerPage = 10;
    const holyCity = getHolyCity(city, location);
    const isMakkah = holyCity === "makkah";
    const isMadinah = holyCity === "madinah";
    const showDistance = Boolean(holyCity);
    const distanceLandmarkLabel = getDistanceLandmarkLabel(holyCity);
    const distanceFilterTitle = getDistanceFilterTitle(holyCity);
    const distanceFetchStarted = useRef(new Set());
    const distanceFetchGeneration = useRef(0);

    useEffect(() => {
        if (hotels && hotels.length > 0) {
            const hotelListNew = hotels.map((item) => {
                const { newcurrency, newprice } = ConvertPrice(item.metadata?.min_price, item.metadata?.currency, currency, rates);
                return {
                    ...item,
                    'currency': newcurrency,
                    'price': newprice,
                };
            });
            const prices = hotelListNew.map((h) => h?.price);
            const min = Math.min(...prices);
            const max = Math.max(...prices);
            setMinPrice(min);
            setMaxPrice(max);
            setPriceRange([min, max]);
            setConvertedHotels(hotelListNew);
        } else {
            setConvertedHotels([]);
        }
    }, [hotels, rates, currency]);

    /**
     * Fetch distances in batches of 10 via POST /api/bulk-route
     * body: { hotels: [{ hotel, city, lat, lon }, ...] }
     * response: { total, results: [...] } — mapped back by request index
     */
    const fetchBulkDistances = useCallback(async (hotelItems = [], generation) => {
        const toFetch = hotelItems.filter(
            (item) => item?.id && !distanceFetchStarted.current.has(item.id)
        );
        if (!toFetch.length) return;

        const loadingMap = {};
        toFetch.forEach((item) => {
            distanceFetchStarted.current.add(item.id);
            loadingMap[item.id] = { loading: true };
        });
        setDistanceCache((prev) => ({ ...prev, ...loadingMap }));

        for (let i = 0; i < toFetch.length; i += BULK_ROUTE_BATCH_SIZE) {
            if (generation !== distanceFetchGeneration.current) return;

            const batch = toFetch.slice(i, i + BULK_ROUTE_BATCH_SIZE);
            try {
                const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/bulk-route`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        hotels: batch.map(({ hotel, city, lat, lon }) => ({
                            hotel,
                            city: normalizeCity(city),
                            lat,
                            lon,
                        })),
                    }),
                });
                const json = await res.json();

                // Ignore stale responses after a new search / city change
                if (generation !== distanceFetchGeneration.current) return;

                const results = Array.isArray(json?.results) ? json.results : [];
                const updates = {};
                batch.forEach((item, idx) => {
                    updates[item.id] = cacheEntryFromResult(results[idx]);
                });
                setDistanceCache((prev) => ({ ...prev, ...updates }));
            } catch {
                if (generation !== distanceFetchGeneration.current) return;
                const updates = {};
                batch.forEach((item) => {
                    updates[item.id] = { loading: false, error: true };
                });
                setDistanceCache((prev) => ({ ...prev, ...updates }));
            }
        }
    }, []);

    // Clear distance state on city change, or when a new search resets results to empty
    useEffect(() => {
        distanceFetchGeneration.current += 1;
        setDistances([]);
        setDistanceCache({});
        distanceFetchStarted.current = new Set();
    }, [holyCity]);

    useEffect(() => {
        if (hotels?.length) return;
        distanceFetchGeneration.current += 1;
        setDistances([]);
        setDistanceCache({});
        distanceFetchStarted.current = new Set();
    }, [hotels]);

    // Fetch distances in batches of 10 as hotels (and coords) become available
    useEffect(() => {
        if (!holyCity || !convertedHotels?.length) return;

        const generation = distanceFetchGeneration.current;
        const hotels = [];

        convertedHotels.forEach((h) => {
            const id = h?.id;
            if (!id || !h?.name || distanceFetchStarted.current.has(id)) return;

            hotels.push({
                id,
                hotel: [h.name, h?.location?.address].filter(Boolean).join(", "),
                city: holyCity,
                lat: h?.location?.latitude ?? null,
                lon: h?.location?.longitude ?? null,
            });
        });

        fetchBulkDistances(hotels, generation);
    }, [holyCity, convertedHotels, fetchBulkDistances]);

    const resetPriceRange = () => {
        setPriceRange([minPrice, maxPrice]);
        setResetPrice((prev) => prev + 1);
    };

    const availablePropertyTypes = useMemo(() => {
        const types = new Set();
        convertedHotels.forEach((h) => {
            const type = normalizePropertyType(h?.metadata?.property_type);
            if (type) types.add(type);
        });
        return [...types].sort((a, b) => a.localeCompare(b));
    }, [convertedHotels]);

    const showPropertyType = availablePropertyTypes.length > 0;

    const showDiscountFilter = useMemo(
        () => convertedHotels.some((h) => hotelHasDiscountOffer(h)),
        [convertedHotels]
    );

    const showGuestRating = useMemo(
        () => convertedHotels.some((h) => getHotelGuestRating(h) != null),
        [convertedHotels]
    );

    useEffect(() => {
        if (!showPropertyType) {
            setPropertyType([]);
            return;
        }
        setPropertyType((prev) =>
            prev.filter((type) => availablePropertyTypes.includes(type))
        );
    }, [showPropertyType, availablePropertyTypes]);

    useEffect(() => {
        if (!showDiscountFilter) setDiscountOnly(false);
    }, [showDiscountFilter]);

    useEffect(() => {
        if (!showGuestRating) setGuestRating([]);
    }, [showGuestRating]);

    const resetFilters = () => {
        setSearch(null);
        setStar([]);
        setMeal([]);
        setPropertyType([]);
        setDiscountOnly(false);
        setGuestRating([]);
        setDistances([]);
        setSort("recommended");
        resetPriceRange();
        setVisibleCount(10);
    };


    function getNameMatchScore(query, hotelName) {
        if (!query || !hotelName) return 0;
        const q = query.toLowerCase().trim();
        const name = hotelName.toLowerCase().trim();
        if (!q || !name) return 0;
        if (name === q) return 100;
        if (name.startsWith(q)) return 80;
        if (name.split(/[\s\-_/]+/).some((word) => word.startsWith(q))) return 60;
        if (name.includes(q)) return 40;
        return 0;
    }

    function getPlaceExactMatchScore(place, hotelName) {
        if (!place || !hotelName) return 0;
        if (hotelName.toLowerCase().trim() === place.toLowerCase().trim()) return 100;
        return 0;
    }

    const applySecondaryFilters = (
        hotelList,
        {
            includeDistance = true,
            includeStar = true,
            includeMeal = true,
            includePropertyType = true,
            includeDiscount = true,
            includeGuestRating = true,
            priceRange: priceOverride,
            star: starOverride,
            meal: mealOverride,
            propertyType: propertyTypeOverride,
            discountOnly: discountOnlyOverride,
            guestRating: guestRatingOverride,
            distances: distancesOverride,
        } = {}
    ) => {
        const activePrice = priceOverride ?? priceRange;
        const activeStar = starOverride ?? star;
        const activeMeal = mealOverride ?? meal;
        const activePropertyType = propertyTypeOverride ?? propertyType;
        const activeDiscountOnly = discountOnlyOverride ?? discountOnly;
        const activeGuestRating = guestRatingOverride ?? guestRating;
        const activeDistances = distancesOverride ?? distances;
        let filtered = [...hotelList];

        filtered = filtered.filter(
            (h) => h.price >= activePrice[0] && h.price <= activePrice[1]
        );

        if (includeStar && activeStar.length > 0) {
            filtered = filtered.filter((h) => {
                const starValue = Math.round(Number(h.metadata?.stars));
                const isNumericStar = !isNaN(starValue) && starValue >= 1 && starValue <= 5;

                if (activeStar.includes(0) && (!isNumericStar)) {
                    return true;
                }

                return activeStar.includes(starValue);
            });
        }

        if (includeMeal && activeMeal.length > 0 && !isAllMealFiltersSelected(activeMeal)) {
            // Match the rate whose price is shown on the listing card
            filtered = filtered.filter((h) =>
                boardMatchesMealFilters(
                    getDisplayedRate(h)?.board_name,
                    activeMeal
                )
            );
        }

        if (includePropertyType && activePropertyType.length > 0) {
            filtered = filtered.filter((h) => {
                const type = normalizePropertyType(h?.metadata?.property_type);
                return type && activePropertyType.includes(type);
            });
        }

        if (includeDiscount && activeDiscountOnly) {
            filtered = filtered.filter((h) => hotelHasDiscountOffer(h));
        }

        if (includeGuestRating && activeGuestRating.length > 0) {
            filtered = filtered.filter((h) =>
                hotelMatchesGuestRating(h, activeGuestRating)
            );
        }

        if (includeDistance && showDistance && activeDistances.length > 0) {
            filtered = filtered.filter((h) => {
                const dist = distanceCache[h?.id];
                // Only count resolved distances so facet counts match "properties found"
                if (!dist || dist.loading || dist.error || dist.distanceMeters == null) return false;
                return hotelMatchesDistance(dist.distanceMeters, activeDistances);
            });
        }

        return filtered;
    };

    const countMatchingHotels = useCallback(
        ({
            search: draftSearch = null,
            star: draftStar = [],
            meal: draftMeal = [],
            propertyType: draftPropertyType = [],
            discountOnly: draftDiscountOnly = false,
            guestRating: draftGuestRating = [],
            distances: draftDistances = [],
            priceRange: draftPriceRange = priceRange,
        } = {}) => {
            const searchQuery = draftSearch?.trim() || "";
            let list = convertedHotels;

            if (searchQuery) {
                list = convertedHotels.filter(
                    (h) => getNameMatchScore(searchQuery, h.name) > 0
                );
            }

            const filtered = applySecondaryFilters(list, {
                priceRange: draftPriceRange,
                star: draftStar,
                meal: draftMeal,
                propertyType: draftPropertyType,
                discountOnly: draftDiscountOnly,
                guestRating: draftGuestRating,
                distances: draftDistances,
            });

            return groupSimilarHotels(filtered).length;
        },
        [
            convertedHotels,
            priceRange,
            star,
            meal,
            propertyType,
            discountOnly,
            guestRating,
            distances,
            distanceCache,
            showDistance,
            minPrice,
            maxPrice,
        ]
    );

    const sortByOption = (a, b) => {
        if (sort === "recommended") return 0;
        if (sort === "price-asc") return a?.price - b?.price;
        if (sort === "price-desc") return b?.price - a?.price;
        if (sort === "name-asc") return a.name.localeCompare(b.name);
        return 0;
    };

    const sortByNameAndPlace = (hotels, placeQuery) => {
        return [...hotels].sort((a, b) => {
            const scoreA = placeQuery ? getPlaceExactMatchScore(placeQuery, a.name) : 0;
            const scoreB = placeQuery ? getPlaceExactMatchScore(placeQuery, b.name) : 0;
            if (scoreB !== scoreA) return scoreB - scoreA;
            if (isProvider(a, "custom") && !isProvider(b, "custom")) return -1;
            if (!isProvider(a, "custom") && isProvider(b, "custom")) return 1;
            return sortByOption(a, b);
        });
    };

    const filteredHotels = useMemo(() => {
        const searchQuery = search?.trim() || "";
        const placeQuery = place?.trim() || "";

        if (searchQuery) {
            const nameMatchedHotels = convertedHotels.filter(
                (h) => getNameMatchScore(searchQuery, h.name) > 0
            );
            const filteredMatches = applySecondaryFilters(nameMatchedHotels);

            return [...filteredMatches].sort((a, b) => {
                const scoreDiff =
                    getNameMatchScore(searchQuery, b.name) -
                    getNameMatchScore(searchQuery, a.name);
                if (scoreDiff !== 0) return scoreDiff;
                if (isProvider(a, "custom") && !isProvider(b, "custom")) return -1;
                if (!isProvider(a, "custom") && isProvider(b, "custom")) return 1;
                return sortByOption(a, b);
            });
        }

        let result = applySecondaryFilters(convertedHotels);

        if (placeQuery) {
            result = sortByNameAndPlace(result, placeQuery);
        } else if (sort !== "recommended") {
            result = [...result].sort(sortByOption);
        }

        return result;
    }, [convertedHotels, search, priceRange, star, meal, propertyType, discountOnly, guestRating, distances, distanceCache, showDistance, sort, place, minPrice, maxPrice]);

    // Facet counts must use the same grouping as "properties found"
    const distanceCounts = useMemo(() => {
        const counts = { "0-500": 0, "500-1000": 0, "1000-2000": 0, "2000+": 0 };
        if (!showDistance) return counts;

        const baseHotels = applySecondaryFilters(convertedHotels, { includeDistance: false });
        const groupedBase = groupSimilarHotels(baseHotels);

        groupedBase.forEach((h) => {
            const dist = distanceCache[h?.id];
            if (!dist || dist.loading || dist.error || dist.distanceMeters == null) return;
            const meters = dist.distanceMeters;
            if (meters >= 0 && meters <= 500) counts["0-500"] += 1;
            if (meters >= 500 && meters <= 1000) counts["500-1000"] += 1;
            if (meters >= 1000 && meters <= 2000) counts["1000-2000"] += 1;
            if (meters >= 2000) counts["2000+"] += 1;
        });
        return counts;
    }, [convertedHotels, priceRange, star, meal, propertyType, discountOnly, guestRating, distanceCache, showDistance, minPrice, maxPrice]);

    const starCounts = useMemo(() => {
        const counts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0, 0: 0 };
        // Filter-then-group per rating so facet count matches "properties found"
        // when that rating is selected (grouping after filter, same as results).
        const baseHotels = applySecondaryFilters(convertedHotels, { includeStar: false });

        const matchesRating = (hotel, rating) => {
            const starValue = Math.round(Number(hotel.metadata?.stars));
            const isNumericStar = !isNaN(starValue) && starValue >= 1 && starValue <= 5;
            if (rating === 0) return !isNumericStar;
            return isNumericStar && starValue === rating;
        };

        [5, 4, 3, 2, 1, 0].forEach((rating) => {
            const matching = baseHotels.filter((h) => matchesRating(h, rating));
            counts[rating] = groupSimilarHotels(matching).length;
        });

        return counts;
    }, [convertedHotels, priceRange, meal, propertyType, discountOnly, guestRating, distances, distanceCache, showDistance, minPrice, maxPrice]);

    const mealCounts = useMemo(() => {
        const mealOptions = ["room only", "breakfast", "bed and breakfast", "half board", "full board"];
        const counts = {};
        mealOptions.forEach((mealType) => {
            counts[mealType] = 0;
        });

        const baseHotels = applySecondaryFilters(convertedHotels, { includeMeal: false });
        mealOptions.forEach((mealType) => {
            const matching = baseHotels.filter((h) =>
                boardMatchesMealFilters(getDisplayedRate(h)?.board_name, [mealType])
            );
            counts[mealType] = groupSimilarHotels(matching).length;
        });
        return counts;
    }, [convertedHotels, priceRange, star, propertyType, discountOnly, guestRating, distances, distanceCache, showDistance, minPrice, maxPrice]);

    const propertyTypeCounts = useMemo(() => {
        const counts = {};
        availablePropertyTypes.forEach((type) => {
            counts[type] = 0;
        });
        if (!showPropertyType) return counts;

        const baseHotels = applySecondaryFilters(convertedHotels, { includePropertyType: false });
        availablePropertyTypes.forEach((type) => {
            const matching = baseHotels.filter(
                (h) => normalizePropertyType(h?.metadata?.property_type) === type
            );
            counts[type] = groupSimilarHotels(matching).length;
        });
        return counts;
    }, [convertedHotels, availablePropertyTypes, showPropertyType, priceRange, star, meal, discountOnly, guestRating, distances, distanceCache, showDistance, minPrice, maxPrice]);

    const discountCount = useMemo(() => {
        if (!showDiscountFilter) return 0;
        const baseHotels = applySecondaryFilters(convertedHotels, { includeDiscount: false });
        return groupSimilarHotels(baseHotels.filter((h) => hotelHasDiscountOffer(h))).length;
    }, [convertedHotels, showDiscountFilter, priceRange, star, meal, propertyType, guestRating, distances, distanceCache, showDistance, minPrice, maxPrice]);

    const guestRatingCounts = useMemo(() => {
        const counts = { 9: 0, 8: 0, 7: 0, 6: 0 };
        if (!showGuestRating) return counts;

        const baseHotels = applySecondaryFilters(convertedHotels, { includeGuestRating: false });
        [9, 8, 7, 6].forEach((threshold) => {
            const matching = baseHotels.filter((h) =>
                hotelMatchesGuestRating(h, [threshold])
            );
            counts[threshold] = groupSimilarHotels(matching).length;
        });
        return counts;
    }, [convertedHotels, showGuestRating, priceRange, star, meal, propertyType, discountOnly, distances, distanceCache, showDistance, minPrice, maxPrice]);

    useEffect(() => {
        setVisibleCount(10);
    }, [search, star, meal, propertyType, discountOnly, guestRating, distances, priceRange, sort]);

    // Same grouping as listing cards — suggestions show only displayed hotel names
    const hotelNames = useMemo(
        () =>
            [
                ...new Set(
                    groupSimilarHotels(convertedHotels)
                        .map((h) => h?.name)
                        .filter(Boolean)
                ),
            ].sort((a, b) => a.localeCompare(b)),
        [convertedHotels]
    );

    const groupedHotels = useMemo(
        () => groupSimilarHotels(filteredHotels),
        [filteredHotels]
    );

    const visibleHotels = useMemo(() => {
        return groupedHotels.slice(0, visibleCount);
    }, [groupedHotels, visibleCount]);

    const hasMore = visibleCount < groupedHotels.length;

    const loadMore = () => {
        setVisibleCount(prev => Math.min(prev + itemsPerPage, groupedHotels.length));
    };

    return (
        <HotelListContext.Provider
            value={{
                hotels: visibleHotels,
                filteredHotels,
                totalHotels: groupedHotels.length,
                setSearch,
                setPriceRange,
                setStar,
                setSort,
                setMeal,
                propertyType,
                setPropertyType,
                availablePropertyTypes,
                showPropertyType,
                propertyTypeCounts,
                discountOnly,
                setDiscountOnly,
                showDiscountFilter,
                discountCount,
                guestRating,
                setGuestRating,
                showGuestRating,
                guestRatingCounts,
                distances,
                setDistances,
                distanceCounts,
                starCounts,
                mealCounts,
                distanceCache,
                holyCity,
                isMakkah,
                isMadinah,
                showDistance,
                distanceLandmarkLabel,
                distanceFilterTitle,
                hasMore,
                loadMore,
                itemsPerPage,
                minPrice,
                maxPrice,
                sort,
                star,
                meal,
                search,
                priceRange,
                hotelNames,
                resetPrice,
                resetPriceRange,
                resetFilters,
                countMatchingHotels,
            }}
        >
            {children}
        </HotelListContext.Provider>
    );
}

export function useHotelList() {
    return useContext(HotelListContext);
}
