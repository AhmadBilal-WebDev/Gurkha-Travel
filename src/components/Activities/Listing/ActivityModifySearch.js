"use client";

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { DatePickerInput } from "@mantine/dates";
import { notifications } from "@mantine/notifications";
import { useRouter, useSearchParams } from "next/navigation";
import moment from "moment";
import { FaCalendarAlt, FaMapMarkerAlt } from "react-icons/fa";
import { FiSearch } from "react-icons/fi";
import { LuArrowRight, LuPencil } from "react-icons/lu";
import MobileActivityLocationSelector from "@/components/Home/Search/MobileActivityLocationSelector";
import MobileDateSheet from "@/components/Home/Search/MobileDateSheet";
import { fetchPlaceDetails, fetchPlacesAutocomplete } from "@/util/placesApi";
import ActivityBookingSteps from "./ActivityBookingSteps";
import styles from "./Activities.module.css";
import "@/components/Home/Search/ModifySearch/HotelModify.css";
import "./ActivityModifySearch.css";

const slugifyCity = (name) =>
  name
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-");

const parseCountryFromSecondary = (secondaryText) => {
  if (!secondaryText) return "";
  const parts = secondaryText.split(",");
  return parts[parts.length - 1].trim();
};

const countryFromAddressComponents = (components = []) => {
  const country = components.find((c) => c.types?.includes("country"));
  return country?.long_name || "";
};

const humanizeSlug = (slug) =>
  slug
    .split("-")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

function SuggestionThumbnail({ label, photoUrl }) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  return (
    <div className={styles.suggestionThumbnailWrap}>
      <div className={styles.suggestionThumbnailFallback}>
        {label ? label.charAt(0) : <FaMapMarkerAlt size={16} />}
      </div>
      {photoUrl && !failed && (
        <img
          src={photoUrl}
          alt={label}
          className={`${styles.suggestionThumbnail} ${styles.suggestionThumbnailLoaded} ${loaded ? styles.suggestionThumbnailVisible : ""}`}
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
        />
      )}
    </div>
  );
}

export default function ActivityModifySearch({ mobileCompact = false }) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedLocation, setSelectedLocation] = useState(null);
  const [selectedDate, setSelectedDate] = useState(startOfToday);
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);
  const [mobileLocationOpen, setMobileLocationOpen] = useState(false);
  const [mobileDateOpen, setMobileDateOpen] = useState(false);
  const [modifyOpen, setModifyOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  const [destinations, setDestinations] = useState([]);
  const [googlePredictions, setGooglePredictions] = useState([]);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const searchRef = useRef(null);
  const dropdownRef = useRef(null);
  const searchTimeout = useRef(null);
  const latestQueryRef = useRef("");
  const minDate = useMemo(() => startOfToday(), []);

  const isActivelyTyping = Boolean(searchQuery.trim()) && searchQuery !== selectedLocation?.label;
  const filteredDestinations = isActivelyTyping
    ? destinations.filter(
        (destination) =>
          destination.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (destination.country && destination.country.toLowerCase().includes(searchQuery.toLowerCase()))
      )
    : destinations;
  const hasGoogleResults = isActivelyTyping && googlePredictions.length > 0;
  const hasLocalResults = filteredDestinations.length > 0;
  const showNoResults = isActivelyTyping && !isGoogleLoading && !hasGoogleResults && !hasLocalResults;
  const locationLabel = selectedLocation
    ? [selectedLocation.label, selectedLocation.country].filter(Boolean).join(", ")
    : searchQuery || "Select location";
  const dateLabel = selectedDate ? moment(selectedDate).format("ddd DD MMM YYYY") : "Select date";

  const syncDropdownPosition = useCallback(() => {
    const el = dropdownRef.current;
    const anchor = searchRef.current;
    if (!el || !anchor) return;
    const rect = anchor.getBoundingClientRect();
    const width = Math.max(rect.width, 280);
    const left = Math.min(rect.left, window.innerWidth - width - 8);
    el.style.top = `${rect.bottom + 8}px`;
    el.style.left = `${Math.max(8, left)}px`;
    el.style.width = `${width}px`;
  }, []);

  useEffect(() => {
    setIsMounted(true);
    setIsMobile(window.innerWidth <= 768);
    const onResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    async function getDestinations() {
      try {
        const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/activities/destinations`, {
          method: "GET",
          headers: { "Content-Type": "application/json" },
        });
        const data = await response.json();
        if (data.Success === true) {
          const newList = data.Content.destinations
            .filter((item) => item.city !== null)
            .map((item) => ({
              id: item.id,
              value: item.city_slug,
              label: item.city,
              country: item.country,
              source: "api",
            }));
          setDestinations([...new Map(newList.map((item) => [item.value, item])).values()]);
        }
      } catch (error) {
        console.error("Error fetching destinations:", error);
        setDestinations([]);
      }
    }
    getDestinations();
  }, []);

  useEffect(() => {
    const cityParam = searchParams.get("city");
    const countryParam = searchParams.get("country");
    const dateParam = searchParams.get("date");

    if (dateParam) {
      const parsedDate = moment(dateParam, "YYYY-MM-DD").toDate();
      if (!Number.isNaN(parsedDate.getTime())) {
        setSelectedDate(parsedDate);
      }
    }

    if (cityParam) {
      const matchedDest = destinations.find(
        (dest) =>
          dest.value === cityParam ||
          dest.label.toLowerCase() === cityParam.toLowerCase() ||
          dest.label.toLowerCase() === humanizeSlug(cityParam).toLowerCase()
      );
      const locationFromParams = matchedDest || {
        value: slugifyCity(cityParam),
        label: humanizeSlug(cityParam),
        country: countryParam || "",
        source: "url",
      };
      setSelectedLocation(locationFromParams);
      setSearchQuery(locationFromParams.label);
    } else {
      setSelectedLocation(null);
      setSearchQuery("");
    }
  }, [searchParams, destinations]);

  useEffect(() => {
    if (!mobileCompact || !modifyOpen) return undefined;

    const { body, documentElement: html } = document;
    const prev = {
      bodyOverflow: body.style.overflow,
      htmlOverflow: html.style.overflow,
    };
    body.style.overflow = "hidden";
    html.style.overflow = "hidden";

    const onKeyDown = (event) => {
      if (event.key === "Escape") setModifyOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      body.style.overflow = prev.bodyOverflow;
      html.style.overflow = prev.htmlOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileCompact, modifyOpen]);

  useLayoutEffect(() => {
    if (!showSearchDropdown || isMobile) return;
    syncDropdownPosition();
  }, [showSearchDropdown, isMobile, syncDropdownPosition, searchQuery, googlePredictions, destinations, selectedLocation]);

  useEffect(() => {
    if (!showSearchDropdown || isMobile) return;

    let rafId = 0;
    const onScrollOrResize = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        syncDropdownPosition();
      });
    };

    window.addEventListener("resize", onScrollOrResize);
    window.addEventListener("scroll", onScrollOrResize, { capture: true, passive: true });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onScrollOrResize);
      window.removeEventListener("scroll", onScrollOrResize, true);
    };
  }, [showSearchDropdown, isMobile, syncDropdownPosition]);

  const searchGooglePlaces = useCallback(async (query) => {
    if (!query || query.length < 2) {
      setGooglePredictions([]);
      return;
    }

    latestQueryRef.current = query;
    setIsGoogleLoading(true);

    try {
      const data = await fetchPlacesAutocomplete(query, { types: "(regions)" });
      if (latestQueryRef.current !== query) return;

      if (data.status === "OK" && data.predictions?.length) {
        setGooglePredictions(data.predictions.slice(0, 5));
      } else {
        setGooglePredictions([]);
      }
    } catch (error) {
      console.error("Error fetching places:", error);
      if (latestQueryRef.current === query) {
        setGooglePredictions([]);
      }
    } finally {
      if (latestQueryRef.current === query) {
        setIsGoogleLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (searchTimeout.current) {
      clearTimeout(searchTimeout.current);
    }

    if (isActivelyTyping) {
      searchTimeout.current = setTimeout(() => {
        searchGooglePlaces(searchQuery);
      }, 150);
    } else {
      setGooglePredictions([]);
      setIsGoogleLoading(false);
    }

    return () => {
      if (searchTimeout.current) {
        clearTimeout(searchTimeout.current);
      }
    };
  }, [searchQuery, isActivelyTyping, searchGooglePlaces]);

  useEffect(() => {
    if (isMobile) return;
    const handleClickOutside = (event) => {
      const inSearch = searchRef.current?.contains(event.target);
      const inDropdown = dropdownRef.current?.contains(event.target);
      if (!inSearch && !inDropdown) {
        setShowSearchDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isMobile]);

  const handleSearchSelect = (destination) => {
    setSearchQuery(destination.label);
    setSelectedLocation(destination);
    setShowSearchDropdown(false);
    setMobileLocationOpen(false);
    setGooglePredictions([]);
  };

  const handleGoogleSelect = async (prediction) => {
    const mainText = prediction.structured_formatting?.main_text || prediction.description;
    const secondaryText = prediction.structured_formatting?.secondary_text || "";
    let country = parseCountryFromSecondary(secondaryText) || secondaryText;

    try {
      const data = await fetchPlaceDetails(prediction.place_id);
      if (data.status === "OK" && data.result) {
        const fromDetails = countryFromAddressComponents(data.result.address_components);
        if (fromDetails) country = fromDetails;
      }
    } catch (error) {
      console.error("Error fetching place details:", error);
    }

    const matched = destinations.find((d) => d.label.toLowerCase() === mainText.toLowerCase());

    handleSearchSelect({
      id: prediction.place_id,
      value: matched?.value || slugifyCity(mainText),
      label: mainText,
      country,
      source: "google",
      placeId: prediction.place_id,
    });
  };

  const handleSearchInputChange = (e) => {
    const value = e.target.value;
    setSearchQuery(value);
    if (selectedLocation && value !== selectedLocation.label) {
      setSelectedLocation(null);
    }
    if (isMobile) {
      setMobileLocationOpen(true);
    } else {
      setShowSearchDropdown(true);
    }
  };

  const clearLocation = () => {
    setSelectedLocation(null);
    setSearchQuery("");
    setGooglePredictions([]);
  };

  const openLocationPicker = () => {
    if (isMobile) {
      setMobileLocationOpen(true);
    } else {
      setShowSearchDropdown(true);
    }
  };

  const renderDestinationItem = (destination, isSelected = false) => {
    if (selectedLocation && !isSelected && selectedLocation.value === destination.value) return null;

    return (
      <li
        key={`${destination.source || "api"}-${destination.value}`}
        className={`${styles.suggestionItem} ${isSelected ? styles.selectedItem : ""}`}
        onClick={() => handleSearchSelect(destination)}
      >
        <SuggestionThumbnail label={destination.label} photoUrl={destination.photoUrl} />
        <div className={styles.suggestionContent}>
          <span className={styles.suggestionTitle}>{destination.label}</span>
          <span className={styles.suggestionCategory}>{destination.country}</span>
        </div>
        {isSelected && <span className={styles.selectedBadge}>Selected</span>}
      </li>
    );
  };

  const handleModifySearch = () => {
    if (!selectedLocation?.label) {
      notifications.show({
        title: "Error",
        message: "Please select a city",
        color: "red",
      });
      return;
    }
    if (!selectedDate) {
      notifications.show({
        title: "Error",
        message: "Please select a date",
        color: "red",
      });
      return;
    }

    const params = new URLSearchParams(searchParams.toString());
    params.set("city", selectedLocation.label);
    if (selectedLocation.country) {
      params.set("country", selectedLocation.country);
    } else {
      params.delete("country");
    }
    params.set("date", moment(selectedDate).format("YYYY-MM-DD"));
    if (mobileCompact) setModifyOpen(false);
    router.push(`?${params.toString()}`);
  };

  const searchForm = (
    <div className="hotel-modify-summary hotel-modify-summary--search">
      <div className="hotel-modify-summary__fields">
        <div className="hotel-modify-summary__field hotel-modify-summary__field--control" ref={searchRef}>
          <div className="activity-modify-location">
            <FaMapMarkerAlt className="hotel-modify-summary__icon" aria-hidden="true" />
            <div className="activity-modify-location__text">
              <span className="hotel-modify-summary__label">Location</span>
              <input
                type="text"
                className="activity-modify-location__input"
                placeholder="Search destinations, cities..."
                value={searchQuery}
                autoComplete="off"
                readOnly={isMobile}
                onChange={isMobile ? undefined : handleSearchInputChange}
                onFocus={openLocationPicker}
                onClick={openLocationPicker}
                aria-label="Location"
              />
            </div>
            {selectedLocation && (
              <button
                type="button"
                className="activity-modify-location__clear"
                onClick={clearLocation}
                title="Clear selection"
                aria-label="Clear selection"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        <div className="hotel-modify-summary__dates">
          <div className="hotel-modify-summary__field">
            <FaCalendarAlt className="hotel-modify-summary__icon" aria-hidden="true" />
            <div className="hotel-modify-summary__text">
              <span className="hotel-modify-summary__label">Date</span>
              <span className="hotel-modify-summary__value">{dateLabel}</span>
            </div>
          </div>
          {isMobile ? (
            <button
              type="button"
              className="hotel-modify-summary__dates-picker"
              aria-label="Select activity date"
              onClick={() => setMobileDateOpen(true)}
              style={{ border: "none", background: "transparent", padding: 0 }}
            />
          ) : (
            <div className="hotel-modify-summary__dates-picker">
              <DatePickerInput
                variant="unstyled"
                minDate={minDate}
                value={selectedDate}
                onChange={(date) => {
                  if (!date) return;
                  const next = date instanceof Date ? date : moment(date).toDate();
                  if (!Number.isNaN(next.getTime())) setSelectedDate(next);
                }}
                dropdownType="popover"
                aria-label="Select activity date"
                popoverProps={{
                  withinPortal: true,
                  position: "bottom",
                  middlewares: { flip: true, shift: true },
                  classNames: { dropdown: "hotel-modify-date-dropdown" },
                  zIndex: 10060,
                }}
              />
            </div>
          )}
        </div>
      </div>

      <button type="button" onClick={handleModifySearch} className="hotel-modify-summary__btn">
        <FiSearch size={15} aria-hidden="true" />
        Modify search
      </button>
    </div>
  );

  const locationSelector = (
    <MobileActivityLocationSelector
      isOpen={isMobile && mobileLocationOpen}
      onClose={() => setMobileLocationOpen(false)}
      searchQuery={searchQuery}
      onSearchChange={handleSearchInputChange}
      onClearSearch={clearLocation}
      selectedLocation={selectedLocation}
      localDestinations={filteredDestinations}
      googlePredictions={googlePredictions}
      isGoogleLoading={isGoogleLoading}
      onSelectLocal={handleSearchSelect}
      onSelectGoogle={handleGoogleSelect}
    />
  );

  const dateSheet = (
    <MobileDateSheet
      isOpen={isMobile && mobileDateOpen}
      onClose={() => setMobileDateOpen(false)}
      mode="single"
      value={selectedDate}
      minDate={minDate}
      startLabel="Date"
      subtitle="Select your activity date"
      onApply={({ value }) => {
        if (value) setSelectedDate(value);
      }}
    />
  );

  const dropdown =
    isMounted && !isMobile && showSearchDropdown
      ? createPortal(
          <div ref={dropdownRef} className={`${styles.searchDropdownPortal} activity-search-dropdown`}>
            <div className={styles.searchDropdownHeader}>
              <span>
                {selectedLocation && !isActivelyTyping
                  ? "Selected Location"
                  : isActivelyTyping
                    ? isGoogleLoading
                      ? "Searching..."
                      : "Search Results"
                    : "Popular Destinations"}
              </span>
            </div>
            <ul className={styles.suggestionsList}>
              {selectedLocation && !isActivelyTyping && (
                <>
                  {renderDestinationItem(selectedLocation, true)}
                  {hasLocalResults && (
                    <div className={styles.divider}>
                      <span>Other Destinations</span>
                    </div>
                  )}
                </>
              )}

              {isActivelyTyping && hasLocalResults && (
                <>
                  <li className={styles.searchSectionLabel}>Our Destinations</li>
                  {filteredDestinations.map((destination) => renderDestinationItem(destination))}
                </>
              )}

              {hasGoogleResults && (
                <>
                  <li className={styles.searchSectionLabel}>{isGoogleLoading ? "..." : ""}</li>
                  {googlePredictions.map((prediction) => {
                    const mainText = prediction.structured_formatting?.main_text || prediction.description;
                    const secondaryText = prediction.structured_formatting?.secondary_text || "";

                    return (
                      <li
                        key={prediction.place_id}
                        className={styles.suggestionItem}
                        onClick={() => handleGoogleSelect(prediction)}
                      >
                        <SuggestionThumbnail label={mainText} />
                        <div className={styles.suggestionContent}>
                          <span className={styles.suggestionTitle}>{mainText}</span>
                          <span className={styles.suggestionCategory}>{secondaryText}</span>
                        </div>
                      </li>
                    );
                  })}
                </>
              )}

              {isActivelyTyping && !hasLocalResults && isGoogleLoading && !hasGoogleResults && (
                <li className={styles.loadingSuggestions}>Searching locations...</li>
              )}

              {showNoResults && (
                <div className={styles.noResults}>
                  <p>No destinations found for &quot;{searchQuery}&quot;</p>
                  <small>Try a different city or country name</small>
                </div>
              )}

              {!isActivelyTyping && filteredDestinations.map((destination) => renderDestinationItem(destination))}
            </ul>
          </div>,
          document.body
        )
      : null;

  if (mobileCompact) {
    return (
      <div className="activity-modify hotel-modify">
        <div className="hotel-mobile-compact">
          <div className="hotel-mobile-compact__top">
            <p className="hotel-mobile-compact__kicker">
              <LuArrowRight aria-hidden="true" />
              Activity search
            </p>
            <button
              type="button"
              className="hotel-mobile-compact__modify"
              onClick={() => setModifyOpen(true)}
              aria-expanded={modifyOpen}
              aria-label="Modify search"
            >
              <LuPencil aria-hidden="true" />
            </button>
          </div>

          <button type="button" className="hotel-mobile-compact__timeline" onClick={() => setModifyOpen(true)}>
            <span className="hotel-mobile-compact__stop">
              <span className="hotel-mobile-compact__dot hotel-mobile-compact__dot--filled" aria-hidden="true" />
              <span>
                <span className="hotel-mobile-compact__label">Location</span>
                <span className="hotel-mobile-compact__value">{locationLabel}</span>
              </span>
            </span>
            <span className="hotel-mobile-compact__stop">
              <span className="hotel-mobile-compact__dot" aria-hidden="true" />
              <span>
                <span className="hotel-mobile-compact__label">Date</span>
                <span className="hotel-mobile-compact__value">{dateLabel}</span>
              </span>
            </span>
          </button>
        </div>

        {modifyOpen && (
          <div className="hotel-search-modal" role="dialog" aria-modal="true" aria-labelledby="activity-modify-title">
            <button
              type="button"
              className="hotel-search-modal__mask"
              aria-label="Close modify search"
              onClick={() => setModifyOpen(false)}
            />
            <div className="hotel-search-modal__sheet">
              <div className="hotel-search-modal__header">
                <h3 id="activity-modify-title">Modify search</h3>
                <button
                  type="button"
                  className="hotel-search-modal__close"
                  onClick={() => setModifyOpen(false)}
                  aria-label="Close modify search"
                >
                  ×
                </button>
              </div>
              {searchForm}
            </div>
          </div>
        )}

        {locationSelector}
        {dateSheet}
        <ActivityBookingSteps current={1} />
      </div>
    );
  }

  return (
    <div className="activity-modify hotel-modify">
      {searchForm}
      {locationSelector}
      {dropdown}
      <ActivityBookingSteps current={1} />
    </div>
  );
}
