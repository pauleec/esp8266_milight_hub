import * as React from "react";
import {
  ChevronsUpDown as CaretSortIcon,
  Check as CheckIcon,
  X as CloseIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

export type OptionType = { label: string; value: string | number };

type SimpleSelectProps<IsMulti extends boolean = false> = {
  options?: OptionType[];
  value?: IsMulti extends true ? OptionType[] | null : OptionType | null;
  onChange?: (val: any) => void;
  isMulti?: IsMulti;
  isDisabled?: boolean;
  isClearable?: boolean;
  isSearchable?: boolean;
  placeholder?: string;
  className?: string;
  name?: string;
  onBlur?: () => void;
  styles?: any;
  classNames?: any;
  components?: any;
};

const BaseSelect = <IsMulti extends boolean = false>(
  props: SimpleSelectProps<IsMulti>,
  _ref: React.Ref<HTMLDivElement>
) => {
  const {
    options = [],
    value,
    onChange,
    isMulti = false as IsMulti,
    isDisabled = false,
    isClearable = false,
    placeholder = "Select...",
    className,
  } = props;

  const [open, setOpen] = React.useState(false);
  const rootRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    if (!open) return;
    const onDoc = (ev: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(ev.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  if (!isMulti) {
    const sel = (value as OptionType | null) || null;
    return (
      <div ref={rootRef} className={cn("relative w-full", className)}>
        <select
          disabled={isDisabled}
          value={sel ? String(sel.value) : ""}
          onChange={(e) => {
            const match = options.find((o) => String(o.value) === e.target.value) || null;
            onChange?.(match);
          }}
          className="flex min-h-9 w-full appearance-none rounded-md border border-input bg-transparent pl-3 pr-8 py-1 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring disabled:opacity-50"
        >
          {!sel && <option value="">{placeholder}</option>}
          {options.map((o) => (
            <option key={String(o.value)} value={String(o.value)} className="bg-background text-foreground">
              {o.label}
            </option>
          ))}
        </select>
        <CaretSortIcon className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 opacity-50" />
      </div>
    );
  }

  const selectedList = Array.isArray(value) ? (value as OptionType[]) : [];
  const selectedSet = new Set(selectedList.map((o) => String(o.value)));

  const toggleOpt = (opt: OptionType) => {
    const key = String(opt.value);
    const next = selectedSet.has(key)
      ? selectedList.filter((o) => String(o.value) !== key)
      : [...selectedList, opt];
    onChange?.(next);
  };

  return (
    <div ref={rootRef} className={cn("relative w-full", className)}>
      <div
        role="button"
        tabIndex={isDisabled ? -1 : 0}
        onClick={() => !isDisabled && setOpen((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            if (!isDisabled) setOpen((v) => !v);
          }
        }}
        className={cn(
          "flex min-h-9 w-full flex-wrap items-center justify-between gap-1 rounded-md border border-input bg-transparent px-2.5 py-1 text-sm shadow-sm cursor-pointer",
          isDisabled && "opacity-50 cursor-not-allowed"
        )}
      >
        <div className="flex flex-wrap gap-1 flex-1 min-w-0">
          {selectedList.length === 0 ? (
            <span className="text-muted-foreground">{placeholder}</span>
          ) : (
            selectedList.map((opt) => (
              <span
                key={String(opt.value)}
                className="inline-flex items-center gap-1 rounded-md bg-secondary px-1.5 py-0.5 text-xs font-semibold text-secondary-foreground"
              >
                {opt.label}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleOpt(opt);
                  }}
                  className="hover:text-destructive"
                  aria-label={`Remove ${opt.label}`}
                >
                  <CloseIcon className="h-3 w-3" />
                </button>
              </span>
            ))
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {isClearable && selectedList.length > 0 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChange?.([]);
              }}
              className="p-0.5 rounded hover:bg-accent"
              aria-label="Clear"
            >
              <CloseIcon className="h-3.5 w-3.5 opacity-60" />
            </button>
          )}
          <CaretSortIcon className="h-4 w-4 opacity-50" />
        </div>
      </div>
      {open && (
        <div className="absolute z-50 mt-1 max-h-60 w-full overflow-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md">
          {options.map((opt) => {
            const active = selectedSet.has(String(opt.value));
            return (
              <button
                key={String(opt.value)}
                type="button"
                onClick={() => toggleOpt(opt)}
                className={cn(
                  "flex w-full items-center justify-between rounded-sm px-2 py-1.5 text-left text-sm hover:bg-accent hover:text-accent-foreground",
                  active && "font-semibold"
                )}
              >
                <span>{opt.label}</span>
                {active && <CheckIcon className="h-3.5 w-3.5 text-cyan-500" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default React.forwardRef(BaseSelect) as <IsMulti extends boolean = false>(
  p: SimpleSelectProps<IsMulti> & { ref?: React.Ref<HTMLDivElement> }
) => React.ReactElement;

export const createClassNames = (classNames: any) => classNames || {};
export const defaultClassNames = {};
export const defaultStyles = {};
