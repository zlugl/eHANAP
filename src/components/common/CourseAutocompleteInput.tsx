import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { CourseEntry, searchCourses } from '../../data/phCourses';

export interface CourseAutocompleteInputProps {
  value: string;
  onChange: (value: string) => void;
  id?: string;
  name?: string;
  label?: string;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  educationLevel?: string;
  showHelperCaption?: boolean;
}

const CATEGORY_BADGE_STYLES: Record<CourseEntry['category'], string> = {
  College: 'bg-blue-50 text-[#1D4ED8] dark:bg-blue-500/15 dark:text-blue-300',
  SHS: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  TESDA: 'bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-300',
  Diploma: 'bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-300',
};

function renderHighlightedLabel(label: string, query: string): React.ReactNode {
  const q = query.trim().toUpperCase();
  if (!q) return label;
  const idx = label.toUpperCase().indexOf(q);
  if (idx === -1) return label;
  return (
    <>
      {label.slice(0, idx)}
      <span className="font-bold text-[#0B5FFF] dark:text-blue-400">
        {label.slice(idx, idx + q.length)}
      </span>
      {label.slice(idx + q.length)}
    </>
  );
}

export const CourseAutocompleteInput: React.FC<CourseAutocompleteInputProps> = ({
  value,
  onChange,
  id,
  name,
  label,
  placeholder = 'E.G. BS COMPUTER SCIENCE / STEM / COOKERY NC II',
  required = false,
  disabled = false,
  className = '',
  educationLevel,
  showHelperCaption = true,
}) => {
  const autoId = useId();
  const inputId = id || `course-input-${autoId}`;
  const listboxId = `course-listbox-${autoId}`;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const trimmed = value.trim().toUpperCase();
  const suggestions = useMemo(
    () => searchCourses(trimmed, 7, educationLevel),
    [trimmed, educationLevel]
  );

  const hasExactMatch = useMemo(
    () => suggestions.some((s) => s.label.toUpperCase() === trimmed),
    [suggestions, trimmed]
  );

  const showCustomFallback = trimmed.length >= 2 && !hasExactMatch;
  const totalOptions = suggestions.length + (showCustomFallback ? 1 : 0);
  const shouldShowDropdown = isOpen && !disabled && trimmed.length >= 2 && totalOptions > 0;

  useEffect(() => {
    setActiveIndex(-1);
  }, [trimmed]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (activeIndex < 0 || !listRef.current) return;
    const activeEl = listRef.current.children[activeIndex] as HTMLElement | undefined;
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  const selectValue = (selected: string) => {
    onChange(selected.toUpperCase());
    setIsOpen(false);
    setActiveIndex(-1);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!shouldShowDropdown) {
      if (e.key === 'ArrowDown' && trimmed.length >= 2 && totalOptions > 0) {
        setIsOpen(true);
        setActiveIndex(0);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % totalOptions);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? totalOptions - 1 : prev - 1));
    } else if (e.key === 'Enter') {
      if (activeIndex >= 0 && activeIndex < totalOptions) {
        e.preventDefault();
        if (activeIndex < suggestions.length) {
          selectValue(suggestions[activeIndex].label);
        } else {
          selectValue(trimmed);
        }
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
      setActiveIndex(-1);
    }
  };

  return (
    <div ref={containerRef} className="relative w-full">
      {label && (
        <label
          htmlFor={inputId}
          className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
        >
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
      )}

      <div className="relative">
        <input
          id={inputId}
          name={name}
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={shouldShowDropdown}
          aria-controls={listboxId}
          aria-activedescendant={
            shouldShowDropdown && activeIndex >= 0
              ? `${listboxId}-opt-${activeIndex}`
              : undefined
          }
          autoComplete="off"
          required={required}
          disabled={disabled}
          value={value}
          onFocus={() => {
            if (trimmed.length >= 2) setIsOpen(true);
          }}
          onChange={(e) => {
            const upper = e.target.value.toUpperCase();
            onChange(upper);
            setIsOpen(upper.trim().length >= 2);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className={`w-full min-h-[48px] pl-4 pr-10 rounded-xl bg-slate-100/80 dark:bg-slate-800/80 border border-slate-200/80 dark:border-white/15 text-base text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-[#0B5FFF] focus:ring-2 focus:ring-[#0B5FFF]/20 dark:focus:border-[#2563EB] dark:focus:ring-blue-500/25 transition-colors ${className}`}
        />

        {value && !disabled && (
          <button
            type="button"
            onClick={() => {
              onChange('');
              setIsOpen(false);
              setActiveIndex(-1);
            }}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
            aria-label="Clear course input"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {showHelperCaption && (
        <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
          Start typing to select a standard course, strand, or TESDA qualification.
        </p>
      )}

      {shouldShowDropdown && (
        <ul
          ref={listRef}
          id={listboxId}
          role="listbox"
          className="absolute left-0 right-0 top-full mt-1.5 z-50 rounded-xl border border-slate-200 bg-white shadow-lg dark:border-white/15 dark:bg-slate-900 max-h-64 overflow-y-auto py-1"
        >
          {suggestions.map((item, idx) => {
            const isHighlighted = idx === activeIndex;
            return (
              <li
                key={item.label}
                id={`${listboxId}-opt-${idx}`}
                role="option"
                aria-selected={isHighlighted}
              >
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    selectValue(item.label);
                  }}
                  onMouseEnter={() => setActiveIndex(idx)}
                  className={`min-h-[48px] w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left text-sm transition-colors ${
                    isHighlighted
                      ? 'bg-blue-50 dark:bg-blue-500/15 text-slate-900 dark:text-white'
                      : 'text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/5'
                  }`}
                >
                  <span className="leading-snug break-words min-w-0">
                    {renderHighlightedLabel(item.label, trimmed)}
                  </span>
                  <span className="shrink-0 flex items-center gap-1.5">
                    {item.shortCode && (
                      <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        {item.shortCode}
                      </span>
                    )}
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${CATEGORY_BADGE_STYLES[item.category]}`}
                    >
                      {item.category}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}

          {showCustomFallback && (
            <li
              id={`${listboxId}-opt-${suggestions.length}`}
              role="option"
              aria-selected={activeIndex === suggestions.length}
              className="border-t border-slate-100 dark:border-white/10 mt-1 pt-1"
            >
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  selectValue(trimmed);
                }}
                onMouseEnter={() => setActiveIndex(suggestions.length)}
                className={`min-h-[44px] w-full px-3.5 py-2 text-left text-xs font-medium transition-colors ${
                  activeIndex === suggestions.length
                    ? 'bg-blue-50 dark:bg-blue-500/15 text-[#1D4ED8] dark:text-blue-300'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-white/5'
                }`}
              >
                Use &ldquo;<span className="font-semibold text-slate-900 dark:text-white">{trimmed}</span>&rdquo; as entered
              </button>
            </li>
          )}
        </ul>
      )}
    </div>
  );
};
