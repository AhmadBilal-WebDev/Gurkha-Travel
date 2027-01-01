"use client";
import { useEffect, useCallback } from "react";
import { createContext, useContext, useState, useMemo } from "react";
import { ConvertPrice } from "@/components/Currency/ConvertPrice";
import { useCurrency } from "@/util/currency";
import { boardMatchesMealFilters, isAllMealFiltersSelected } from "@/util/normalizeMealType";
import { isProvider } from "@/util/ProviderCodeList";
import { hotelHasDiscountOffer } from "@/util/hotelListingHelpers";

function applyPackageFilters(packages, { search, priceRange, star, meal, discountOnly, sort }) {
    let result = [...packages];

    if (search !== null && search !== '') {
        result = result.filter((p) =>
            p?.hotel?.name?.toLowerCase().includes(String(search).toLowerCase())
        );
    }

    const [low = 0, high = Infinity] = Array.isArray(priceRange) ? priceRange : [0, Infinity];
    result = result.filter(
        (p) => p.displayPrice >= low && p.displayPrice <= high
    );

    if (Array.isArray(star) && star.length > 0) {
        result = result.filter((p) => {
            const starValue = Math.round(Number(p?.hotel?.metadata?.stars));
            const isNumericStar = !isNaN(starValue) && starValue >= 1 && starValue <= 5;
            if (star.includes(0) && (!isNumericStar)) return true;
            return star.includes(starValue);
        });
    }

    if (Array.isArray(meal) && meal.length > 0 && !isAllMealFiltersSelected(meal)) {
        result = result.filter((p) =>
            p?.hotel?.rooms?.some((room) =>
                room.rates?.some((rate) =>
                    boardMatchesMealFilters(rate?.board_name, meal)
                )
            )
        );
    }

    if (discountOnly) {
        result = result.filter((p) => hotelHasDiscountOffer(p?.hotel));
    }

    if (sort === "price-asc") result.sort((a, b) => a?.displayPrice - b?.displayPrice);
    if (sort === "price-desc") result.sort((a, b) => b?.displayPrice - a?.displayPrice);
    if (sort === "name-asc") result.sort((a, b) => a?.hotel?.name?.localeCompare(b?.hotel?.name));

    result.sort((a, b) => {
        const aCustom = isProvider(a?.hotel, "custom") ? 0 : 1;
        const bCustom = isProvider(b?.hotel, "custom") ? 0 : 1;
        return aCustom - bCustom;
    });

    return result;
}

const PackageListContext = createContext();

export function PackageListProvider({ children, packages }) {
    const [search, setSearch] = useState(null);
    const { currency, rates } = useCurrency();
    const [star, setStar] = useState([]);
    const [hotelNames, setHotelNames] = useState([]);
    const [sort, setSort] = useState("recommended");
    const [meal, setMeal] = useState([]);
    const [discountOnly, setDiscountOnly] = useState(false);
    const [minPrice, setMinPrice] = useState(0);
    const [maxPrice, setMaxPrice] = useState(0);
    const [resetPrice, setResetPrice] = useState(0);
    const [priceRange, setPriceRange] = useState([0, 0]);
    const [visibleCount, setVisibleCount] = useState(10);
    const itemsPerPage = 10;

    // Convert sync so list isn't empty for one frame after API returns
    const convertedPackages = useMemo(() => {
        if (!packages || packages.length === 0) return [];
        return packages.map((item) => {
            const { newcurrency, newprice } = ConvertPrice(
                item.total_price,
                item.currency,
                currency,
                rates
            );
            return {
                ...item,
                displayCurrency: newcurrency,
                displayPrice: newprice,
            };
        });
    }, [packages, rates, currency]);

    const derivedPriceBounds = useMemo(() => {
        if (convertedPackages.length === 0) return { min: 0, max: 0 };
        const prices = convertedPackages
            .map((p) => Number(p?.displayPrice))
            .filter((price) => Number.isFinite(price));
        if (!prices.length) return { min: 0, max: 0 };
        // Floor/ceil to 2dp so the slider always covers the real package prices
        // (e.g. 67814.27 must not become a lower filter max).
        const rawMin = Math.min(...prices);
        const rawMax = Math.max(...prices);
        return {
            min: Math.floor(rawMin * 100) / 100,
            max: Math.ceil(rawMax * 100) / 100,
        };
    }, [convertedPackages]);

    // Keep filter UI state in sync; filter itself uses effective range below
    useEffect(() => {
        if (convertedPackages.length > 0) {
            setMinPrice(derivedPriceBounds.min);
            setMaxPrice(derivedPriceBounds.max);
            setPriceRange([derivedPriceBounds.min, derivedPriceBounds.max]);
            setHotelNames([...new Set(convertedPackages.map((p) => p?.hotel?.name).filter(Boolean))]);
        } else {
            setMinPrice(0);
            setMaxPrice(0);
            setPriceRange([0, 0]);
            setHotelNames([]);
        }
    }, [convertedPackages, derivedPriceBounds.min, derivedPriceBounds.max]);

    // Avoid filtering everything out while priceRange is still [0, 0]
    const effectivePriceRange = useMemo(() => {
        if (
            convertedPackages.length > 0 &&
            priceRange[0] === 0 &&
            priceRange[1] === 0 &&
            derivedPriceBounds.max > 0
        ) {
            return [derivedPriceBounds.min, derivedPriceBounds.max];
        }
        return priceRange;
    }, [priceRange, convertedPackages.length, derivedPriceBounds]);

    const showDiscountFilter = useMemo(
        () => convertedPackages.some((p) => hotelHasDiscountOffer(p?.hotel)),
        [convertedPackages]
    );

    const discountCount = useMemo(() => {
        if (!showDiscountFilter) return 0;
        return applyPackageFilters(convertedPackages, {
            search,
            priceRange: effectivePriceRange,
            star,
            meal,
            discountOnly: false,
            sort,
        }).filter((p) => hotelHasDiscountOffer(p?.hotel)).length;
    }, [convertedPackages, showDiscountFilter, search, effectivePriceRange, star, meal, sort]);

    useEffect(() => {
        if (!showDiscountFilter) setDiscountOnly(false);
    }, [showDiscountFilter]);

    const resetFilters = () => {
        setSearch(null);
        setStar([]);
        setMeal([]);
        setDiscountOnly(false);
        setSort("recommended");
        setPriceRange([minPrice, maxPrice]);
        setResetPrice(resetPrice + 1);
        setVisibleCount(10);
    };

    const filteredPackages = useMemo(
        () =>
            applyPackageFilters(convertedPackages, {
                search,
                priceRange: effectivePriceRange,
                star,
                meal,
                discountOnly,
                sort,
            }),
        [convertedPackages, search, effectivePriceRange, star, meal, discountOnly, sort]
    );

    const countMatchingPackages = useCallback(
        ({
            search: draftSearch = search,
            star: draftStar = star,
            meal: draftMeal = meal,
            discountOnly: draftDiscountOnly = discountOnly,
            priceRange: draftPriceRange = effectivePriceRange,
            sort: draftSort = sort,
        } = {}) => {
            return applyPackageFilters(convertedPackages, {
                search: draftSearch,
                star: draftStar,
                meal: draftMeal,
                discountOnly: draftDiscountOnly,
                priceRange: draftPriceRange,
                sort: draftSort,
            }).length;
        },
        [convertedPackages, search, star, meal, discountOnly, effectivePriceRange, sort]
    );

    useEffect(() => {
        setVisibleCount(10);
    }, [search, star, meal, discountOnly, priceRange, sort, convertedPackages.length]);

    const visiblePackages = useMemo(() => {
        return filteredPackages.slice(0, visibleCount);
    }, [filteredPackages, visibleCount]);

    const hasMore = visibleCount < filteredPackages.length;

    const loadMore = () => {
        setVisibleCount(prev => Math.min(prev + itemsPerPage, filteredPackages.length));
    };

    return (
        <PackageListContext.Provider
            value={{
                packages: visiblePackages,
                totalPackages: filteredPackages.length,
                setSearch,
                setPriceRange,
                setStar,
                setSort,
                setMeal,
                hasMore,
                loadMore,
                itemsPerPage,
                minPrice,
                maxPrice,
                sort,
                star,
                meal,
                discountOnly,
                setDiscountOnly,
                showDiscountFilter,
                discountCount,
                search,
                priceRange,
                hotelNames,
                resetPrice,
                resetFilters,
                countMatchingPackages,
            }}
        >
            {children}
        </PackageListContext.Provider>
    );
}

export function usePackageList() {
    return useContext(PackageListContext);
}
