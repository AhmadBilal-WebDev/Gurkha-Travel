"use client";
import React, { useEffect, useState } from "react";
import { RangeSlider } from "@mantine/core";
import { useHotelList } from "../HotelListingContext";
import { useCurrency } from "@/util/currency";
import './HotelFilters.css';

const formatPrice = (value) => {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return value ?? '';
  return Number.isInteger(amount) ? String(amount) : amount.toFixed(2);
};

export default function PriceRange() {
  const { minPrice, maxPrice, resetPrice, priceRange, setPriceRange } = useHotelList();
  const { currency } = useCurrency();

  const [selectedValues, setSelectedValues] = useState([
    Number.isFinite(Number(priceRange?.[0])) ? Number(priceRange[0]) : minPrice,
    Number.isFinite(Number(priceRange?.[1])) ? Number(priceRange[1]) : maxPrice,
  ]);

  useEffect(() => {
    const low = Number(priceRange?.[0]);
    const high = Number(priceRange?.[1]);

    if (!Number.isFinite(low) || !Number.isFinite(high)) {
      setSelectedValues([minPrice, maxPrice]);
      return;
    }

    setSelectedValues([
      Math.min(Math.max(low, minPrice), maxPrice),
      Math.min(Math.max(high, minPrice), maxPrice),
    ]);
  }, [priceRange, minPrice, maxPrice, resetPrice]);

  const handleChange = (values) => {
    setSelectedValues(values);
    setPriceRange(values);
  };

  return (
    <div className="hotel-filter">
      <p className="hotel-filter-section__label">Price per night</p>
      <RangeSlider
        className="hotel-filter-slider"
        min={minPrice}
        max={maxPrice}
        color="#1a7a3c"
        value={selectedValues}
        onChange={handleChange}
        minRange={0.1}
        step={0.01}
        label={null}
      />
      <div className="hotel-filter-price-ends">
        <span>{currency} {formatPrice(selectedValues[0])}</span>
        <span>{currency} {formatPrice(selectedValues[1])}</span>
      </div>
    </div>
  );
}
