import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, MapPin, DollarSign, RotateCcw, Check, SlidersHorizontal } from 'lucide-react';
import { ROXAS_BARANGAYS, JOB_CATEGORIES } from '../constants';
import { useViewportMode } from '../hooks/useViewportMode';

export interface FilterState {
  location: string;
  minSalary: number;
  maxSalary: number;
  workModel: string; // 'all' | 'On-site' | 'Hybrid' | 'Remote'
  experienceLevel: string; // 'all' | 'Internship' | 'Entry level' | 'Associate' | 'Mid-Senior level' | 'Director' | 'Executive'
  jobTitle: string;
  category: string;
}

interface JobFilterModalProps {
  isOpen: boolean;
  onClose: () => void;
  filters: FilterState;
  onApplyFilters: (newFilters: FilterState) => void;
  onResetFilters: () => void;
}

export const JobFilterModal: React.FC<JobFilterModalProps> = ({
  isOpen,
  onClose,
  filters,
  onApplyFilters,
  onResetFilters,
}) => {
  const { isMobile } = useViewportMode();
  const [localFilters, setLocalFilters] = useState<FilterState>(filters);

  // Sync when opened
  React.useEffect(() => {
    setLocalFilters(filters);
  }, [filters, isOpen]);

  if (!isOpen) return null;

  const workModels = ['All', 'On-site', 'Hybrid', 'Remote'];
  
  const experienceLevels = [
    'All',
    'Internship',
    'Entry level',
    'Associate',
    'Mid-Senior level',
    'Director',
    'Executive'
  ];

  const popularJobTitles = [
    'All',
    'Accountant',
    'Business Development Manager',
    'Content Writer',
    'Data Analyst',
    'Finance Manager',
    'Graphic Designer',
    'HR Specialist',
    'Human Resources Manager',
    'Software Engineer',
    'Port Logistics Specialist'
  ];

  const handleApply = () => {
    onApplyFilters(localFilters);
    onClose();
  };

  const handleReset = () => {
    const defaultFilters: FilterState = {
      location: '',
      minSalary: 10000,
      maxSalary: 100000,
      workModel: 'All',
      experienceLevel: 'All',
      jobTitle: 'All',
      category: 'All'
    };
    setLocalFilters(defaultFilters);
    onResetFilters();
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex justify-center bg-slate-950/60 backdrop-blur-sm ${
        isMobile ? 'items-end p-0' : 'items-center p-4'
      }`}
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: isMobile ? 1 : 0.96, y: 24 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: isMobile ? 1 : 0.96, y: 24 }}
        onClick={(e) => e.stopPropagation()}
        className={`w-full bg-[var(--color-paper-2)] text-[var(--color-ink)] shadow-2xl overflow-hidden border border-[var(--color-rule)] flex flex-col max-h-[90dvh] ${
          isMobile
            ? 'rounded-t-3xl rounded-b-none'
            : 'max-w-lg rounded-2xl'
        }`}
      >
        {isMobile && (
          <div className="pt-2.5 pb-1 flex justify-center shrink-0">
            <div className="w-10 h-1.5 rounded-full bg-[var(--color-rule)]" aria-hidden="true" />
          </div>
        )}

        {/* Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-3.5 border-b border-[var(--color-rule)] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#EBF3FF] dark:bg-[#0068FF]/20 text-[#0055D4] dark:text-[#93C5FD] flex items-center justify-center">
              <SlidersHorizontal className="w-4 h-4" />
            </div>
            <h3 className="text-base font-bold text-[var(--color-ink)]">Filter Jobs</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close filters"
            className="min-w-[44px] min-h-[44px] rounded-xl bg-[var(--color-paper)] hover:bg-[var(--color-paper-3)] border border-[var(--color-rule)] flex items-center justify-center text-[var(--color-muted)] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          {/* Location (20 Roxas Barangays Dropdown) */}
          <div className="space-y-2">
            <label htmlFor="job-filter-barangay" className="text-xs font-bold text-[var(--color-muted)] tracking-wide uppercase">
              Roxas Barangay
            </label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-[var(--color-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                id="job-filter-barangay"
                value={localFilters.location}
                onChange={(e) => setLocalFilters({ ...localFilters, location: e.target.value })}
                className="w-full min-h-[44px] pl-10 pr-4 rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] text-base sm:text-sm font-medium text-[var(--color-ink)] focus:ring-2 focus:ring-[#0B5FFF] focus:outline-none"
              >
                <option value="">All 20 Roxas Barangays</option>
                {ROXAS_BARANGAYS.map((brgy) => (
                  <option key={brgy} value={brgy}>
                    {brgy}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Salary Slider */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700 tracking-wide uppercase">
                Salary Range
              </label>
              <span className="text-xs font-black text-blue-600">
                ₱{localFilters.minSalary.toLocaleString()} - ₱{localFilters.maxSalary.toLocaleString()} / mo
              </span>
            </div>
            <div className="space-y-2">
              <input
                type="range"
                min="10000"
                max="120000"
                step="5000"
                value={localFilters.maxSalary}
                onChange={(e) => setLocalFilters({ ...localFilters, maxSalary: Number(e.target.value) })}
                className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
              />
              <div className="flex justify-between text-[10px] text-slate-400 font-bold">
                <span>₱10k</span>
                <span>₱40k</span>
                <span>₱80k</span>
                <span>₱120k+</span>
              </div>
            </div>
          </div>

          {/* Working Model */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-700 tracking-wide uppercase">
              Working Model
            </label>
            <div className="grid grid-cols-4 gap-2">
              {workModels.map((model) => {
                const isSelected = localFilters.workModel.toLowerCase() === model.toLowerCase();
                return (
                  <button
                    key={model}
                    onClick={() => setLocalFilters({ ...localFilters, workModel: model })}
                    className={`py-2 px-3 rounded-2xl text-xs font-bold border transition-all ${
                      isSelected
                        ? 'bg-blue-600 border-blue-600 text-white shadow-xs'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {model}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Level of Experience */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-700 tracking-wide uppercase">
              Level of Experience
            </label>
            <div className="flex flex-wrap gap-2">
              {experienceLevels.map((lvl) => {
                const isSelected = localFilters.experienceLevel.toLowerCase() === lvl.toLowerCase();
                return (
                  <button
                    key={lvl}
                    onClick={() => setLocalFilters({ ...localFilters, experienceLevel: lvl })}
                    className={`py-2 px-3.5 rounded-2xl text-xs font-semibold border transition-all ${
                      isSelected
                        ? 'bg-blue-600 border-blue-600 text-white shadow-xs'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {lvl}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Job Title */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-700 tracking-wide uppercase">
              Job Title
            </label>
            <div className="flex flex-wrap gap-2">
              {popularJobTitles.map((title) => {
                const isSelected = localFilters.jobTitle.toLowerCase() === title.toLowerCase();
                return (
                  <button
                    key={title}
                    onClick={() => setLocalFilters({ ...localFilters, jobTitle: title })}
                    className={`py-2 px-3 rounded-2xl text-xs font-semibold border transition-all ${
                      isSelected
                        ? 'bg-blue-600 border-blue-600 text-white shadow-xs'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {title}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Sticky Footer Actions */}
        <div className="flex items-center gap-3 p-4 px-5 sm:px-6 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] border-t border-[var(--color-rule)] bg-[var(--color-paper)] shrink-0">
          <button
            type="button"
            onClick={handleReset}
            className="flex-1 min-h-[44px] py-2.5 px-4 rounded-xl border border-[var(--color-rule)] hover:bg-[var(--color-paper-3)] text-[var(--color-ink)] text-xs font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[var(--color-muted)]" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            onClick={handleApply}
            className="flex-1 min-h-[44px] py-2.5 px-4 rounded-xl bg-[#0B5FFF] hover:bg-[#1D4ED8] text-[#FFFFFF] text-xs font-bold shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>Apply Filters</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
};
