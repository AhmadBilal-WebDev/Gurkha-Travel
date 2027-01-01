'use client';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const CurrencyContext = createContext();
const DEFAULT_CURRENCY = 'GBP';
const STORAGE_KEY = 'selectedCurrency';
const SUPPORTED_CURRENCIES = ['USD', 'EUR', 'GBP', 'SAR'];
const ratesCache = new Map();

const normalizeCurrency = (value) => String(value || '').trim().toUpperCase();

const isSupportedCurrency = (value) => SUPPORTED_CURRENCIES.includes(normalizeCurrency(value));

const getExchangeRateUrl = (baseCurrency) =>
  `https://v6.exchangerate-api.com/v6/${process.env.NEXT_PUBLIC_CURRENCY_KEY}/latest/${baseCurrency}`;

export const CurrencyProvider = ({ children }) => {
  const [currency, setCurrencyState] = useState(DEFAULT_CURRENCY);
  const [rates, setRates] = useState({ [DEFAULT_CURRENCY]: 1 });
  const [loading, setLoading] = useState(true);
  const [hydrated, setHydrated] = useState(false);

  const setCurrency = useCallback((nextCurrency) => {
    const normalized = normalizeCurrency(nextCurrency);
    if (!isSupportedCurrency(normalized)) return;
    setCurrencyState(normalized);
  }, []);

  useEffect(() => {
    const savedCurrency = localStorage.getItem(STORAGE_KEY);
    if (isSupportedCurrency(savedCurrency)) {
      setCurrencyState(normalizeCurrency(savedCurrency));
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;

    localStorage.setItem(STORAGE_KEY, currency);

    const cachedRates = ratesCache.get(currency);
    if (cachedRates) {
      setRates(cachedRates);
      setLoading(false);
      return;
    }

    const controller = new AbortController();

    const fetchRates = async () => {
      setLoading(true);
      try {
        const response = await fetch(getExchangeRateUrl(currency), {
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error('Failed to fetch exchange rates');
        }

        const data = await response.json();
        if (data?.result !== 'success' || !data?.conversion_rates) {
          throw new Error(data?.['error-type'] || 'Failed to fetch exchange rates');
        }

        const nextRates = {
          ...data.conversion_rates,
          [currency]: 1,
        };

        ratesCache.set(currency, nextRates);
        setRates(nextRates);
      } catch (error) {
        if (error?.name === 'AbortError') return;
        console.error('Failed to fetch exchange rates', error);
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    fetchRates();

    return () => controller.abort();
  }, [currency, hydrated]);

  const value = useMemo(
    () => ({ currency, setCurrency, rates, loading }),
    [currency, setCurrency, rates, loading]
  );

  return (
    <CurrencyContext.Provider value={value}>
      {children}
    </CurrencyContext.Provider>
  );
};

export const useCurrency = () => useContext(CurrencyContext);
