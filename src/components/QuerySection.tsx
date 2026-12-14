import type { Currency, CurrencyData, CurrencyWithValue } from '@/types/types'
import { useMemo, useState } from 'react'
import { Check, Plus, Search } from 'lucide-react'
import { Input } from './ui/input'
import { cn } from '@/lib/utils'

type Props = {
   data: CurrencyData | undefined
   list: CurrencyWithValue[]
   onAdd: (currency: Currency) => void
   loading: boolean
}

const POPULAR = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'CNY']

const QuerySection = ({ data, list, onAdd, loading }: Props) => {
   const [query, setQuery] = useState('')
   const [activeIndex, setActiveIndex] = useState(0)
   const matches = useMemo(() => {
      const term = query.trim().toLowerCase()
      if (!term || !data) return []
      return Object.values(data.data)
         .filter((currency) =>
            currency.name.toLowerCase().includes(term) ||
            currency.code.toLowerCase().includes(term) ||
            currency.countries.some((country) => country.toLowerCase().includes(term))
         )
         .slice(0, 20)
   }, [data, query])
   const isAdded = (code: string) => list.some((item) => item.code === code)
   const popular = data
      ? POPULAR.flatMap((code) => data.data[code] && !isAdded(code) ? [data.data[code]] : [])
      : []
   const open = Boolean(query.trim() && data)

   const add = (currency: Currency) => {
      if (isAdded(currency.code)) return
      onAdd(currency)
      setQuery('')
      setActiveIndex(0)
   }

   const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
      if (event.key === 'Escape') {
         setQuery('')
      } else if (open && matches.length > 0 && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
         event.preventDefault()
         const step = event.key === 'ArrowDown' ? 1 : -1
         setActiveIndex((index) => (index + step + matches.length) % matches.length)
      } else if (event.key === 'Enter' && open && matches[activeIndex]) {
         event.preventDefault()
         add(matches[activeIndex])
      }
   }

   return (
      <section className='space-y-3'>
         <label htmlFor='currency-search' className='block text-sm font-medium'>
            Add a currency
         </label>
         <div className='relative'>
            <Search aria-hidden='true' className='text-muted-foreground pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2' />
            <Input
               id='currency-search'
               role='combobox'
               aria-expanded={open}
               aria-controls='currency-options'
               aria-autocomplete='list'
               aria-activedescendant={open && matches[activeIndex] ? `currency-option-${matches[activeIndex].code}` : undefined}
               className='bg-background h-12 rounded-xl pl-10 text-base md:text-base'
               value={query}
               onChange={(event) => {
                  setQuery(event.target.value)
                  setActiveIndex(0)
               }}
               onKeyDown={onKeyDown}
               placeholder='Search by name, code or country'
               autoComplete='off'
               disabled={!data}
               aria-describedby='search-hint'
            />
            {open && (
               <div
                  id='currency-options'
                  role='listbox'
                  aria-label='Matching currencies'
                  className='bg-popover text-popover-foreground animate-in fade-in-0 zoom-in-95 absolute z-10 mt-2 max-h-72 w-full origin-top overflow-y-auto rounded-xl border p-1 shadow-xl'
               >
                  {matches.length === 0 ? (
                     <p className='text-muted-foreground p-3 text-sm'>No currencies found.</p>
                  ) : matches.map((currency, index) => {
                     const selected = isAdded(currency.code)
                     return (
                        <div
                           key={currency.code}
                           id={`currency-option-${currency.code}`}
                           role='option'
                           aria-selected={index === activeIndex}
                           aria-disabled={selected}
                           // Keep focus in the input so typing and arrow keys keep working.
                           onMouseDown={(event) => event.preventDefault()}
                           onMouseEnter={() => setActiveIndex(index)}
                           onClick={() => add(currency)}
                           className={cn(
                              'flex cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-sm',
                              index === activeIndex && 'bg-accent text-accent-foreground',
                              selected && 'text-muted-foreground cursor-default'
                           )}
                        >
                           <span className='min-w-0 truncate'>
                              <span className='font-semibold'>{currency.code}</span>{' '}
                              <span className='text-muted-foreground'>{currency.name}</span>
                           </span>
                           {selected
                              ? <span className='flex shrink-0 items-center gap-1 text-xs'><Check aria-hidden='true' className='size-3.5' /> Added</span>
                              : <span className='text-muted-foreground shrink-0'>{currency.symbol_native}</span>}
                        </div>
                     )
                  })}
               </div>
            )}
         </div>
         <p id='search-hint' className='text-muted-foreground text-xs'>
            {loading && !data
               ? 'Loading currencies...'
               : !data
                  ? 'Currency search is unavailable.'
                  : 'Use the arrow keys and Enter to pick a result.'}
         </p>
         {popular.length > 0 && (
            <div className='flex flex-wrap items-center gap-2' aria-label='Popular currencies' role='group'>
               {popular.map((currency) => (
                  <button
                     key={currency.code}
                     type='button'
                     onClick={() => add(currency)}
                     aria-label={`Add ${currency.code}, ${currency.name}`}
                     className='bg-secondary text-secondary-foreground hover:bg-accent focus-visible:ring-ring/50 inline-flex h-8 items-center gap-1 rounded-full border px-3 text-xs font-semibold transition-colors outline-none focus-visible:ring-[3px]'
                  >
                     <Plus aria-hidden='true' className='size-3.5' />
                     {currency.code}
                  </button>
               ))}
            </div>
         )}
      </section>
   )
}

export default QuerySection
