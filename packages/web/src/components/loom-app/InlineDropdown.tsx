import { ChevronDown } from "lucide-react";
import React from "react";
import { Button } from "@/components/ui/button";

interface DropdownOption<T> {
  value: T;
  label: string;
  disabled?: boolean;
}

interface InlineDropdownProps<T> {
  value: T;
  onChange: (value: T) => void;
  options: DropdownOption<T>[];
  maxHeight?: string;
}

export function InlineDropdown<T>({
  value,
  onChange,
  options,
  maxHeight = "100px",
}: InlineDropdownProps<T>) {
  const [isOpen, setIsOpen] = React.useState(false);
  const dropdownRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  const selectedOption = options.find((opt) => opt.value === value);

  return (
    <div className="relative" ref={dropdownRef}>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setIsOpen(!isOpen)}
        className="h-8 gap-1 bg-muted px-3 pr-2 font-normal"
      >
        {selectedOption?.label ?? String(value)}
        <ChevronDown
          className={`h-4 w-4 text-muted-foreground transition-transform ${isOpen ? "rotate-180" : ""}`}
        />
      </Button>

      {isOpen && (
        <div
          className="absolute right-0 top-full mt-1 py-1 rounded-md border border-border bg-card shadow-lg z-50 min-w-[120px] overflow-y-auto"
          style={{ maxHeight }}
        >
          {options.map((option) => {
            const isSelected = option.value === value;
            return (
              <Button
                key={String(option.value)}
                type="button"
                variant="ghost"
                onClick={() => {
                  if (!option.disabled) {
                    onChange(option.value);
                    setIsOpen(false);
                  }
                }}
                disabled={option.disabled}
                className={`h-auto w-full justify-start rounded-none px-3 py-2 text-sm font-normal ${
                  isSelected
                    ? "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground"
                    : "text-foreground"
                } ${option.disabled ? "cursor-not-allowed opacity-40" : ""}`}
              >
                {option.label}
              </Button>
            );
          })}
        </div>
      )}
    </div>
  );
}
