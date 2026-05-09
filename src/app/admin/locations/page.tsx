'use client';

import React, { useState } from 'react';
import { useOrg } from '@/context/OrgContext';
import { useTranslation } from '@/components/I18nContext';
import { Plus, Trash2, X, ChevronDown, ChevronRight, MapPin, Building2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';

interface City {
  id: string;
  nameEn: string;
  nameAr: string;
}

interface Governorate {
  id: string;
  nameEn: string;
  nameAr: string;
  cities: City[];
  org: string;
}

export default function LocationsPage() {
  const { selectedOrg } = useOrg();
  const { t } = useTranslation();

  const [governorates, setGovernorates] = useState<Governorate[]>([
    {
      id: '1',
      nameEn: 'Cairo',
      nameAr: '???????',
      cities: [
        { id: '1-1', nameEn: 'Downtown Cairo', nameAr: '??? ???????' },
        { id: '1-2', nameEn: 'Heliopolis', nameAr: '??? ???????' },
        { id: '1-3', nameEn: 'Nasr City', nameAr: '????? ???' },
        { id: '1-4', nameEn: 'Maadi', nameAr: '???????' }
      ],
      org: 'Company A'
    },
    {
      id: '2',
      nameEn: 'Alexandria',
      nameAr: '??????????',
      cities: [
        { id: '2-1', nameEn: 'Alexandria City', nameAr: '????? ??????????' },
        { id: '2-2', nameEn: 'Montaza', nameAr: '???????' },
        { id: '2-3', nameEn: 'Sidi Gaber', nameAr: '???? ????' }
      ],
      org: 'Company B'
    },
    {
      id: '3',
      nameEn: 'Giza',
      nameAr: '??????',
      cities: [
        { id: '3-1', nameEn: 'Giza City', nameAr: '????? ??????' },
        { id: '3-2', nameEn: '6th of October', nameAr: '6 ??????' },
        { id: '3-3', nameEn: 'Sheikh Zayed', nameAr: '????? ????' }
      ],
      org: 'Company A'
    },
    {
      id: '4',
      nameEn: 'Sharqia',
      nameAr: '???????',
      cities: [
        { id: '4-1', nameEn: 'Zagazig', nameAr: '????????' },
        { id: '4-2', nameEn: 'Bilbeis', nameAr: '?????' },
        { id: '4-3', nameEn: 'Minya al-Qamh', nameAr: '???? ?????' }
      ],
      org: 'Company B'
    },
    {
      id: '5',
      nameEn: 'Dakahlia',
      nameAr: '????????',
      cities: [
        { id: '5-1', nameEn: 'Mansoura', nameAr: '????????' },
        { id: '5-2', nameEn: 'Talkha', nameAr: '????' },
        { id: '5-3', nameEn: 'Mit Ghamr', nameAr: '??? ???' }
      ],
      org: 'Company A'
    }
  ]);

  const filteredGovernorates = governorates.filter(gov => gov.org === selectedOrg);

  const [expandedGovernorates, setExpandedGovernorates] = useState<Set<string>>(new Set());
  const [isGovernorateModalOpen, setIsGovernorateModalOpen] = useState(false);
  const [isCityModalOpen, setIsCityModalOpen] = useState(false);
  const [selectedGovernorateId, setSelectedGovernorateId] = useState<string | null>(null);
  const [governorateForm, setGovernorateForm] = useState({
    nameEn: '',
    nameAr: ''
  });
  const [cityForm, setCityForm] = useState({
    nameEn: '',
    nameAr: ''
  });
  const [error, setError] = useState('');

  const toggleGovernorate = (governorateId: string) => {
    const newExpanded = new Set(expandedGovernorates);
    if (newExpanded.has(governorateId)) {
      newExpanded.delete(governorateId);
    } else {
      newExpanded.add(governorateId);
    }
    setExpandedGovernorates(newExpanded);
  };

  const handleGovernorateInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setGovernorateForm(prev => ({ ...prev, [name]: value }));
  };

  const handleCityInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setCityForm(prev => ({ ...prev, [name]: value }));
  };

  const handleAddGovernorate = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!governorateForm.nameEn.trim() || !governorateForm.nameAr.trim()) {
      setError(t('allFieldsRequired'));
      return;
    }

    const newGovernorate: Governorate = {
      id: Date.now().toString(),
      nameEn: governorateForm.nameEn,
      nameAr: governorateForm.nameAr,
      cities: [],
      org: selectedOrg
    };

    setGovernorates([...governorates, newGovernorate]);
    setGovernorateForm({ nameEn: '', nameAr: '' });
    setIsGovernorateModalOpen(false);
  };

  const handleAddCity = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!cityForm.nameEn.trim() || !cityForm.nameAr.trim() || !selectedGovernorateId) {
      setError(t('allFieldsRequired'));
      return;
    }

    const newCity: City = {
      id: `${selectedGovernorateId}-${Date.now()}`,
      nameEn: cityForm.nameEn,
      nameAr: cityForm.nameAr
    };

    setGovernorates(governorates.map(gov =>
      gov.id === selectedGovernorateId
        ? { ...gov, cities: [...gov.cities, newCity] }
        : gov
    ));

    setCityForm({ nameEn: '', nameAr: '' });
    setIsCityModalOpen(false);
    setSelectedGovernorateId(null);
  };

  const handleDeleteGovernorate = (id: string) => {
    if (confirm(t('confirmDeleteGovernorate') || 'Are you sure you want to delete this governorate and all its cities?')) {
      setGovernorates(governorates.filter(gov => gov.id !== id));
      setExpandedGovernorates(prev => {
        const newSet = new Set(prev);
        newSet.delete(id);
        return newSet;
      });
    }
  };

  const handleDeleteCity = (governorateId: string, cityId: string) => {
    if (confirm(t('confirmDeleteCity') || 'Are you sure you want to delete this city?')) {
      setGovernorates(governorates.map(gov =>
        gov.id === governorateId
          ? { ...gov, cities: gov.cities.filter(city => city.id !== cityId) }
          : gov
      ));
    }
  };

  const openCityModal = (governorateId: string) => {
    setSelectedGovernorateId(governorateId);
    setCityForm({ nameEn: '', nameAr: '' });
    setError('');
    setIsCityModalOpen(true);
  };

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-[var(--text)]">
            {t('locations') || 'Egypt Locations'}
          </h1>
          <p className="text-sm text-[var(--muted)] mt-1">
            {t('manageLocations') || 'Manage governorates and cities in Egypt'}
          </p>
        </div>
        <Button
          variant="primary"
          size="sm"
          onClick={() => {
            setGovernorateForm({ nameEn: '', nameAr: '' });
            setError('');
            setIsGovernorateModalOpen(true);
          }}
        >
          <Plus size={16} />
          {t('addGovernorate') || 'Add Governorate'}
        </Button>

      </div>

      <div className="space-y-4">
        {filteredGovernorates.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <MapPin size={48} className="text-[var(--muted)] mb-4" />
            <p className="text-[var(--muted)]">
              {t('noData') || 'No governorates found'}
            </p>
          </div>
        ) : (
          filteredGovernorates.map(governorate => (
            <div
              key={governorate.id}
              className="bg-[var(--card)] rounded-lg shadow-md border border-[var(--border)] overflow-hidden"
            >
              <div className="flex items-center justify-between p-6 border-b border-[var(--border)]">
                <div className="flex items-center gap-4">
                  <Button variant="ghost" size="icon" onClick={() => toggleGovernorate(governorate.id)}>
                    {expandedGovernorates.has(governorate.id) ? (
                      <ChevronDown size={20} />
                    ) : (
                      <ChevronRight size={20} />
                    )}
                  </Button>
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg">
                      <Building2 size={20} className="text-blue-600 dark:text-blue-400" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-[var(--text)]">
                        {governorate.nameEn}
                      </h3>
                      <p className="text-sm text-[var(--muted)]">
                        {governorate.nameAr}
                      </p>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="inline-block bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-3 py-1 rounded-full text-xs font-medium">
                    {governorate.org}
                  </span>
                  <span className="text-sm text-[var(--muted)]">
                    {governorate.cities.length} {t('cities') || 'cities'}
                  </span>
                  <Button variant="success" size="sm" onClick={() => openCityModal(governorate.id)}>
                    <Plus size={14} />
                    {t('addCity') || 'Add City'}
                  </Button>
                  <Button variant="danger" size="icon" onClick={() => handleDeleteGovernorate(governorate.id)} title={t('delete') || 'Delete'}>
                    <Trash2 size={16} />
                  </Button>
                </div>
              </div>

              {expandedGovernorates.has(governorate.id) && (
                <div className="p-6 pt-0">
                  {governorate.cities.length === 0 ? (
                    <p className="text-[var(--muted)] text-sm italic">
                      {t('noCitiesFound') || 'No cities added yet'}
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {governorate.cities.map(city => (
                        <div
                          key={city.id}
                          className="flex items-center justify-between p-3 bg-[var(--input-bg-alt)] rounded-lg"
                        >
                          <div>
                            <p className="font-medium text-[var(--text)]">
                              {city.nameEn}
                            </p>
                            <p className="text-sm text-[var(--muted)]">
                              {city.nameAr}
                            </p>
                          </div>
                          <Button variant="danger" size="icon" onClick={() => handleDeleteCity(governorate.id, city.id)} title={t('delete') || 'Delete'}>
                            <Trash2 size={14} />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {isGovernorateModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-[var(--card)] rounded-lg shadow-lg max-w-md w-full">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border)]">
              <h2 className="text-xl font-bold text-[var(--text)]">
                {t('addGovernorate') || 'Add Governorate'}
              </h2>
              <Button variant="ghost" size="icon" onClick={() => setIsGovernorateModalOpen(false)} title="Close">
                <X size={20} />
              </Button>
            </div>
            <form onSubmit={handleAddGovernorate} className="p-6 space-y-4">
              {error && (
                <div className="p-3 bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400 rounded-lg text-sm">
                  {error}
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-[var(--text)] mb-2">
                  {t('nameEnglish') || 'Name (English)'}
                </label>
                <input
                  type="text"
                  name="nameEn"
                  value={governorateForm.nameEn}
                  onChange={handleGovernorateInputChange}
                  placeholder="e.g., Cairo"
                  className="w-full px-4 py-2 border border-[var(--border)] rounded-lg bg-[var(--card)] text-[var(--text)] placeholder-[var(--muted)] focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[var(--text)] mb-2">
                  {t('nameArabic') || 'Name (Arabic)'}
                </label>
                <input
                  type="text"
                  name="nameAr"
                  value={governorateForm.nameAr}
                  onChange={handleGovernorateInputChange}
                  placeholder="e.g., ???????"
                  className="w-full px-4 py-2 border border-[var(--border)] rounded-lg bg-[var(--card)] text-[var(--text)] placeholder-[var(--muted)] focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="flex gap-3 pt-4">
                <Button type="button" variant="secondary" className="flex-1" onClick={() => setIsGovernorateModalOpen(false)}>
                  {t('cancel') || 'Cancel'}
                </Button>
                <Button type="submit" variant="primary" className="flex-1">
                  {t('save') || 'Save'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isCityModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-[var(--card)] rounded-lg shadow-lg max-w-md w-full">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border)]">
              <h2 className="text-xl font-bold text-[var(--text)]">
                {t('addCity') || 'Add City'}
              </h2>
              <Button variant="ghost" size="icon" onClick={() => setIsCityModalOpen(false)} title="Close">
                <X size={20} />
              </Button>
            </div>
            <form onSubmit={handleAddCity} className="p-6 space-y-4">
              {error && (
                <div className="p-3 bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400 rounded-lg text-sm">
                  {error}
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-[var(--text)] mb-2">
                  {t('nameEnglish') || 'Name (English)'}
                </label>
                <input
                  type="text"
                  name="nameEn"
                  value={cityForm.nameEn}
                  onChange={handleCityInputChange}
                  placeholder="e.g., Downtown Cairo"
                  className="w-full px-4 py-2 border border-[var(--border)] rounded-lg bg-[var(--card)] text-[var(--text)] placeholder-[var(--muted)] focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[var(--text)] mb-2">
                  {t('nameArabic') || 'Name (Arabic)'}
                </label>
                <input
                  type="text"
                  name="nameAr"
                  value={cityForm.nameAr}
                  onChange={handleCityInputChange}
                  placeholder="e.g., ??? ???????"
                  className="w-full px-4 py-2 border border-[var(--border)] rounded-lg bg-[var(--card)] text-[var(--text)] placeholder-[var(--muted)] focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              {selectedOrg && (
                <div className="bg-[var(--input-bg-alt)] p-3 rounded-lg">
                  <p className="text-xs text-[var(--muted)]">
                    <span className="font-medium">{t('organization') || 'Organization'}:</span> {selectedOrg}
                  </p>
                </div>
              )}
              <div className="flex gap-3 pt-4">
                <Button type="button" variant="secondary" className="flex-1" onClick={() => setIsCityModalOpen(false)}>
                  {t('cancel') || 'Cancel'}
                </Button>
                <Button type="submit" variant="primary" className="flex-1">
                  {t('save') || 'Save'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
