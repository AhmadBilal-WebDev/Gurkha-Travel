'use client'
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function ActivityAiSearch({ searchResponse }) {
  const router = useRouter();

  useEffect(() => {
    if (searchResponse) {
      navigateToActivities();
    }
  }, [searchResponse]);

  const navigateToActivities = () => {
    const queryParams = new URLSearchParams();
    const city = searchResponse.city || '';
    const date = searchResponse.activityDate || searchResponse.date || '';

    if (city) {
      queryParams.append('city', city);
    }
    if (date) {
      queryParams.append('date', date);
    }
    if (searchResponse.country) {
      queryParams.append('country', searchResponse.country);
    }
    if (searchResponse.activityName) {
      queryParams.append('name', searchResponse.activityName);
    }
    if (searchResponse.currency) {
      queryParams.append('currency', searchResponse.currency);
    }

    router.push(`/activities?${queryParams.toString()}`);
  };

  return null;
}
