import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Search } from 'lucide-react';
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
  placeholder = 'Search your college, e.g. Srusti, KIIT, Ravenshaw',
  inputClassName,
}: CollegePickerProps) {
  const listId = useId();
  const hintId = `${id}-hint`;
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [options, setOptions] = useState<CollegeOption[]>(ODISHA_COLLEGES);
  const [wantFullList, setWantFullList] = useState(false);

  useEffect(() => {
    if (!wantFullList) return;
    let alive = true;
    void loadAllColleges().then((all) => {
      if (alive) setOptions(all);
    });
    return () => {
      alive = false;
    };
  }, [wantFullList]);

  const results = useMemo(() => searchColleges(value, 40, options), [value, options]);
  const exactMatch = results.some((option) => option.value.trim().toLowerCase() === value.trim().toLowerCase());
  const showList = open && (results.length > 0 || value.trim().length > 0) && !exactMatch;

  function choose(option: CollegeOption) {
    onChange(option.value.slice(0, maxLength));
    setOpen(false);
    setActive(-1);
    if (option.needsBranch) {
      requestAnimationFrame(() => {
        const input = inputRef.current;
        if (input) input.setSelectionRange(input.value.length, input.value.length);
      });
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(i + 1, results.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((i) => Math.max(i - 1, -1));
    } else if (event.key === 'Enter' && showList && active >= 0 && results[active]) {
      event.preventDefault();
      choose(results[active]);
    } else if (event.key === 'Escape' && open) {
      event.preventDefault();
      setOpen(false);
      setActive(-1);
    }
  }

  const describedBy = [hintId, invalid && errorId ? errorId : ''].filter(Boolean).join(' ');

  return (
    <div className="relative">
      <div className="relative">
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={showList}
          aria-controls={listId}
          aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
          aria-required="true"
          aria-invalid={Boolean(invalid)}
          aria-describedby={describedBy}
          value={value}
          maxLength={maxLength}
          placeholder={placeholder}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => {
            setOpen(true);
            setWantFullList(true);
          }}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
          className={`${inputClassName} pr-9`}
        />
        <Search className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />

        {showList && (
          <ul
            id={listId}
            role="listbox"
            aria-label="Matching colleges"
            data-lenis-prevent
            className="absolute z-30 mt-1 max-h-60 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
          >
            {results.map((option, index) => (
              <li
                key={`${option.name}-${option.city}-${option.category}`}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === active}
                className={`cursor-pointer px-3 py-2 text-xs ${
                  index === active ? 'bg-slate-100 text-slate-900' : 'text-slate-700 hover:bg-slate-50'
                }`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  choose(option);
                }}
                onMouseEnter={() => setActive(index)}
              >
                <div className="font-medium text-slate-900">{option.name}</div>
                <div className="text-[11px] text-slate-500">
                  {[option.needsBranch ? 'Add your branch / city after picking' : option.city, option.category]
                    .filter(Boolean)
                    .join(' · ')}
                </div>
              </li>
            ))}
            {value.trim().length > 0 && (
              <li
                role="option"
                aria-selected={false}
                className="cursor-pointer border-t border-slate-100 px-3 py-2 text-xs text-slate-600 hover:bg-slate-50"
                onMouseDown={(e) => {
                  e.preventDefault();
                  setOpen(false);
                }}
              >
                {results.length === 0 ? 'No match found. ' : 'Not in the list? '}
                Keep <strong>“{value.trim()}”</strong> as typed
              </li>
            )}
          </ul>
        )}
      </div>
      <p id={hintId} className="mt-1 text-[11px] text-slate-500">
        Search by name, short form or city. Not listed? Type the full name.
      </p>
    </div>
  );
}
