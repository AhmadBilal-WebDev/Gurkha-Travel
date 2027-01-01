'use client'
import React, { useCallback, useEffect, useState } from 'react'
import { RangeSlider, SegmentedControl, Center } from '@mantine/core'
import { useFilters } from './FilterContext'
import { useCurrency } from '@/util/currency'
import { ConvertPrice } from '@/components/Currency/ConvertPrice'
import { IoIosPeople, IoIosPerson } from 'react-icons/io';
import styles from './UmrahFilter.module.css';

export default function PriceRange() {
    const { priceRange, setPriceRange, minPrice, maxPrice, priceType, setPriceType, currency: baseCurrency } = useFilters();
    const { currency: selectedCurrency, rates } = useCurrency();
    const [sliderRange, setSliderRange] = useState(priceRange);

    const convertToDisplay = useCallback((value) => {
        if (value == null || isNaN(value)) return 0;
        if (!baseCurrency || !selectedCurrency || !rates[baseCurrency] || !rates[selectedCurrency]) {
            return Number(value);
        }
        if (baseCurrency === selectedCurrency) return Number(value);
        const { newprice } = ConvertPrice(value, baseCurrency, selectedCurrency, rates);
        return Math.round(Number(newprice));
    }, [baseCurrency, selectedCurrency, rates]);

    const convertToBase = useCallback((value) => {
        if (value == null || isNaN(value)) return 0;
        if (!baseCurrency || !selectedCurrency || !rates[baseCurrency] || !rates[selectedCurrency]) {
            return Number(value);
        }
        if (baseCurrency === selectedCurrency) return Number(value);
        const { newprice } = ConvertPrice(value, selectedCurrency, baseCurrency, rates);
        return Math.round(Number(newprice));
    }, [baseCurrency, selectedCurrency, rates]);

    const displayMin = Math.floor(convertToDisplay(minPrice));
    const displayMax = Math.ceil(convertToDisplay(maxPrice));

    useEffect(() => {
        setSliderRange([
            convertToDisplay(priceRange[0]),
            convertToDisplay(priceRange[1]),
        ]);
    }, [priceRange, convertToDisplay]);

    const handleSliderChangeEnd = (values) => {
        // Keep true bounds when handles sit at the ends so decimal prices are not clipped
        const nextMin = values[0] <= displayMin ? minPrice : convertToBase(values[0]);
        const nextMax = values[1] >= displayMax ? maxPrice : convertToBase(values[1]);
        setPriceRange([nextMin, nextMax]);
    };

    const formatPrice = (value) => {
        const num = Number(value);
        const formatted = num % 1 === 0
            ? num.toLocaleString('en-GB')
            : Number(num).toFixed(2);
        return `${selectedCurrency} ${formatted}`;
    };

    return (
        <div className={styles.section}>
            <p className={styles.sectionLabel}>Price</p>

            <SegmentedControl
                fullWidth
                orientation="vertical"
                withItemsBorders={false}
                radius="xl"
                className={`${styles.pillControl} ${styles.priceToggle}`}
                value={priceType}
                onChange={setPriceType}
                data={[
                    {
                        label: (
                            <Center style={{ gap: 5 }}>
                                <IoIosPeople size={15} />
                                <span>Total Price</span>
                            </Center>
                        ),
                        value: "total"
                    },
                    {
                        label: (
                            <Center style={{ gap: 5 }}>
                                <IoIosPerson size={15} />
                                <span>Price Per Person</span>
                            </Center>
                        ),
                        value: "pp"
                    },
                ]}
                mb="md"
            />

            <div className={styles.priceSlider}>
                <RangeSlider
                    className="mb-1"
                    value={sliderRange}
                    onChange={setSliderRange}
                    onChangeEnd={handleSliderChangeEnd}
                    pushOnOverlap={false}
                    min={displayMin}
                    max={displayMax}
                    step={1}
                    label={null}
                    color="#c5a059"
                />
                <div className={styles.priceLabels}>
                    <p className={styles.priceLabel}>{formatPrice(sliderRange[0])}</p>
                    <p className={styles.priceLabel}>{formatPrice(sliderRange[1])}</p>
                </div>
            </div>
        </div>
    )
}
