// FreshWash — PincodeDropdown Component
// Dropdown selector for Pincodes based on selected City with verified city datasets,
// strict district filtering to eliminate false positives, and custom pincode typing.

import React, { useState, useEffect } from 'react';
import SearchableSelectModal from './SearchableSelectModal';
import { getKnownCityPincodes } from '../../utils/cityPincodes';

export interface PincodeDropdownProps {
  label?: string;
  selectedCity?: string;
  selectedPincode?: string;
  onSelect: (pincode: string) => void;
  error?: string | null;
  placeholder?: string;
}

const PincodeDropdown: React.FC<PincodeDropdownProps> = ({
  label = 'Pincode',
  selectedCity = '',
  selectedPincode = '',
  onSelect,
  error,
  placeholder = 'Select pincode',
}) => {
  const [pincodes, setPincodes] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!selectedCity?.trim()) {
      setPincodes([]);
      return;
    }

    let isMounted = true;
    const cleanCity = selectedCity
      .toLowerCase()
      .replace(/\s*(city|district|taluka|division)\s*/gi, '')
      .trim();

    // 1. Instantly seed with verified city pincodes if known (offline, instant)
    const knownPins = getKnownCityPincodes(selectedCity);
    if (knownPins.length > 0) {
      setPincodes(knownPins);
    }

    // 2. Fetch from India Post API with strict district matching
    const fetchPincodes = async () => {
      if (knownPins.length === 0) setLoading(true);
      try {
        const response = await fetch(
          `https://api.postalpincode.in/postoffice/${encodeURIComponent(cleanCity)}`
        );
        const data = await response.json();

        if (
          isMounted &&
          data?.[0]?.Status === 'Success' &&
          Array.isArray(data[0].PostOffice)
        ) {
          // Strict filter: only include post offices whose District matches the selected city!
          const validPostOffices = data[0].PostOffice.filter((po: any) => {
            const poDistrict = (po.District || '')
              .toLowerCase()
              .replace(/\s*(district|city)\s*/gi, '')
              .trim();
            return (
              poDistrict.includes(cleanCity) ||
              cleanCity.includes(poDistrict) ||
              (po.Circle && po.Circle.toLowerCase().includes(cleanCity))
            );
          });

          const apiPins = validPostOffices
            .map((po: any) => po.Pincode)
            .filter(Boolean);

          const combined = Array.from(new Set([...knownPins, ...apiPins])).sort();
          if (combined.length > 0) {
            setPincodes(combined);
          } else if (knownPins.length === 0) {
            setPincodes([]);
          }
        }
      } catch {
        // If API fails, keep knownPins if any
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchPincodes();

    return () => {
      isMounted = false;
    };
  }, [selectedCity]);

  const disabledAlert = !selectedCity?.trim()
    ? {
        title: 'Select City First',
        message: 'Please select a city to view available pincodes.',
      }
    : undefined;

  return (
    <SearchableSelectModal
      label={label}
      value={selectedPincode}
      placeholder={placeholder}
      modalTitle="Select Pincode"
      searchPlaceholder="Search or type 6-digit pincode..."
      iconName="mail-outline"
      items={pincodes}
      isLoading={loading}
      error={error}
      keyboardType="numeric"
      allowCustomValue
      disabledAlert={disabledAlert}
      emptyMessage={
        !selectedCity?.trim()
          ? 'Please select a city first'
          : loading
          ? 'Fetching pincodes...'
          : 'No pincodes found. Type your 6-digit pincode to use it.'
      }
      onSelect={onSelect}
    />
  );
};

export default React.memo(PincodeDropdown);
