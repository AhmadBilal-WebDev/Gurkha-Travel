"use client";
import React, { useEffect, useState } from "react";
import { RangeSlider } from "@mantine/core";
import { usePackageList } from "../PackageListingContext";
import { useCurrency } from "@/util/currency";
import '@/components/Hotels/HotelListing/Filters/HotelFilters.css';

const formatPrice = (value) => {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return value ?? '';
  return Number.isInteger(amount) ? String(amount) : amount.toFixed(2);
};

export default function PriceRange() {
  const { minPrice, maxPrice, resetPrice, setPriceRange } = usePackageList();
  const { currency } = useCurrency();
  const [selectedValues, setSelectedValues] = useState([minPrice, maxPrice]);

  useEffect(() => {
    setSelectedValues([minPrice, maxPrice]);
  }, [minPrice, maxPrice, resetPrice]);

  const handleChange = (values) => {
    setSelectedValues(values);
    setPriceRange(values);
  };

  return (
    <div className="hotel-filter">
      <p className="hotel-filter-section__label">Your budget</p>
      <RangeSlider
        className="hotel-filter-slider"
        min={minPrice}
        max={maxPrice}
        value={selectedValues}
        onChange={handleChange}
        minRange={0.1}
        step={0.01}
        label={null}
        color="#1a7a3c"
      />
      <div className="hotel-filter-price-ends">
        <span>{currency} {formatPrice(selectedValues[0])}</span>
        <span>{currency} {formatPrice(selectedValues[1])}</span>
      </div>
    </div>
  );
}
