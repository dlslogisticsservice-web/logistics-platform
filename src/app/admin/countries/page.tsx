'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useOrg } from '@/context/OrgContext';
import { useTranslation } from '@/components/I18nContext';
import { Globe, DollarSign, Star, Edit2, Save, X, Check } from 'lucide-react';
import { Button } from '@/components/ui/Button';

interface Country {
  id: string;
  nameEn: string;
  nameAr: string;
  currency: string;
  currencyName: string;
  flag: string;
  isDefault: boolean;
  org: string;
}

export default function CountriesPage() {
  const { selectedOrg } = useOrg();
  const { t } = useTranslation();

  const [countries, setCountries] = useState<Country[]>([
    {
      id: 'eg',
      nameEn: 'Egypt',
      nameAr: 'مصر',
      currency: 'EGP',
      currencyName: 'Egyptian Pound',
      flag: '🇪🇬',
      isDefault: true,
      org: 'Company A'
    },
    {
      id: 'sa',
      nameEn: 'Saudi Arabia',
      nameAr: 'المملكة العربية السعودية',
      currency: 'SAR',
      currencyName: 'Saudi Riyal',
      flag: '🇸🇦',
      isDefault: false,
      org: 'Company B'
    },
    {
      id: 'ae',
      nameEn: 'United Arab Emirates',
      nameAr: 'الإمارات العربية المتحدة',
      currency: 'AED',
      currencyName: 'UAE Dirham',
      flag: '🇦🇪',
      isDefault: false,
      org: 'Company A'
    },
    {
      id: 'kw',
      nameEn: 'Kuwait',
      nameAr: 'الكويت',
      currency: 'KWD',
      currencyName: 'Kuwaiti Dinar',
      flag: '🇰🇼',
      isDefault: false,
      org: 'Company B'
    },
    {
      id: 'bh',
      nameEn: 'Bahrain',
      nameAr: 'البحرين',
      currency: 'BHD',
      currencyName: 'Bahraini Dinar',
      flag: '🇧🇭',
      isDefault: false,
      org: 'Company A'
    },
    {
      id: 'jo',
      nameEn: 'Jordan',
      nameAr: 'الأردن',
      currency: 'JOD',
      currencyName: 'Jordanian Dinar',
      flag: '🇯🇴',
      isDefault: false,
      org: 'Company B'
    }
  ]);

  const filteredCountries = useMemo(() => {
    return countries.filter(country => country.org === selectedOrg);
  }, [countries, selectedOrg]);

  const [editingCurrency, setEditingCurrency] = useState<string | null>(null);
  const [currencyValue, setCurrencyValue] = useState('');
  const [error, setError] = useState('');

  // Load data from localStorage on mount
  useEffect(() => {
    const savedCountries = localStorage.getItem('countries');
    if (savedCountries) {
      try {
        setCountries(JSON.parse(savedCountries));
      } catch (err) {
        console.error('Failed to load countries from localStorage:', err);
      }
    }
  }, []);

  // Save to localStorage whenever countries change
  useEffect(() => {
    localStorage.setItem('countries', JSON.stringify(countries));
  }, [countries]);

  const handleSetDefault = (countryId: string) => {
    setCountries(countries.map(country => ({
      ...country,
      isDefault: country.id === countryId
    })));
  };

  const handleEditCurrency = (countryId: string, currentCurrency: string) => {
    setEditingCurrency(countryId);
    setCurrencyValue(currentCurrency);
    setError('');
  };

  const handleSaveCurrency = (countryId: string) => {
    if (!currencyValue.trim()) {
      setError(t('currencyRequired') || 'Currency code is required');
      return;
    }

    // Basic validation for currency code (3 letters)
    if (currencyValue.length !== 3 || !/^[A-Z]{3}$/.test(currencyValue)) {
      setError(t('invalidCurrency') || 'Currency code must be 3 uppercase letters');
      return;
    }

    setCountries(countries.map(country =>
      country.id === countryId
        ? { ...country, currency: currencyValue.toUpperCase() }
        : country
    ));

    setEditingCurrency(null);
    setCurrencyValue('');
    setError('');
  };

  const handleCancelEdit = () => {
    setEditingCurrency(null);
    setCurrencyValue('');
    setError('');
  };

  const filteredDefaultCountry = filteredCountries.find(c => c.isDefault);

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-[var(--text)]">
            {t('countriesCurrencies') || 'Countries & Currencies'}
          </h1>
          <p className="text-sm text-[var(--muted)] mt-1">
            {t('manageCountriesCurrencies') || 'Manage countries and their currencies'}
          </p>
        </div>
      </div>

      {/* Default Country Display */}
      {filteredDefaultCountry && (
        <div className="bg-gradient-to-r from-indigo-500 to-purple-600 rounded-lg p-6 text-white">
          <div className="flex items-center gap-4">
            <div className="text-4xl">{filteredDefaultCountry.flag}</div>
            <div>
              <h2 className="text-xl font-bold flex items-center gap-2">
                <Star size={20} className="text-yellow-300" />
                {t('defaultCountry') || 'Default Country'}
              </h2>
              <p className="text-indigo-100">
                {filteredDefaultCountry.nameEn} ({filteredDefaultCountry.nameAr})
              </p>
              <p className="text-sm text-indigo-200 mt-1">
                {t('currency') || 'Currency'}: {filteredDefaultCountry.currency} - {filteredDefaultCountry.currencyName}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Countries Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredCountries.map(country => (
          <div
            key={country.id}
            className={`bg-[var(--card)] rounded-lg shadow-md border overflow-hidden transition-all ${
              country.isDefault
                ? 'border-indigo-500 ring-2 ring-indigo-500/20'
                : 'border-[var(--border)]'
            }`}
          >
            {/* Country Header */}
            <div className="p-6 border-b border-[var(--border)]">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="text-3xl">{country.flag}</div>
                  <div>
                    <h3 className="font-semibold text-[var(--text)]">
                      {country.nameEn}
                    </h3>
                    <p className="text-sm text-[var(--muted)]">
                      {country.nameAr}
                    </p>
                  </div>
                </div>
                {country.isDefault && (
                  <div className="flex items-center gap-1 text-yellow-500">
                    <Star size={16} fill="currentColor" />
                    <span className="text-xs font-medium">
                      {t('default') || 'Default'}
                    </span>
                  </div>
                )}
              </div>

              {/* Currency Section */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-[var(--text)]">
                    {t('currency') || 'Currency'}
                  </span>
                  {editingCurrency === country.id ? (
                    <div className="flex items-center gap-2">
                      <Button variant="ghost" size="icon" onClick={() => handleSaveCurrency(country.id)} title={t('save') || 'Save'}>
                        <Check size={16} />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={handleCancelEdit} title={t('cancel') || 'Cancel'}>
                        <X size={16} />
                      </Button>
                    </div>
                  ) : (
                    <Button variant="ghost" size="icon" onClick={() => handleEditCurrency(country.id, country.currency)} title={t('edit') || 'Edit'}>
                      <Edit2 size={16} />
                    </Button>
                  )}
                </div>

                {editingCurrency === country.id ? (
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={currencyValue}
                      onChange={(e) => setCurrencyValue(e.target.value.toUpperCase())}
                      placeholder="e.g., EGP"
                      maxLength={3}
                      className="w-full px-3 py-2 border border-[var(--border)] rounded-lg bg-[var(--card)] text-[var(--text)] text-center font-mono font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    {error && (
                      <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center gap-2 p-3 bg-[var(--input-bg-alt)] rounded-lg">
                    <DollarSign size={16} className="text-green-600" />
                    <div>
                      <p className="font-bold text-[var(--text)]">
                        {country.currency}
                      </p>
                      <p className="text-xs text-[var(--muted)]">
                        {country.currencyName}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Actions */}
            <div className="p-4 bg-[var(--input-bg-alt)]/50">
              {!country.isDefault && (
                <Button
                  variant="primary"
                  className="w-full"
                  onClick={() => handleSetDefault(country.id)}
                >
                  <Star size={16} />
                  {t('setAsDefault') || 'Set as Default'}
                </Button>
              )}
              {country.isDefault && (
                <div className="w-full flex items-center justify-center gap-2 bg-yellow-100 dark:bg-yellow-900/30 text-yellow-800 dark:text-yellow-300 px-4 py-2 rounded-lg font-medium">
                  <Star size={16} fill="currentColor" />
                  {t('currentDefault') || 'Current Default'}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Info Section */}
      <div className="bg-blue-50 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
        <div className="flex items-start gap-3">
          <Globe size={20} className="text-blue-600 dark:text-blue-400 mt-0.5" />
          <div>
            <h3 className="font-medium text-blue-900 dark:text-blue-100">
              {t('countryCurrencyInfo') || 'Country & Currency Information'}
            </h3>
            <p className="text-sm text-blue-700 dark:text-blue-300 mt-1">
              {t('countryCurrencyDescription') || 'Manage the countries your logistics platform operates in and their respective currencies. The default country will be used for system-wide settings and calculations.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}