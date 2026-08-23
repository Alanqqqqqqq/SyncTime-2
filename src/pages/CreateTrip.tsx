import React, { useState, useEffect, useRef } from 'react';
import { Plus, Calendar, X, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { motion, AnimatePresence } from 'framer-motion';
import { BudgetLevel, SeekingGender, Trip, Accommodation } from '../types';
import { COUNTRIES, getCitiesByCountry } from '../lib/locationData';
import { createTripAPI } from '../services/api';

const API_BASE_URL = 'http://localhost:5000/api';

const Label = ({ children, required = false }: { children: React.ReactNode, required?: boolean }) => (
  <label className="block text-sm font-medium text-apple-gray-400 mb-2">
    {children} {required && <span className="text-red-400">*</span>}
  </label>
);

const Input = ({ className = '', hasError = false, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { hasError?: boolean }) => (
  <input 
    {...props} 
    className={`w-full h-12 bg-apple-gray-50 rounded-xl px-4 text-sm focus:outline-none focus:ring-1 ${
      hasError ? 'ring-2 ring-red-400 border border-red-400 bg-red-50/20' : 'focus:ring-apple-gray-200'
    } ${className}`}
  />
);

const AutocompleteInput = ({ 
  value, 
  onChange, 
  placeholder, 
  suggestions, 
  icon: Icon,
  hasError = false
}: { 
  value: string, 
  onChange: (val: string) => void, 
  placeholder?: string, 
  suggestions: string[],
  icon?: any,
  hasError?: boolean
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [filtered, setFiltered] = useState<string[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (value && value.trim()) {
      const query = value.toLowerCase().trim();
      const matches = suggestions.filter(s => 
        s.toLowerCase().includes(query) && s.toLowerCase() !== query
      );
      setFiltered(matches.slice(0, 5));
      setIsOpen(matches.length > 0);
    } else {
      setFiltered([]);
      setIsOpen(false);
    }
  }, [value, suggestions]);

  return (
    <div className="relative" ref={containerRef}>
      <div className="relative">
        <Input 
          value={value} 
          onChange={e => onChange(e.target.value)} 
          placeholder={placeholder}
          hasError={hasError}
          onFocus={() => {
            if (filtered.length > 0) setIsOpen(true);
          }}
        />
        {Icon && (
          <div className="absolute right-4 top-1/2 -translate-y-1/2 text-apple-gray-300">
            <Icon size={16} />
          </div>
        )}
      </div>
      
      <AnimatePresence>
        {isOpen && (
          <motion.div 
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="absolute top-full left-0 right-0 bg-white border border-apple-gray-100/50 rounded-xl mt-2 shadow-xl z-[200] overflow-hidden backdrop-blur-xl"
          >
            {filtered.map(s => (
              <button
                key={s}
                type="button"
                className="w-full text-left px-5 py-3.5 text-sm hover:bg-apple-gray-50 transition-colors border-b border-apple-gray-100 last:border-0 flex items-center gap-3"
                onClick={() => {
                  onChange(s);
                  setIsOpen(false);
                }}
              >
                <Search size={14} className="text-apple-gray-300 shrink-0" />
                <span className="text-apple-gray-600 font-medium">{s}</span>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export const CreateTripView: React.FC<{ onCancel: () => void, editingTrip?: Trip }> = ({ onCancel, editingTrip }) => {
  const { user } = useAuth();
  const [country, setCountry] = useState('');
  const [cities, setCities] = useState<string[]>(['']);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [isAdjustable, setIsAdjustable] = useState(false);
  const [departureCountry, setDepartureCountry] = useState('');
  const [departureCity, setDepartureCity] = useState('');
  const [totalPeople, setTotalPeople] = useState(1);
  const [recruitingCount, setRecruitingCount] = useState(1);
  const [seekingGender, setSeekingGender] = useState<SeekingGender>('男女');
  const [arrivalMethod, setArrivalMethod] = useState('');
  const [transportInfo, setTransportInfo] = useState('');
  const [accommodationStatus, setAccommodationStatus] = useState<'已定' | '待定'>('待定');
  const [accommodations, setAccommodations] = useState<Accommodation[]>([{ id: Math.random().toString(36).substr(2, 9), note: '', hotelName: '', address: '', mapLink: '' }]);
  const [notes, setNotes] = useState('');
  const [budgetLevel, setBudgetLevel] = useState<BudgetLevel>('低價');
  const [isFriendsOnly, setIsFriendsOnly] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (editingTrip) {
      setCountry(editingTrip.country);
      setCities(editingTrip.cities);
      setStartDate(editingTrip.startDate);
      setEndDate(editingTrip.endDate);
      setIsAdjustable(editingTrip.isAdjustable);
      setDepartureCountry(editingTrip.departureCountry || '');
      setDepartureCity(editingTrip.departureCity || '');
      setTotalPeople(editingTrip.totalPeople);
      setRecruitingCount(editingTrip.recruitingCount);
      setSeekingGender(editingTrip.seekingGender);
      setArrivalMethod(editingTrip.arrivalMethod || '');
      setTransportInfo(editingTrip.transportInfo || '');
      setAccommodationStatus(editingTrip.accommodationStatus);
      if (editingTrip.accommodations && editingTrip.accommodations.length > 0) {
        setAccommodations(editingTrip.accommodations);
      } else {
        setAccommodations([{ id: Math.random().toString(36).substr(2, 9), note: '', hotelName: '', address: '', mapLink: '' }]);
      }
      setNotes(editingTrip.notes);
      setBudgetLevel(editingTrip.budgetLevel);
      setIsFriendsOnly(editingTrip.isFriendsOnly || false);
    }
  }, [editingTrip]);

  const addCity = () => setCities([...cities, '']);
  const updateCity = (index: number, val: string) => {
    const newCities = [...cities];
    newCities[index] = val;
    setCities(newCities);
    if (fieldErrors.city) {
      setFieldErrors(prev => ({ ...prev, city: false }));
    }
  };
  const removeCity = (index: number) => {
    if (cities.length > 1) {
      setCities(cities.filter((_, i) => i !== index));
    }
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;

    const trimmedCountry = country.trim();
    const validCities = cities.map(c => c.trim()).filter(Boolean);
    const errors: Record<string, boolean> = {};
    const missingFields: string[] = [];

    if (!trimmedCountry) {
      errors.country = true;
      missingFields.push('預計前往國家');
    }
    if (validCities.length === 0) {
      errors.city = true;
      missingFields.push('預計前往城市');
    }
    if (!startDate) {
      errors.startDate = true;
      missingFields.push('預計旅遊開始日期');
    }
    if (!endDate) {
      errors.endDate = true;
      missingFields.push('預計旅遊結束日期');
    }

    if (missingFields.length > 0) {
      setFieldErrors(errors);
      alert(`請填寫以下必填欄位：\n• ${missingFields.join('\n• ')}`);
      return;
    }

    if (new Date(startDate) > new Date(endDate)) {
      setFieldErrors({ startDate: true, endDate: true });
      alert('預計旅遊結束日期不能早於開始日期！');
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);

    const payload = {
      author_id: user?.uid ? (isNaN(Number(user.uid)) ? 1 : Number(user.uid)) : 1,
      country: trimmedCountry,
      cities: validCities,
      start_date: startDate,
      end_date: endDate,
      total_people: Number(totalPeople) || 1,
      recruiting_count: Number(recruitingCount) || 1,
      seeking_gender: seekingGender,
      budget_level: budgetLevel,
      notes,
    };

    try {
      if (editingTrip) {
        const res = await fetch(`${API_BASE_URL}/trips/${editingTrip.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error('更新失敗');
      } else {
        await createTripAPI(payload);
      }
      alert(editingTrip ? '行程更新成功！' : '行程發布成功！');
      onCancel();
    } catch (e) {
      console.error('發布/更新行程失敗:', e);
      alert('發布失敗，請確認後端伺服器 (http://localhost:5000) 是否順利運行！');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[120] bg-white overflow-y-auto font-sans h-screen overscroll-contain">
      <div className="sticky top-0 bg-white/90 backdrop-blur-xl z-[130] px-6 pt-12 pb-4 flex items-center justify-between border-b border-apple-gray-100/50">
        <button onClick={onCancel} className="text-apple-gray-300 font-medium text-sm">取消</button>
        <h1 className="text-lg font-bold tracking-tight">{editingTrip ? '編輯貼文' : '發布徵旅伴'}</h1>
        <button 
          onClick={handleSubmit} 
          disabled={isSubmitting}
          className={`font-bold text-sm transition-opacity ${isSubmitting ? 'text-apple-blue/50' : 'text-apple-blue'}`}
        >
          {isSubmitting ? '儲存中...' : (editingTrip ? '儲存' : '發布')}
        </button>
      </div>

      <div className="p-6 space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-40">
        {/* Destination */}
        <section className="space-y-4">
          <div>
            <Label required>預計前往國家</Label>
            <AutocompleteInput 
              value={country} 
              onChange={val => {
                setCountry(val);
                if (fieldErrors.country) setFieldErrors(prev => ({ ...prev, country: false }));
              }} 
              placeholder="例如：日本"
              suggestions={COUNTRIES}
              hasError={fieldErrors.country}
            />
            {fieldErrors.country && (
              <p className="text-xs text-red-500 font-bold mt-1.5 flex items-center gap-1">
                ⚠️ 請填寫預計前往國家
              </p>
            )}
          </div>
          <div>
            <Label required>預計前往城市</Label>
            <div className="space-y-3">
              {cities.map((city, index) => (
                <div key={index} className="flex gap-2">
                  <div className="flex-1">
                    <AutocompleteInput 
                      value={city} 
                      onChange={val => updateCity(index, val)} 
                      placeholder={`第 ${index + 1} 個城市`}
                      suggestions={country ? getCitiesByCountry(country) : []}
                      hasError={fieldErrors.city && cities.filter(c => c.trim()).length === 0}
                    />
                  </div>
                  {cities.length > 1 && (
                    <button onClick={() => removeCity(index)} className="p-2 text-red-300">
                      <X size={20} />
                    </button>
                  )}
                </div>
              ))}
              {fieldErrors.city && (
                <p className="text-xs text-red-500 font-bold mt-1 flex items-center gap-1">
                  ⚠️ 請填寫至少一個預計前往城市
                </p>
              )}
              <button 
                onClick={addCity}
                className="flex items-center gap-1 text-sm text-apple-gray-400 font-medium py-2 hover:text-apple-gray-600 transition-colors"
              >
                <Plus size={16} /> 新增城市
              </button>
            </div>
          </div>
        </section>

        {/* Date */}
        <section className="space-y-4">
          <Label required>預計旅遊日期</Label>
          <div className="flex flex-col gap-3">
            <div>
              <div className={`flex items-center gap-3 rounded-xl px-4 h-12 ${
                fieldErrors.startDate ? 'bg-red-50/30 border border-red-400 ring-2 ring-red-400' : 'bg-apple-gray-50'
              }`}>
                <Calendar size={18} className={fieldErrors.startDate ? "text-red-400" : "text-apple-gray-300"} />
                <input 
                  type="date" 
                  value={startDate} 
                  onChange={e => {
                    setStartDate(e.target.value);
                    if (fieldErrors.startDate) setFieldErrors(prev => ({ ...prev, startDate: false }));
                  }} 
                  className="flex-1 bg-transparent text-sm focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-center">
              <span className="text-apple-gray-300 text-sm font-medium">至</span>
            </div>

            <div>
              <div className={`flex items-center gap-3 rounded-xl px-4 h-12 ${
                fieldErrors.endDate ? 'bg-red-50/30 border border-red-400 ring-2 ring-red-400' : 'bg-apple-gray-50'
              }`}>
                <Calendar size={18} className={fieldErrors.endDate ? "text-red-400" : "text-apple-gray-300"} />
                <input 
                  type="date" 
                  value={endDate} 
                  onChange={e => {
                    setEndDate(e.target.value);
                    if (fieldErrors.endDate) setFieldErrors(prev => ({ ...prev, endDate: false }));
                  }} 
                  className="flex-1 bg-transparent text-sm focus:outline-none"
                />
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 pt-2">
            <input 
              type="checkbox" 
              id="adjustable" 
              checked={isAdjustable} 
              onChange={e => setIsAdjustable(e.target.checked)}
              className="w-5 h-5 rounded border-apple-gray-200 text-apple-gray-600 focus:ring-apple-gray-100"
            />
            <label htmlFor="adjustable" className="text-sm text-apple-gray-400">可調整時間</label>
          </div>
        </section>

        {/* Departure */}
        <section className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>出發國家</Label>
            <AutocompleteInput 
              value={departureCountry} 
              onChange={setDepartureCountry} 
              suggestions={COUNTRIES}
            />
          </div>
          <div className="space-y-2">
            <Label>出發城市</Label>
            <AutocompleteInput 
              value={departureCity} 
              onChange={setDepartureCity} 
              suggestions={departureCountry ? getCitiesByCountry(departureCountry) : []}
            />
          </div>
        </section>

        {/* Numbers */}
        <section className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>旅遊總人數</Label>
            <Input type="number" min={1} value={totalPeople} onChange={e => setTotalPeople(Number(e.target.value))} />
          </div>
          <div className="space-y-2">
            <Label>預計徵旅伴人數</Label>
            <Input type="number" min={1} value={recruitingCount} onChange={e => setRecruitingCount(Number(e.target.value))} />
          </div>
        </section>

        {/* Gender & Budget */}
        <section className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>徵旅伴性別</Label>
            <select 
              value={seekingGender} 
              onChange={e => setSeekingGender(e.target.value as SeekingGender)}
              className="w-full h-12 bg-apple-gray-50 rounded-xl px-4 text-sm focus:outline-none appearance-none"
            >
              <option value="男">男</option>
              <option value="女">女</option>
              <option value="男女">男女</option>
            </select>
          </div>
          <div className="space-y-2">
            <Label>旅遊預算</Label>
            <select 
              value={budgetLevel} 
              onChange={e => setBudgetLevel(e.target.value as BudgetLevel)}
              className="w-full h-12 bg-apple-gray-50 rounded-xl px-4 text-sm focus:outline-none appearance-none"
            >
              <option value="低價">低價旅遊</option>
              <option value="中價">中價旅遊</option>
              <option value="高價">高價旅遊</option>
            </select>
          </div>
        </section>

        {/* Notes */}
        <section className="space-y-4">
          <div>
            <Label>備註 (Note)</Label>
            <textarea
              value={notes}
              onChange={e => setNotes(e.target.value)}
              className="w-full h-32 bg-apple-gray-50 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-1 focus:ring-apple-gray-200 resize-none"
              placeholder="寫下你的要求或期待..."
            />
          </div>
        </section>
      </div>
    </div>
  );
};