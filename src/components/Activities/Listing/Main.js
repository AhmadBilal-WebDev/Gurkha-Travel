'use client'
import React, { useState, useEffect, useRef } from "react";
import { FaStar } from "react-icons/fa";
import { IoCheckmarkCircle, IoLanguageOutline, IoLocationSharp, IoTimeOutline } from "react-icons/io5";
import { HiArrowRight } from "react-icons/hi2";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import moment from "moment";
import PriceDisplay from "@/components/Currency/PriceDisplay";
import { ConvertPrice } from "@/components/Currency/ConvertPrice";
import { useCurrency } from "@/util/currency";
import FilterSection, { MobileActivityFilters } from "./FilterSection";
import { getActivityCategoryValue, formatActivityCategory } from "./MobileFilterSheet";
import styles from "./Activities.module.css";
import "@/components/Hotels/HotelListing/HotelCard.css";
import ActivityLoader from "./ActivityLoader";
import ActivityModifySearch from "./ActivityModifySearch";
import { ACTIVITY_PROVIDER_CODES } from "@/util/ProviderCodeList";
import { hasActivityFreeCancellation } from "@/util/activityCancellation";

/** custom and C00A0001A mean the same activity provider */
const isActivityCustom = (item) => {
  const provider = item?.provider;
  return (
    provider === 'custom' ||
    provider === ACTIVITY_PROVIDER_CODES.custom
  );
};

const PAGE_SIZE = 10;

const humanizeSlug = (slug) =>
  slug
    .split('-')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

const formatActivityType = (type) =>
  type
    ? type.replace(/_/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase())
    : 'Experience';

const getActivityLanguageNames = (languages) =>
  Array.isArray(languages)
    ? languages
        .map((lang) => lang?.description || lang?.code || "")
        .filter(Boolean)
    : [];

const getActivityDescription = (item) =>
  item?.content_text ||
  item?.content?.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() ||
  '';

const durationToMinutes = (value) => {
  const text = String(value || '').toLowerCase().trim();
  if (!text) return Number.POSITIVE_INFINITY;

  let minutes = 0;
  let matched = false;
  const dayMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:days?|d)\b/);
  const hourMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)\b/);
  const minMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:minutes?|mins?|m)\b/);

  if (dayMatch) {
    minutes += Number(dayMatch[1]) * 24 * 60;
    matched = true;
  }
  if (hourMatch) {
    minutes += Number(hourMatch[1]) * 60;
    matched = true;
  }
  if (minMatch) {
    minutes += Number(minMatch[1]);
    matched = true;
  }

  return matched ? minutes : Number.POSITIVE_INFINITY;
};

const SORT_TABS = [
  { value: 'recommended', label: 'Recommended' },
  { value: 'price_low', label: 'Lowest price' },
  { value: 'price_high', label: 'Highest price' },
  // { value: 'shortest', label: 'Shortest' },
];


function Main() {
  const searchParams = useSearchParams();
  const { currency, rates } = useCurrency();
  const [isLoading, setIsLoading] = useState(true);
  const [activityList, setActivityList] = useState([]);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const loadMoreRef = useRef(null);

  // Filter states
  const [priceRange, setPriceRange] = useState([0, 500]);
  const [activeFilters, setActiveFilters] = useState([]);
  const [sortBy, setSortBy] = useState('recommended');
  const [selectedDate, setSelectedDate] = useState(new Date());

  const cityParam = searchParams.get('city');
  const cityLabel = cityParam ? humanizeSlug(cityParam) : '';

  useEffect(() => {
    const dateParam = searchParams.get('date');
    if (!dateParam) return;
    const parsedDate = moment(dateParam, 'YYYY-MM-DD').toDate();
    if (!Number.isNaN(parsedDate.getTime())) {
      setSelectedDate(parsedDate);
    }
  }, [searchParams]);

  useEffect(() => {
    async function getActivities() {
      setIsLoading(true);
      try {
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/activities/search?${searchParams}`,
          {
            cache: 'no-store',
            headers: {
              "Content-Type": "application/json",
            }
          }
        );
        const response = await res.json();
        setIsLoading(false)
        if (response.Success) {
          setActivityList(response?.Content?.activities)
        }
      } catch (error) {
        setIsLoading(false)
        console.log(error)
      }
    }
    getActivities();
  }, [searchParams]);

  // Calculate min and max price dynamically from listing and convert to display currency
  const { minPrice, maxPrice, originalCurrency, displayCurrency } = React.useMemo(() => {
    if (!activityList || activityList.length === 0) {
      return { minPrice: 0, maxPrice: 1000, originalCurrency: 'GBP', displayCurrency: currency };
    }

    const prices = activityList.map(activity => Number(activity.sale_price || 0)).filter(p => p > 0);
    if (prices.length === 0) {
      return { minPrice: 0, maxPrice: 1000, originalCurrency: 'GBP', displayCurrency: currency };
    }

    const min = Math.floor(Math.min(...prices));
    const max = Math.ceil(Math.max(...prices));
    const activityCurrency = activityList[0]?.currency_code || 'GBP';

    // Try to convert to display currency
    try {
      // Skip conversion if selected currency is same as activity currency
      if (currency === activityCurrency) {
        return {
          minPrice: min,
          maxPrice: max,
          originalCurrency: activityCurrency,
          displayCurrency: activityCurrency
        };
      }

      const { newprice: convertedMin } = ConvertPrice(min, activityCurrency, currency, rates);
      const { newprice: convertedMax } = ConvertPrice(max, activityCurrency, currency, rates);

      // Check if conversion was successful and actually changed the value
      const minConverted = Number(convertedMin);
      const maxConverted = Number(convertedMax);

      // Conversion is valid if:
      // 1. Numbers are valid
      // 2. Both are positive
      // 3. Values actually changed (not same as original, allowing 1% difference)
      const minChanged = Math.abs(minConverted - min) > (min * 0.01);
      const maxChanged = Math.abs(maxConverted - max) > (max * 0.01);

      if (!isNaN(minConverted) && !isNaN(maxConverted) &&
        minConverted > 0 && maxConverted > 0 &&
        (minChanged || maxChanged)) {
        // Conversion successful and values changed
        return {
          minPrice: Math.floor(minConverted),
          maxPrice: Math.ceil(maxConverted),
          originalCurrency: activityCurrency,
          displayCurrency: currency
        };
      }
    } catch (error) {
      console.warn('Currency conversion failed, using original currency:', error);
    }

    // If conversion fails, use original currency
    return {
      minPrice: min,
      maxPrice: max,
      originalCurrency: activityCurrency,
      displayCurrency: activityCurrency
    };
  }, [activityList, currency, rates]);

  // Set initial price range when activities load or currency changes
  React.useEffect(() => {
    if (activityList.length > 0) {
      setPriceRange([minPrice, maxPrice]);
    }
  }, [activityList, minPrice, maxPrice, displayCurrency]);

  const getDisplayPrice = React.useCallback((activity) => {
    const activityCurrency = activity.currency_code || 'GBP';
    const activityPrice = Number(activity.sale_price || 0);
    if (activityPrice <= 0) return 0;

    let price = activityPrice;
    try {
      if (displayCurrency !== activityCurrency) {
        const { newprice: convertedPrice } = ConvertPrice(activityPrice, activityCurrency, displayCurrency, rates);
        const converted = Number(convertedPrice);
        const valueChanged = Math.abs(converted - activityPrice) > (activityPrice * 0.01);

        if (!isNaN(converted) && converted > 0 && valueChanged) {
          price = converted;
        }
      }
    } catch (error) {
      console.warn('Price conversion failed:', error);
    }

    return price;
  }, [displayCurrency, rates]);

  // Apply filters to activity list
  const filteredActivities = React.useMemo(() => {
    if (!activityList || activityList.length === 0) return [];

    const filtered = activityList.filter(activity => {
      const price = getDisplayPrice(activity);

      // Price range filter - compare converted prices
      if (price > 0 && (price < priceRange[0] || price > priceRange[1])) {
        return false;
      }

      if (activeFilters.length > 0) {
        const categoryFilters = activeFilters
          .filter((filter) => filter.startsWith('category_'))
          .map((filter) => filter.replace('category_', ''));

        if (categoryFilters.length > 0) {
          const activityCategory = getActivityCategoryValue(activity);
          if (!categoryFilters.includes(activityCategory)) return false;
        }

        const durationFilters = activeFilters
          .filter((filter) => filter.startsWith('duration_'))
          .map((filter) => filter.replace('duration_', ''));

        if (durationFilters.length > 0) {
          const activityDuration = activity.activity_duration?.trim() || '';
          if (!durationFilters.includes(activityDuration)) return false;
        }

        const languageFilters = activeFilters
          .filter((filter) => filter.startsWith('language_'))
          .map((filter) => filter.replace('language_', ''));

        if (languageFilters.length > 0) {
          const activityCodes = (activity.languages || [])
            .map((lang) => String(lang?.code || '').trim())
            .filter(Boolean);
          const hasSelectedLanguage = languageFilters.some((code) =>
            activityCodes.includes(code)
          );
          if (!hasSelectedLanguage) return false;
        }
      }

      return true;
    });

    const customFirst = (a, b) => {
      const aCustom = isActivityCustom(a) ? 0 : 1;
      const bCustom = isActivityCustom(b) ? 0 : 1;
      return aCustom - bCustom;
    };

    if (sortBy === 'price_low') {
      return [...filtered].sort((a, b) => customFirst(a, b) || getDisplayPrice(a) - getDisplayPrice(b));
    }

    if (sortBy === 'price_high') {
      return [...filtered].sort((a, b) => customFirst(a, b) || getDisplayPrice(b) - getDisplayPrice(a));
    }

    if (sortBy === 'shortest') {
      return [...filtered].sort((a, b) =>
        customFirst(a, b) || durationToMinutes(a.activity_duration) - durationToMinutes(b.activity_duration)
      );
    }

    return [...filtered].sort(customFirst);
  }, [activityList, priceRange, activeFilters, sortBy, getDisplayPrice]);

  // Reset pagination when filters / results change (avoid array-identity churn)
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [activityList, priceRange, activeFilters, sortBy, displayCurrency]);

  const visibleActivities = filteredActivities.slice(0, visibleCount);
  const hasMoreActivities = visibleCount < filteredActivities.length;
  const totalActivities = filteredActivities.length;

  // Infinite scroll — load next page when sentinel is in (or near) viewport.
  // Manual in-view check needed: after reconnect, IntersectionObserver often
  // does not re-fire while the sentinel stays visible, which left the spinner stuck.
  useEffect(() => {
    const sentinel = loadMoreRef.current;
    if (!sentinel || !hasMoreActivities) return;

    const loadMore = () => {
      setVisibleCount((prev) => {
        if (prev >= totalActivities) return prev;
        return Math.min(prev + PAGE_SIZE, totalActivities);
      });
    };

    const isNearViewport = () => {
      const rect = sentinel.getBoundingClientRect();
      return rect.top < window.innerHeight + 200 && rect.bottom > -200;
    };

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) loadMore();
      },
      { root: null, rootMargin: '200px 0px', threshold: 0 }
    );

    observer.observe(sentinel);

    // Catch the stuck case: sentinel already visible after a re-subscribe
    if (isNearViewport()) {
      loadMore();
    }

    return () => observer.disconnect();
  }, [hasMoreActivities, totalActivities, visibleCount]);

  return (
    <>
      {/* Show loader while loading */}
      {isLoading && <ActivityLoader />}

      <div className="hotel-search-modify d-none d-md-block">
        <div className="container">
          <div className="hotel-search-modify__card">
            <div className="hotel-search-modify__body">
              <ActivityModifySearch />
            </div>
          </div>
        </div>
      </div>

      <div className="d-block d-md-none hotel-mobile-search">
        <div className="container">
          <ActivityModifySearch mobileCompact />
        </div>
      </div>

      {/* Results Section */}
      <section className={styles.resultsSection}>
        <div className="container">
          <div className="row">
            {!isLoading && activityList.length > 0 && (
              <div className="col-md-3 col-sm-12 col-12 d-none d-md-block">
                <FilterSection
                  activityList={activityList}
                  priceRange={priceRange}
                  setPriceRange={setPriceRange}
                  activeFilters={activeFilters}
                  setActiveFilters={setActiveFilters}
                  currency={displayCurrency}
                  minPrice={minPrice}
                  maxPrice={maxPrice}
                />
              </div>
            )}
            <div className={!isLoading && activityList.length > 0 ? "col-md-9 col-sm-12 col-12" : "col-12"}>
          <div className="hotel-results-head">
            <div className="hotel-results-head__copy">
              <h2 className="hotel-results-head__title">
                {isLoading
                  ? 'Searching...'
                  : `${filteredActivities.length} thing${filteredActivities.length === 1 ? '' : 's'} to do${cityLabel ? ` in ${cityLabel}` : ''}`}
              </h2>
              <p className="hotel-results-head__subtitle">
                {moment(selectedDate).format('ddd DD MMM YYYY')} · Vat & taxes included
              </p>
            </div>

            {!isLoading && activityList.length > 0 && (
              <MobileActivityFilters
                activityList={activityList}
                priceRange={priceRange}
                setPriceRange={setPriceRange}
                activeFilters={activeFilters}
                setActiveFilters={setActiveFilters}
                currency={displayCurrency}
                minPrice={minPrice}
                maxPrice={maxPrice}
                getDisplayPrice={getDisplayPrice}
              />
            )}

            <div className="hotel-results-head__actions">
              <div className="hotel-results-head__tabs" role="tablist" aria-label="Sort activities">
                {SORT_TABS.map((tab) => (
                  <button
                    key={tab.value}
                    type="button"
                    role="tab"
                    aria-selected={sortBy === tab.value}
                    className={`hotel-results-head__tab${sortBy === tab.value ? ' is-active' : ''}`}
                    onClick={() => setSortBy(tab.value)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
          {isLoading ? (
            <div style={{ textAlign: 'center', padding: '60px 0' }}>
              <div className="spinner-border text-primary" role="status">
                <span className="visually-hidden">Loading...</span>
              </div>
              <p style={{ marginTop: '16px', color: '#6b7280' }}>Finding amazing experiences...</p>
            </div>
          ) : filteredActivities.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '60px 0' }}>
              <p style={{ fontSize: '1.2rem', color: '#6b7280', marginBottom: '16px' }}>
                No experiences match your filters
              </p>
            </div>
          ) : (
            <>
              <div className={styles.activitiesGrid}>
                {visibleActivities.map((item, index) => {
                  const locationText = [item.city, item.country].filter(Boolean).join(', ');
                  const activityType = item.type
                    ? formatActivityType(item.type)
                    : formatActivityCategory(getActivityCategoryValue(item));
                  const description = getActivityDescription(item);
                  const showFreeCancellation = hasActivityFreeCancellation(item);
                  const languageText = getActivityLanguageNames(item.languages).join(", ");
                  const detailHref = `/activities/${item.slug}?from=${moment(selectedDate).format('YYYY-MM-DD')}&to=${moment(selectedDate).format('YYYY-MM-DD')}&language=en`;

                  return (
                    <div
                      className={styles.activityCard}
                      key={item.id || item.slug || index}
                      style={{ animationDelay: `${(index % PAGE_SIZE) * 40}ms` }}
                    >
                      <Link href={detailHref} className={styles.cardImageLink}>
                        <div className={styles.cardImageWrap}>
                          <Image
                            src={item?.featured_image || item?.banner_image || '/images/placeholder.jpg'}
                            alt={item.title}
                            fill
                            sizes="(max-width: 768px) 100vw, 256px"
                            className={styles.cardImage}
                          />
                          {isActivityCustom(item) && (
                            <span className={styles.alBadge}>AL</span>
                          )}
                        </div>
                      </Link>

                      <div className={styles.cardBody}>
                        {activityType && (
                          <p className={styles.cardCategory}>{activityType}</p>
                        )}
                        <Link href={detailHref} className={styles.cardTitleLink}>
                          <h3 className={styles.cardActivityTitle}>{item.title}</h3>
                        </Link>

                        {locationText && (
                          <div className={styles.locationRow} title={locationText}>
                            <IoLocationSharp className={styles.locationIcon} />
                            <span className={styles.locationText}>{locationText}</span>
                          </div>
                        )}

                        {description && (
                          <p className={styles.cardDescription} title={description}>
                            {description}
                          </p>
                        )}

                        {(item.activity_duration || languageText || item.rating_stars) && (
                          <div className={styles.featureTags}>
                            {item.activity_duration && (
                              <span className={styles.featureMeta}>
                                <IoTimeOutline />
                                {item.activity_duration}
                              </span>
                            )}
                            {languageText && (
                              <span className={styles.featureMeta} title={languageText}>
                                <IoLanguageOutline />
                                {languageText}
                              </span>
                            )}
                            {item.rating_stars && (
                              <span className={styles.featureMeta}>
                                <FaStar />
                                {item.rating_stars}
                              </span>
                            )}
                          </div>
                        )}

                        {showFreeCancellation && (
                          <div className={styles.cardPills}>
                            <span className={`${styles.featureTag} ${styles.freeCancelTag}`}>
                              <IoCheckmarkCircle />
                              Free Cancellation
                            </span>
                          </div>
                        )}
                      </div>

                      <div className={styles.cardAside}>
                        <div className={styles.priceBlock}>
                          <div className={styles.priceItems}>
                            <div className={styles.priceItem}>
                              <span className={styles.cardPriceLabel}>Per Person</span>
                              <p className={styles.cardPriceValue}>
                                <PriceDisplay price={item?.sale_price} currency={item?.currency_code} />
                              </p>
                            </div>
                            {Number(item?.child_sale_price) > 0 && (
                              <div className={styles.priceItem}>
                                <span className={styles.cardPriceLabel}>Per Child</span>
                                <p className={`${styles.cardPriceValue} ${styles.cardChildPrice}`}>
                                  <PriceDisplay price={item.child_sale_price} currency={item?.currency_code} />
                                </p>
                              </div>
                            )}
                          </div>
                          <span className={styles.cardPriceNote}>VAT &amp; taxes included</span>
                        </div>
                        <Link
                          href={detailHref}
                          className={styles.selectBtn}
                        >
                          View details
                          <HiArrowRight aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>

              {hasMoreActivities && (
                <div ref={loadMoreRef} className={styles.loadMoreSentinel}>
                  <div className={styles.loadMoreSpinner} />
                  <span>Loading more experiences...</span>
                </div>
              )}
            </>
          )}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

export default Main;
