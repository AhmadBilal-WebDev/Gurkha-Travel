'use client'
import React, { useMemo, useState } from "react";
import { RangeSlider } from "@mantine/core";
import { FiFilter } from "react-icons/fi";
import MobileFilterSheet, {
  MobileFilterTrigger,
  getActiveActivityFilterCount,
  getActivityCategoryValue,
  formatActivityCategory,
  ExpandableFilterGroup,
} from "./MobileFilterSheet";
import FilterOptionRow from "@/components/Hotels/HotelListing/Filters/FilterOptionRow";
import "@/components/Hotels/HotelListing/Filters/HotelFilters.css";
import styles from "./Activities.module.css";

const formatPrice = (value) => {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return value ?? "";
  return Number.isInteger(amount) ? String(amount) : amount.toFixed(2);
};

function FilterSection({
  activityList = [],
  priceRange,
  setPriceRange,
  activeFilters,
  setActiveFilters,
  currency = "GBP",
  minPrice,
  maxPrice,
}) {

  const durationFilters = useMemo(() => {
    const counts = {};
    activityList.forEach((activity) => {
      const duration = activity.activity_duration?.trim();
      if (duration) counts[duration] = (counts[duration] || 0) + 1;
    });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .map(([duration, count]) => ({ duration, count }));
  }, [activityList]);

  const categoryFilters = useMemo(() => {
    const counts = {};
    activityList.forEach((activity) => {
      const value = getActivityCategoryValue(activity);
      if (!value) return;
      counts[value] = (counts[value] || 0) + 1;
    });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([value, count]) => ({
        value,
        label: formatActivityCategory(value),
        count,
      }));
  }, [activityList]);

  const languageFilters = useMemo(() => {
    const byCode = {};
    activityList.forEach((activity) => {
      (activity.languages || []).forEach((lang) => {
        const code = String(lang?.code || "").trim();
        if (!code) return;
        if (!byCode[code]) {
          const description = String(lang?.description || "").trim();
          byCode[code] = {
            code,
            label: description || code,
            count: 0,
          };
        }
        byCode[code].count += 1;
      });
    });
    return Object.values(byCode).sort((a, b) =>
      a.label.localeCompare(b.label) || b.count - a.count
    );
  }, [activityList]);

  const selectedCategories = useMemo(
    () =>
      activeFilters
        .filter((filter) => filter.startsWith("category_"))
        .map((filter) => filter.replace("category_", "")),
    [activeFilters]
  );

  const selectedDurations = useMemo(
    () =>
      activeFilters
        .filter((filter) => filter.startsWith("duration_"))
        .map((filter) => filter.replace("duration_", "")),
    [activeFilters]
  );

  const selectedLanguageCodes = useMemo(
    () =>
      activeFilters
        .filter((filter) => filter.startsWith("language_"))
        .map((filter) => filter.replace("language_", "")),
    [activeFilters]
  );

  const toggleFilter = (prefix, value) => {
    const id = `${prefix}_${value}`;
    setActiveFilters((prev) =>
      prev.includes(id) ? prev.filter((filter) => filter !== id) : [...prev, id]
    );
  };

  const handleReset = () => {
    setPriceRange([minPrice, maxPrice]);
    setActiveFilters([]);
  };

  if (!activityList.length) return null;

  return (
      <aside className={`filter_box hotel-filter-sidebar rounded-4 ${styles.activityFilterSidebar}`}>
        <div className="hotel-filter-sidebar__header">
          <FiFilter className="hotel-filter-sidebar__icon" size={18} />
          <p className="hotel-filter-sidebar__title">Filters</p>
        </div>

        <div className="hotel-filter-sidebar__section">
          <div className="hotel-filter">
            <p className="hotel-filter-section__label">Price per person</p>
            <RangeSlider
              className="hotel-filter-slider"
              min={minPrice}
              max={Math.max(minPrice, maxPrice)}
              color="#1a7a3c"
              value={priceRange}
              onChange={setPriceRange}
              minRange={0}
              step={1}
              label={null}
            />
            <div className="hotel-filter-price-ends">
              <span>
                {currency} {formatPrice(priceRange?.[0] ?? minPrice)}
              </span>
              <span>
                <span>{currency} {formatPrice(priceRange?.[1] ?? maxPrice)}</span>
              </span>
            </div>
          </div>
        </div>

        {categoryFilters.length > 0 && (
          <div className="hotel-filter-sidebar__section">
            <div className="hotel-filter">
              <p className="hotel-filter-section__label">Category</p>
              <ExpandableFilterGroup
                items={categoryFilters}
                renderItem={(option) => (
                  <FilterOptionRow
                    key={option.value}
                    checked={selectedCategories.includes(option.value)}
                    onChange={() => toggleFilter("category", option.value)}
                    label={option.label}
                    count={option.count}
                  />
                )}
              />
            </div>
          </div>
        )}

        {durationFilters.length > 0 && (
          <div className="hotel-filter-sidebar__section">
            <div className="hotel-filter">
              <p className="hotel-filter-section__label">Duration</p>
              <ExpandableFilterGroup
                items={durationFilters}
                renderItem={({ duration, count }) => (
                  <FilterOptionRow
                    key={duration}
                    checked={selectedDurations.includes(duration)}
                    onChange={() => toggleFilter("duration", duration)}
                    label={duration}
                    count={count}
                  />
                )}
              />
            </div>
          </div>
        )}

        {languageFilters.length > 0 && (
          <div className="hotel-filter-sidebar__section">
            <div className="hotel-filter">
              <p className="hotel-filter-section__label">Language</p>
              <ExpandableFilterGroup
                items={languageFilters}
                renderItem={(option) => (
                  <FilterOptionRow
                    key={option.code}
                    checked={selectedLanguageCodes.includes(option.code)}
                    onChange={() => toggleFilter("language", option.code)}
                    label={option.label}
                    count={option.count}
                  />
                )}
              />
            </div>
          </div>
        )}

        <div className="hotel-filter-sidebar__footer">
          <div className="hotel-filter-reset">
            <button type="button" onClick={handleReset} className="hotel-filter-reset__btn">
              Reset filters
            </button>
          </div>
        </div>
      </aside>
  );
}

export function MobileActivityFilters({
  activityList = [],
  priceRange,
  setPriceRange,
  activeFilters,
  setActiveFilters,
  currency = "GBP",
  minPrice,
  maxPrice,
  getDisplayPrice,
}) {
  const [filtersOpen, setFiltersOpen] = useState(false);

  const durationFilters = useMemo(() => {
    const counts = {};
    activityList.forEach((activity) => {
      const duration = activity.activity_duration?.trim();
      if (duration) counts[duration] = (counts[duration] || 0) + 1;
    });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .map(([duration, count]) => ({ duration, count }));
  }, [activityList]);

  const categoryFilters = useMemo(() => {
    const counts = {};
    activityList.forEach((activity) => {
      const value = getActivityCategoryValue(activity);
      if (!value) return;
      counts[value] = (counts[value] || 0) + 1;
    });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([value, count]) => ({
        value,
        label: formatActivityCategory(value),
        count,
      }));
  }, [activityList]);

  const languageFilters = useMemo(() => {
    const byCode = {};
    activityList.forEach((activity) => {
      (activity.languages || []).forEach((lang) => {
        const code = String(lang?.code || "").trim();
        if (!code) return;
        if (!byCode[code]) {
          const description = String(lang?.description || "").trim();
          byCode[code] = {
            code,
            label: description || code,
            count: 0,
          };
        }
        byCode[code].count += 1;
      });
    });
    return Object.values(byCode).sort((a, b) =>
      a.label.localeCompare(b.label) || b.count - a.count
    );
  }, [activityList]);

  const mobileActiveCount = getActiveActivityFilterCount({
    priceRange,
    minPrice,
    maxPrice,
    activeFilters,
  });

  if (!activityList.length) return null;

  return (
    <div className="d-md-none">
      <MobileFilterTrigger
        activeCount={mobileActiveCount}
        onOpenFilters={() => setFiltersOpen(true)}
      />
      <MobileFilterSheet
        opened={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        activityList={activityList}
        priceRange={priceRange}
        setPriceRange={setPriceRange}
        activeFilters={activeFilters}
        setActiveFilters={setActiveFilters}
        minPrice={minPrice}
        maxPrice={maxPrice}
        currency={currency}
        categoryFilters={categoryFilters}
        durationFilters={durationFilters}
        languageFilters={languageFilters}
        getDisplayPrice={getDisplayPrice}
      />
    </div>
  );
}

export default FilterSection;
