"use client";
import React, { useEffect, useState } from "react";
import { RangeSlider } from "@mantine/core";
import { useTransferList } from "../TransferListingContext";
import { useCurrency } from "@/util/currency";
import "@/components/Hotels/HotelListing/Filters/HotelFilters.css";

const CURRENCY_SYMBOLS = {
  GBP: "GBP",
  EUR: "EUR",
  USD: "USD",
  SAR: "SAR",
};

const formatPrice = (value) => {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return value ?? "";
  return Number.isInteger(amount) ? String(amount) : amount.toFixed(2);
};

const formatMoney = (currency, value) => {
  const code = String(currency || "").trim().toUpperCase();
  const symbol = CURRENCY_SYMBOLS[code] || currency || "";
  const gap = symbol.length > 1 ? " " : "";
  return `${symbol}${gap}${formatPrice(value)}`;
};

export default function PriceRange() {
  const { minPrice, maxPrice, resetPrice, priceRange, setPriceRange } = useTransferList();
  const { currency } = useCurrency();
  const min = Number(minPrice) || 0;
  const max = Number(maxPrice) || 0;
  const sliderMax = max > min ? max : min + 1;

  const [selectedValues, setSelectedValues] = useState([
    Number.isFinite(Number(priceRange?.[0])) ? Number(priceRange[0]) : min,
    Number.isFinite(Number(priceRange?.[1])) ? Number(priceRange[1]) : max,
  ]);

  useEffect(() => {
    const low = Number(priceRange?.[0]);
    const high = Number(priceRange?.[1]);

    if (!Number.isFinite(low) || !Number.isFinite(high)) {
      setSelectedValues([min, max]);
      return;
    }

    setSelectedValues([
      Math.min(Math.max(low, min), max),
      Math.min(Math.max(high, min), max),
    ]);
  }, [priceRange, min, max, resetPrice]);

  const handleChange = (values) => {
    setSelectedValues(values);
    setPriceRange(values);
  };

  return (
    <div className="hotel-filter">
      <p className="hotel-filter-section__label">Price per vehicle</p>
      <RangeSlider
        className="hotel-filter-slider"
        min={min}
        max={sliderMax}
        color="#1a7a3c"
        value={selectedValues}
        onChange={handleChange}
        minRange={0}
        step={0.01}
        label={null}
        disabled={max <= min}
      />
      <div className="hotel-filter-price-ends">
        <span>{formatMoney(currency, selectedValues[0])}</span>
        <span>
          <span>{formatMoney(currency, selectedValues[1])}</span>
        </span>
      </div>
    </div>
  );
}
