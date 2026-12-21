import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { loadAllColleges, ODISHA_COLLEGES, searchColleges, type CollegeOption } from '../lib/odishaColleges';

interface CollegePickerProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  maxLength: number;
  invalid?: boolean;
  errorId?: string;
  placeholder?: string;
  inputClassName: string;
}

export function CollegePicker({
  id,
  value,
  onChange,
  maxLength,
  invalid,
  errorId,
  placeholder = 'Search and select your college',
  inputClassName,
}: CollegePickerProps) {
  const listId = useId();
  const [options, setOptions] = useState<CollegeOption[]>(ODISHA_COLLEGES);
  const [loaded, setLoaded] = useState(false);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [other, setOther] = useState(false);
  const customInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let alive = true;
    void loadAllColleges().then((all) => {
      if (alive) {
        setOptions(all);
        setLoaded(true);
      }
    });
    return () => {
      alive = false;
    };
  }, []);

  const matchesKnownOption = Boolean(value && options.some((option) => option.value === value));

  useEffect(() => {
    if (matchesKnownOption) setOther(false);
  }, [matchesKnownOption]);

  const isOther = other || Boolean(loaded && value && !matchesKnownOption);
  const results = useMemo(() => searchColleges(query, 40, options), [query, options]);

  function activateOther(initialName = '') {
    setOther(true);
    setOpen(false);
    setQuery('');
    setActive(-1);
    onChange(initialName);
    setTimeout(() => customInput.current?.focus(), 0);
  }

  function choose(index: number) {
    if (index === results.length) {
      activateOther(query.trim());
    } else {
      setOther(false);
      onChange(results[index].value.slice(0, maxLength));
      setQuery('');
      setOpen(false);
      setActive(-1);
    }
  }

  return (
    <div className="relative">
      {!isOther ? (
        <>
          <input
            id={id}
            role="combobox"
            type="text"
            autoComplete="off"
            aria-autocomplete="list"
            aria-expanded={open}
            aria-controls={listId}
            aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
            aria-invalid={Boolean(invalid)}
            aria-describedby={invalid ? errorId : undefined}
            value={open ? query : value}
            placeholder={placeholder}
            className={inputClassName}
            onFocus={() => {
              setOpen(true);
              setQuery('');
            }}
            onBlur={() => setOpen(false)}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
              setActive(-1);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setOpen(true);
                setActive((i) => Math.min(i + 1, results.length));
              }
              if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActive((i) => Math.max(i - 1, 0));
              }
              if (e.key === 'Enter' && open && active >= 0) {
                e.preventDefault();
                choose(active);
              }
              if (e.key === 'Escape') {
                setOpen(false);
                setActive(-1);
              }
            }}
          />
          {open && (
            <ul
              id={listId}
              role="listbox"
              aria-label="Matching colleges"
              data-lenis-prevent
              className="absolute z-30 mt-1 max-h-60 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
            >
              {results.map((option, index) => (
                <li
                  key={option.value}
                  id={`${listId}-${index}`}
                  role="option"
                  aria-selected={active === index}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    choose(index);
                  }}
                  onMouseEnter={() => setActive(index)}
                  className={`cursor-pointer px-3 py-2 text-xs ${active === index ? 'bg-slate-100' : ''}`}
                >
                  <strong>{option.name}</strong>
                  <div>{option.city}</div>
                </li>
              ))}
              <li
                id={`${listId}-${results.length}`}
                role="option"
                aria-selected={active === results.length}
                onMouseDown={(e) => {
                  e.preventDefault();
                  choose(results.length);
                }}
                onMouseEnter={() => setActive(results.length)}
                className="sticky bottom-0 cursor-pointer border-t border-slate-200 bg-slate-50 px-3 py-3 text-xs font-semibold text-slate-900"
              >
                Other (enter college name)
              </li>
            </ul>
          )}
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-slate-500">Select your college, or tap Other if not listed.</span>
            <button
              type="button"
              onClick={() => activateOther('')}
              className="rounded border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-100"
            >
              Other
            </button>
          </div>
        </>
      ) : (
        <div className="mt-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor={`${id}-other`} className="block text-xs font-medium text-slate-700">
              Write your college / institution name *
            </label>
            <button
              type="button"
              onClick={() => {
                setOther(false);
                if (!matchesKnownOption) onChange('');
              }}
              className="text-xs font-medium text-slate-700 underline hover:text-slate-900"
            >
              Choose from college list
            </button>
          </div>
          <input
            ref={customInput}
            id={`${id}-other`}
            type="text"
            value={value}
            maxLength={maxLength}
            placeholder="Write your full college / institution name"
            onChange={(e) => onChange(e.target.value)}
            aria-required="true"
            aria-invalid={Boolean(invalid)}
            aria-describedby={invalid ? errorId : undefined}
            className={inputClassName}
          />
        </div>
      )}
    </div>
  );
}
