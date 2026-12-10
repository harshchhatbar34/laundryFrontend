// FreshWash — StateDropdown Component
// Dropdown selector for Indian States with built-in search filter

import React from 'react';
import SearchableSelectModal from './SearchableSelectModal';
import { INDIAN_STATES } from '../../utils/constants';

export interface StateDropdownProps {
  label?: string;
  selectedState?: string;
  onSelect: (state: string) => void;
  error?: string | null;
  placeholder?: string;
}

const StateDropdown: React.FC<StateDropdownProps> = ({
  label = 'State',
  selectedState = '',
  onSelect,
  error,
  placeholder = 'Select your state',
}) => {
  return (
    <SearchableSelectModal
      label={label}
      value={selectedState}
      placeholder={placeholder}
      modalTitle="Select State"
      searchPlaceholder="Search state..."
      iconName="location-outline"
      items={INDIAN_STATES}
      error={error}
      emptyMessage="No states match your search"
      onSelect={onSelect}
    />
  );
};

export default React.memo(StateDropdown);
