import React from 'react'
import { useHotelList } from '../HotelListingContext';
import FilterOptionRow from './FilterOptionRow';
import './HotelFilters.css';

const MEAL_OPTIONS = [
  { value: 'room only', label: 'Room only' },
  { value: 'breakfast', label: 'Breakfast' },
  { value: 'bed and breakfast', label: 'Bed and breakfast' },
  { value: 'half board', label: 'Half board' },
  { value: 'full board', label: 'Full board' },
];

export default function MealType() {
    const { meal, setMeal, mealCounts } = useHotelList();

    const handleCheckboxChange = (value) => {
    if (meal.includes(value)) {
      setMeal(meal.filter((s) => s !== value));
    } else {
      setMeal([...meal, value]);
    }
  };
    return (
        <div className="hotel-filter">
            <p className='hotel-filter-section__label'>Meal type</p>
            <div className="hotel-filter-checkbox-group">
                {MEAL_OPTIONS.map((option) => (
                  <FilterOptionRow
                    key={option.value}
                    checked={meal.includes(option.value)}
                    onChange={() => handleCheckboxChange(option.value)}
                    label={option.label}
                    count={mealCounts?.[option.value] ?? 0}
                  />
                ))}
            </div>
        </div>
    )
}
