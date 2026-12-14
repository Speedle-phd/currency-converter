import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { RefreshCw } from 'lucide-react'
import ConversionSection from '@/components/ConversionSection'
import QuerySection from '@/components/QuerySection'
import { ModeToggle } from '@/components/ModeToggle'
import { Button } from '@/components/ui/button'
import useLocalStorage from '@/hooks/LocalStorage'
import { CACHE_DURATION, nextRefreshDelay } from '@/lib/currency-cache'
import {
   getAllConversionRates,
   getAllCurrencies,
   getCachedCurrencies,
   getCachedRates,
} from '@/queryFunctions/query'
import type { CurrencyWithValue } from '@/types/types'

const Converter = () => {
   const [cachedCurrencies] = useState(getCachedCurrencies)
   const [cachedRates] = useState(getCachedRates)
   const [online, setOnline] = useState(navigator.onLine)
   const [currencyList, setCurrencyList] = useLocalStorage<CurrencyWithValue[]>(
      'speedledev_currencyList',
      []
   )

   useEffect(() => {
      const update = () => setOnline(navigator.onLine)
      window.addEventListener('online', update)
      window.addEventListener('offline', update)
      return () => {
         window.removeEventListener('online', update)
         window.removeEventListener('offline', update)
      }
   }, [])

   const queryCurrencies = useQuery({
      queryKey: ['getAllCurrencies'],
      queryFn: getAllCurrencies,
      initialData: cachedCurrencies?.data,
      initialDataUpdatedAt: cachedCurrencies?.fetchedAt,
      staleTime: CACHE_DURATION,
      retry: false,
      refetchInterval: (query) => query.state.status === 'error'
         ? false
         : nextRefreshDelay(query.state.dataUpdatedAt),
      refetchIntervalInBackground: true,
   })
   const queryRates = useQuery({
      queryKey: ['getAllConversionRates'],
      queryFn: getAllConversionRates,
      initialData: cachedRates?.data,
      initialDataUpdatedAt: cachedRates?.fetchedAt,
      staleTime: CACHE_DURATION,
      retry: false,
      refetchInterval: (query) => query.state.status === 'error'
         ? false
         : nextRefreshDelay(query.state.dataUpdatedAt),
      refetchIntervalInBackground: true,
   })
   const list = Array.isArray(currencyList) ? currencyList : []
   const hasError = queryCurrencies.isError || queryRates.isError
   const isFetching = queryCurrencies.isFetching || queryRates.isFetching
   const staleRates = queryRates.data && Date.now() - queryRates.dataUpdatedAt >= CACHE_DURATION

   const status = hasError
      ? { label: 'Update failed', dot: 'bg-destructive' }
      : !online
         ? { label: 'Offline', dot: 'bg-amber-500' }
         : isFetching
            ? { label: 'Updating', dot: 'bg-primary animate-pulse' }
            : { label: 'Live rates', dot: 'bg-primary' }

   return (
      <main className='from-accent via-background to-background min-h-dvh bg-gradient-to-b px-4 py-6 sm:py-12'>
         <div className='mx-auto max-w-2xl space-y-6'>
            <header className='flex items-center justify-between gap-4'>
               <div className='flex items-center gap-3'>
                  <img src='/favicon.svg' alt='' className='size-10 shrink-0 rounded-xl shadow-sm sm:size-12' />
                  <div>
                     <h1 className='text-2xl font-bold tracking-tight sm:text-3xl'>Currency Converter</h1>
                     <p className='text-muted-foreground text-sm'>Convert between many currencies at once.</p>
                  </div>
               </div>
               <ModeToggle />
            </header>

            <div className='bg-card space-y-6 rounded-2xl border p-4 shadow-lg shadow-primary/5 sm:p-6'>
               <QuerySection
                  data={queryCurrencies.data}
                  loading={queryCurrencies.isPending}
                  list={list}
                  onAdd={(currency) => setCurrencyList([...list, { ...currency, value: 0 }])}
               />
               <ConversionSection
                  data={queryRates.data}
                  list={list}
                  onRemove={(code) => setCurrencyList(list.filter((currency) => currency.code !== code))}
               />
            </div>

            <footer className='text-muted-foreground flex flex-wrap items-start justify-between gap-3 text-sm' aria-live='polite'>
               <div className='min-w-0 flex-1 space-y-1'>
                  <p className='text-foreground flex items-center gap-2 font-medium'>
                     <span aria-hidden='true' className={`size-2 shrink-0 rounded-full ${status.dot}`} />
                     {status.label}
                  </p>
                  {!online && <p>{queryRates.data ? 'Showing cached rates.' : 'Connect to load exchange rates.'}</p>}
                  {queryRates.data && (
                     <p>
                        Rates updated {new Date(queryRates.data.meta.last_updated_at).toLocaleString()}.
                        {staleRates && ' Cached rates are older than 24 hours.'}
                     </p>
                  )}
                  {hasError && (
                     <p role='alert' className='text-destructive'>
                        {queryCurrencies.error?.message || queryRates.error?.message || 'Unable to update currency data.'}
                        {(queryCurrencies.data || queryRates.data) && ' Cached data remains available.'}
                     </p>
                  )}
               </div>
               {hasError && online && (
                  <Button variant='outline' size='sm' disabled={isFetching} onClick={() => {
                     if (queryCurrencies.isError) void queryCurrencies.refetch()
                     if (queryRates.isError) void queryRates.refetch()
                  }}>
                     <RefreshCw aria-hidden='true' /> Retry
                  </Button>
               )}
            </footer>
         </div>
      </main>
   )
}

export default Converter
