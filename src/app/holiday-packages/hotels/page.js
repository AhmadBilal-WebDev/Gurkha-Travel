"use client";
import { useEffect, useMemo, useState } from "react";
import { FiFilter } from "react-icons/fi";
import SearchBar from "@/components/HolidayPackages/Filters/SearchBar";
import PriceRange from "@/components/HolidayPackages/Filters/PriceRange";
import StarFilter from "@/components/HolidayPackages/Filters/StarFilter";
import MealType from "@/components/HolidayPackages/Filters/MealType";
import DiscountFilter from "@/components/HolidayPackages/Filters/DiscountFilter";
import ResetFilter from "@/components/HolidayPackages/Filters/ResetFilter";
import MobileFilterSheet, {
  MobileFilterTrigger,
  getActivePackageFilterCount,
} from "@/components/HolidayPackages/Filters/MobileFilterSheet";
import { PackageListProvider, usePackageList } from "@/components/HolidayPackages/PackageListingContext";
import PackageListingPaginations from "@/components/HolidayPackages/PackageListingPaginations";
import { useHolidayPackageStore } from "@/components/Store/HolidayPackageStore";
import GeneralPackages from "@/components/Home/Search/GeneralPackages";
import HolidayPackageCard from "@/components/HolidayPackages/HolidayPackageCard";
import { streamHolidayPackageSearch } from "@/util/streamHolidayPackageSearch";
import "@/components/Hotels/HotelListing/Filters/HotelFilters.css";
import "@/components/Hotels/HotelListing/HotelCard.css";
import "@/components/HolidayPackages/HolidayPackageCard.css";

function MobilePackageFilters({ ready = true }) {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filterState = usePackageList();
  const activeCount = getActivePackageFilterCount(filterState);

  if (!ready) return null;

  return (
    <>
      <MobileFilterTrigger
        activeCount={activeCount}
        onOpenFilters={() => setFiltersOpen(true)}
      />
      <MobileFilterSheet opened={filtersOpen} onClose={() => setFiltersOpen(false)} />
    </>
  );
}

function PackageResultsSkeleton() {
  return (
    <div className="hotel-listing-ui" aria-hidden="true">
      <div className="hotel-results-head hotel-results-head--skeleton holiday-package-results">
        <div className="hotel-results-head__copy">
          <span className="hlc-skel hlc-skel--heading"></span>
          <span className="hlc-skel hlc-skel--subheading"></span>
        </div>
        <div className="hotel-results-head__actions">
          <div className="hotel-results-head__tabs">
            <span className="hlc-skel hlc-skel--tab"></span>
            <span className="hlc-skel hlc-skel--tab"></span>
            <span className="hlc-skel hlc-skel--tab"></span>
            <span className="hlc-skel hlc-skel--tab"></span>
          </div>
        </div>
      </div>
    </div>
  );
}

function PackagesFound({ hasResults, city, adults = 0, childrenCount = 0, filtersReady = true }) {
  const { totalPackages, sort, setSort } = usePackageList();
  const mobileActions = <MobilePackageFilters ready={filtersReady} />;

  if (!hasResults) return mobileActions;

  const packageLabel = totalPackages === 1 ? "package" : "packages";
  const guestParts = [];
  if (adults > 0) guestParts.push(`${adults} adult${adults !== 1 ? "s" : ""}`);
  if (childrenCount > 0) guestParts.push(`${childrenCount} child${childrenCount !== 1 ? "ren" : ""}`);
  const guestLabel = guestParts.length ? guestParts.join(", ") : "your search";

  return (
    <div className="hotel-results-head holiday-package-results">
      <div className="hotel-results-head__copy">
        <h2 className="hotel-results-head__title">
          {totalPackages} {packageLabel}{city ? ` in ${city}` : ""}
        </h2>
        <p className="hotel-results-head__subtitle">
          Price per person for {guestLabel}, VAT & taxes included
        </p>
      </div>

      {mobileActions}

      <div className="hotel-results-head__actions">
        <div className="hotel-results-head__tabs" role="tablist" aria-label="Sort packages">
          <button
            type="button"
            role="tab"
            aria-selected={sort === "recommended"}
            className={`hotel-results-head__tab${sort === "recommended" ? " is-active" : ""}`}
            onClick={() => setSort("recommended")}
          >
            Recommended
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={sort === "price-asc"}
            className={`hotel-results-head__tab${sort === "price-asc" ? " is-active" : ""}`}
            onClick={() => setSort("price-asc")}
          >
            Lowest Price
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={sort === "price-desc"}
            className={`hotel-results-head__tab${sort === "price-desc" ? " is-active" : ""}`}
            onClick={() => setSort("price-desc")}
          >
            Highest Price
          </button>
          {/* <button
            type="button"
            role="tab"
            aria-selected={sort === "name-asc"}
            className={`hotel-results-head__tab${sort === "name-asc" ? " is-active" : ""}`}
            onClick={() => setSort("name-asc")}
          >
            Name A-Z
          </button> */}
        </div>
      </div>
    </div>
  );
}

export default function PackageHotelListing() {
  const { isActive, packageConfig } = useHolidayPackageStore();
  const [hasHydrated, setHasHydrated] = useState(() =>
    typeof window === "undefined"
      ? false
      : useHolidayPackageStore.persist?.hasHydrated?.() === true
  );
  const [progress, setProgress] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [hotelsList, setHotelsList] = useState([]);

  useEffect(() => {
    const persistApi = useHolidayPackageStore.persist;
    if (!persistApi) {
      setHasHydrated(true);
      return undefined;
    }
    if (persistApi.hasHydrated?.()) setHasHydrated(true);
    const unsub = persistApi.onFinishHydration?.(() => setHasHydrated(true));
    return typeof unsub === "function" ? unsub : undefined;
  }, []);

  const listingSearchKey = useMemo(
    () =>
      JSON.stringify({
        searchData: packageConfig?.searchData || null,
        selectedServices: packageConfig?.selectedServices || null,
      }),
    [packageConfig?.searchData, packageConfig?.selectedServices],
  );

  const searchDestination =
    packageConfig?.searchData?.flight?.toLocation?.city
    || packageConfig?.searchData?.hotel?.location
    || "Search Packages";

  useEffect(() => {
    // Wait for zustand persist hydration — otherwise refresh fetches with
    // empty default config, flashes "No packages found", then refetches.
    if (!hasHydrated) return;
    if (!isActive) {
      setIsLoading(false);
      return;
    }
    if (!packageConfig?.searchData?.rooms) {
      setIsLoading(false);
      return;
    }
    const controller = new AbortController();
    fethHotels(controller.signal);
    return () => controller.abort();
  }, [packageConfig, isActive, hasHydrated]);

  const fethHotels = async (signal) => {
    setIsLoading(true);
    setHotelsList([]);
    const { searchData, selectedServices } = packageConfig;
    const roomsList = (searchData?.rooms || []).map(room => ({
      adults: room.adults,
      children: room.childrenAges || []
    }));

    const services = [];
    if (selectedServices.hotel) services.push("hotel");
    if (selectedServices.flight) services.push("flight");
    if (selectedServices.transfer) services.push("transfer");

    const mainDates = {
      check_in: searchData?.dates?.checkIn,
      check_out: searchData?.dates?.checkOut,
    };

    const flightToLoc = searchData?.flight?.toLocation || {};
    // Compact (non-flexible) packages always stay at the flight destination.
    // Prefer arrival city so stale hotel fields from a previous search cannot win.
    const preferFlightDest =
      Boolean(selectedServices.flight && flightToLoc.city) &&
      (!searchData?.flexibleMode ||
        !searchData?.hotel?.city ||
        searchData.hotel.city === flightToLoc.city);

    const hotelCity = preferFlightDest
      ? flightToLoc.city
      : (searchData?.hotel?.city
        || flightToLoc.city
        || searchData?.hotel?.location
        || "");
    const hotelCountryCode = preferFlightDest
      ? (flightToLoc.countryCode || "")
      : (searchData?.hotel?.countryCode
        || flightToLoc.countryCode
        || "");
    const hotelCountry = preferFlightDest
      ? (flightToLoc.country || "")
      : (searchData?.hotel?.country
        || flightToLoc.country
        || "");
    const hotelLocation = preferFlightDest
      ? (flightToLoc.city || flightToLoc.airportName || "")
      : (searchData?.hotel?.location
        || flightToLoc.city
        || flightToLoc.airportName
        || "");
    const hotelLat = preferFlightDest
      ? (flightToLoc.lat ?? null)
      : (searchData?.hotel?.lat
        ?? flightToLoc.lat
        ?? null);
    const hotelLng = preferFlightDest
      ? (flightToLoc.lng ?? null)
      : (searchData?.hotel?.lng
        ?? flightToLoc.lng
        ?? null);

    const flightCheckIn =
      searchData?.flight?.dates?.depart
      || searchData?.flight?.dates?.check_in
      || mainDates.check_in;
    const flightCheckOut =
      searchData?.flight?.dates?.return
      || searchData?.flight?.dates?.check_out
      || mainDates.check_out;

    const transferPickup = searchData?.transfer?.pickup || {};
    const transferDropoff = searchData?.transfer?.dropoff || {};
    const transferCheckIn =
      searchData?.transfer?.dates?.check_in
      || searchData?.transfer?.dates?.pickup
      || mainDates.check_in;
    const transferCheckOut =
      searchData?.transfer?.dates?.check_out
      || searchData?.transfer?.dates?.dropoff
      || mainDates.check_out;

    // Fallback pickup/dropoff from hotel or arrival airport when transfer locs missing
    const fallbackLoc = {
      city: hotelCity,
      country: hotelCountry,
      countryCode: hotelCountryCode,
      location: hotelLocation,
      latitude: hotelLat != null ? String(hotelLat) : undefined,
      longitude: hotelLng != null ? String(hotelLng) : undefined,
    };

    const request = {
      services,
      currency: "GBP",
      rooms: roomsList,
      "stream": true,
    };

    if (selectedServices.hotel) {
      request.hotel = {
        destination: {
          city: hotelCity,
          countryCode: hotelCountryCode,
          location: hotelLocation,
          airport_code: searchData?.flight?.to || searchData?.hotel?.airport_code || undefined,
          latitude: hotelLat != null ? String(hotelLat) : undefined,
          longitude: hotelLng != null ? String(hotelLng) : undefined,
        },
        dates: {
          check_in: searchData?.hotel?.dates?.checkIn || searchData?.hotel?.dates?.check_in || mainDates.check_in,
          check_out: searchData?.hotel?.dates?.checkOut || searchData?.hotel?.dates?.check_out || mainDates.check_out,
        },
      };
    }

    if (selectedServices.flight) {
      const fromLoc = searchData?.flight?.fromLocation || {};
      const toLoc = searchData?.flight?.toLocation || {};
      request.flight = {
        leaving_from: {
          city: fromLoc.city || "",
          countryCode: fromLoc.countryCode || "",
          airport_code: searchData?.flight?.from || "",
          ...(fromLoc.lat != null ? { latitude: String(fromLoc.lat) } : {}),
          ...(fromLoc.lng != null ? { longitude: String(fromLoc.lng) } : {}),
        },
        going_to: {
          city: toLoc.city || hotelCity || "",
          countryCode: toLoc.countryCode || hotelCountryCode || "",
          airport_code: searchData?.flight?.to || "",
          ...(toLoc.lat != null || hotelLat != null
            ? { latitude: String(toLoc.lat ?? hotelLat) }
            : {}),
          ...(toLoc.lng != null || hotelLng != null
            ? { longitude: String(toLoc.lng ?? hotelLng) }
            : {}),
        },
        dates: {
          check_in: flightCheckIn,
          check_out: flightCheckOut,
        },
        economy_class: searchData?.flight?.cabinClassName || "economy",
      };
    }

    if (selectedServices.transfer) {
      const mapTransferLoc = (loc) => {
        const hasLoc = loc?.city || loc?.location || loc?.lat != null;
        const src = hasLoc ? loc : fallbackLoc;
        const city = src.city || "";
        const country = src.country || src.countryName || "";
        const location = [city || src.location, country].filter(Boolean).join(" ");
        // const location = city || src.location || "";
        return {
          city,
          countryCode: src.countryCode || src.code || "",
          location: location || src.location || "",
          ...(src.latitude != null || src.lat != null
            ? { latitude: String(src.latitude ?? src.lat) }
            : {}),
          ...(src.longitude != null || src.lng != null
            ? { longitude: String(src.longitude ?? src.lng) }
            : {}),
        };
      };

      request.transfer = {
        dates: {
          check_in: transferCheckIn,
          check_out: transferCheckOut,
        },
        pickup: mapTransferLoc(transferPickup),
        dropoff: mapTransferLoc(transferDropoff),
      };
    }
    try {
      await streamHolidayPackageSearch({
        request,
        signal,
        onPackages: (packages) => {
          setHotelsList(packages);
        },
      });
      setIsLoading(false);
    } catch (err) {
      if (err?.name === "AbortError") return;
      setIsLoading(false);
      setHotelsList([]);
      console.error("Error fetching hotels:", err);
    }
  };
  useEffect(() => {
    if (isLoading) {
      setProgress((prev) => (hotelsList.length ? Math.max(prev, 35) : 0));
      const interval = setInterval(() => {
        setProgress((prev) => {
          const cap = hotelsList.length ? 95 : 90;
          return prev < cap ? prev + (hotelsList.length ? 5 : 10) : prev;
        });
      }, 1500);
      return () => clearInterval(interval);
    }
    setProgress(100);
  }, [isLoading, hotelsList.length]);

  if (!hasHydrated) {
    return (
      <div className="container py-5 text-center" role="status">
        <div className="spinner-border text-success" aria-hidden="true" />
        <p className="mt-3 mb-0">Loading your package session…</p>
      </div>
    );
  }

  if (!isActive) {
    return (
      <div className="container py-5 text-center">
        <h4>Package session expired</h4>
        <p className="text-muted">Please start a new holiday package search.</p>
        <a href="/" className="btn btn-success mt-2">
          Go to Home
        </a>
      </div>
    );
  }

  return (
    <PackageListProvider key={listingSearchKey} packages={hotelsList}>
      <div>
        {/* Desktop: hotel-style modify search */}
        <div className="hotel-search-modify d-none d-md-block">
          <div className="container">
            <GeneralPackages
              listingModify
              packageConfig={packageConfig}
              isActive={isActive}
            />
          </div>
        </div>

        {/* Mobile: compact summary, modify opens search modal */}
        <div className="d-block d-md-none hotel-mobile-search">
          <div className="container">
            <GeneralPackages
              listingModify
              mobileCompact
              packageConfig={packageConfig}
              isActive={isActive}
            />
          </div>
        </div>

        <div className="container mt-2 mb-5">
          <div className="row">
            <div className="col-md-3 col-sm-12 col-12">
              {/* Desktop: Sidebar Filters */}
              <div className="filter_box hotel-filter-sidebar rounded-4 d-none d-md-block">
                <div className="hotel-filter-sidebar__header">
                  <FiFilter className="hotel-filter-sidebar__icon" size={18} />
                  <p className="hotel-filter-sidebar__title">Filters</p>
                </div>
                <div className="hotel-filter-sidebar__section">
                  <SearchBar />
                </div>
                <div className="hotel-filter-sidebar__section">
                  <PriceRange />
                </div>
                <div className="hotel-filter-sidebar__section">
                  <StarFilter />
                </div>
                <div className="hotel-filter-sidebar__section">
                  <MealType />
                </div>
                <DiscountFilter wrapSection />
                <div className="hotel-filter-sidebar__footer">
                  <ResetFilter />
                </div>
              </div>
            </div>

            <div className="col-md-9 col-sm-12 col-12">
              {isLoading && hotelsList.length === 0 ? (
                <PackageResultsSkeleton />
              ) : (
                <PackagesFound
                  hasResults={hotelsList.length > 0}
                  city={searchDestination !== "Search Packages" ? searchDestination : ""}
                  adults={(packageConfig?.searchData?.rooms || []).reduce((sum, room) => sum + (room.adults || 0), 0)}
                  childrenCount={(packageConfig?.searchData?.rooms || []).reduce((sum, room) => sum + (room.childrenAges?.length || 0), 0)}
                  filtersReady={!isLoading || hotelsList.length > 0}
                />
              )}
              <HolidayPackageCard
                isLoading={isLoading}
                progress={progress}
                packageConfig={packageConfig}
              />
              {hotelsList.length > 0 && <PackageListingPaginations />}
            </div>
          </div>
        </div>
      </div>
    </PackageListProvider>
  );
}
