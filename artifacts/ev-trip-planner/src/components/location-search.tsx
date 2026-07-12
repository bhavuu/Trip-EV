import { useState, useRef, useEffect } from 'react';
import { useSearchGeocode } from '@workspace/api-client-react';
import { getSearchGeocodeQueryKey } from '@workspace/api-client-react';
import { useDebounce } from '@/hooks/use-debounce';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Command, CommandEmpty, CommandGroup, CommandItem, CommandList } from '@/components/ui/command';
import { MapPin, Navigation, Search, Loader2 } from 'lucide-react';
import { GeocodeResult } from '@workspace/api-client-react';

interface LocationSearchProps {
  value?: GeocodeResult | null;
  onChange: (value: GeocodeResult | null) => void;
  placeholder?: string;
  allowGeolocation?: boolean;
  onGeolocate?: () => void;
  isGeolocating?: boolean;
  startLabel?: string;
}

export function LocationSearch({
  value,
  onChange,
  placeholder = 'Search location...',
  allowGeolocation = false,
  onGeolocate,
  isGeolocating = false,
  startLabel,
}: LocationSearchProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query, 500);

  const { data: suggestions, isLoading } = useSearchGeocode(
    { q: debouncedQuery },
    {
      query: {
        enabled: debouncedQuery.length > 2,
        queryKey: getSearchGeocodeQueryKey({ q: debouncedQuery }),
      },
    }
  );

  const displayValue = value ? value.label : startLabel || query;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-start font-normal text-left truncate relative pr-10"
        >
          {isGeolocating ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-muted-foreground" />
          ) : allowGeolocation ? (
            <Navigation className="mr-2 h-4 w-4 text-muted-foreground" />
          ) : (
            <Search className="mr-2 h-4 w-4 text-muted-foreground" />
          )}
          <span className="truncate">{displayValue || placeholder}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
        <Command shouldFilter={false}>
          <div className="flex items-center border-b px-3">
            <Search className="mr-2 h-4 w-4 shrink-0 opacity-50" />
            <input
              className="flex h-11 w-full rounded-md bg-transparent py-3 text-sm outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50"
              placeholder={placeholder}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <CommandList>
            <CommandEmpty>
              {isLoading ? (
                <div className="flex items-center justify-center py-6 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  Searching...
                </div>
              ) : debouncedQuery.length <= 2 ? (
                <div className="py-6 text-center text-sm text-muted-foreground">
                  Type at least 3 characters to search
                </div>
              ) : (
                'No locations found.'
              )}
            </CommandEmpty>
            <CommandGroup>
              {allowGeolocation && onGeolocate && !query && (
                <CommandItem
                  onSelect={() => {
                    onGeolocate();
                    setOpen(false);
                  }}
                  className="text-primary font-medium cursor-pointer"
                >
                  <Navigation className="mr-2 h-4 w-4" />
                  Use current location
                </CommandItem>
              )}
              {suggestions?.map((suggestion, index) => (
                <CommandItem
                  key={`${suggestion.lat}-${suggestion.lng}-${index}`}
                  value={suggestion.label}
                  onSelect={() => {
                    onChange(suggestion);
                    setQuery('');
                    setOpen(false);
                  }}
                  className="cursor-pointer"
                >
                  <MapPin className="mr-2 h-4 w-4 text-muted-foreground" />
                  <span className="truncate">{suggestion.label}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
