// FreshWash — CityDropdown Component
// Dropdown selector for Cities based on selected Indian State using country-state-city package

import React, { useMemo } from 'react';
import SearchableSelectModal from './SearchableSelectModal';
import { State, City } from 'country-state-city';

export interface CityDropdownProps {
  label?: string;
  selectedState?: string;
  selectedCity?: string;
  onSelect: (city: string) => void;
  error?: string | null;
  placeholder?: string;
}

const CityDropdown: React.FC<CityDropdownProps> = ({
  label = 'City',
  selectedState = '',
  selectedCity = '',
  onSelect,
  error,
  placeholder = 'Select your city',
}) => {
  const citiesList = useMemo(() => {
    if (!selectedState?.trim()) return [];

    const states = State.getStatesOfCountry('IN');
    const matchedState = states.find(
      (s) => s.name.toLowerCase() === selectedState.toLowerCase().trim()
    );

    if (!matchedState) return [];

    const cities = City.getCitiesOfState('IN', matchedState.isoCode);
    return cities.map((c) => c.name);
  }, [selectedState]);

  const disabledAlert = !selectedState?.trim()
    ? {
        title: 'Select State First',
        message: 'Please select a state to view available cities.',
      }
    : undefined;

  return (
    <SearchableSelectModal
      label={label}
      value={selectedCity}
      placeholder={placeholder}
      modalTitle="Select City"
      searchPlaceholder="Search city..."
      iconName="business-outline"
      items={citiesList}
      error={error}
      disabledAlert={disabledAlert}
      emptyMessage={
        !selectedState?.trim()
          ? 'Please select a state first'
          : 'No cities match your search'
      }
      onSelect={onSelect}
    />
  );
};

export default React.memo(CityDropdown);
