import { Coins, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from './ui/button'
import { Input } from './ui/input'
import useLocalStorage from '@/hooks/LocalStorage'
import { convertAmount } from '@/lib/currency-cache'
import type { ConversionRatesDataMeta, CurrencyWithValue } from '@/types/types'

type Props = {
   data: ConversionRatesDataMeta | undefined
   list: CurrencyWithValue[]
   onRemove: (code: string) => void
}

const ConversionSection = ({ data, list, onRemove }: Props) => {
   const [reference, setReference] = useLocalStorage<{ code: string, amount: string } | null>(
      'speedledev_reference',
      null
   )
   const active = reference && list.some((currency) => currency.code === reference.code)
      ? reference
      : list.length ? { code: list[0].code, amount: String(list[0].value || 0) } : null

   return (
      <section aria-labelledby='selected-heading' className='space-y-3'>
         <div className='flex items-baseline justify-between gap-3'>
            <h2 id='selected-heading' className='text-base font-semibold whitespace-nowrap'>Your currencies</h2>
            {list.length > 1 && <p className='text-muted-foreground text-right text-xs'>Edit any amount to convert</p>}
         </div>
         {list.length === 0 ? (
            <div className='text-muted-foreground flex flex-col items-center gap-2 rounded-xl border border-dashed px-6 py-10 text-center text-sm'>
               <Coins aria-hidden='true' className='text-primary size-8' />
               <p className='text-foreground font-medium'>No currencies yet</p>
               <p>Search above or pick a popular currency to start converting.</p>
            </div>
         ) : (
            <ul className='space-y-2'>
               {list.map((currency) => {
                  const isReference = active?.code === currency.code
                  const sourceRate = active ? data?.data[active.code]?.value : undefined
                  const targetRate = data?.data[currency.code]?.value
                  const result = active && active.amount !== '' && sourceRate && targetRate
                     ? convertAmount(Number(active.amount), sourceRate, targetRate)
                     : null
                  const display = isReference ? active?.amount ?? '' : result === null ? '' : String(Number(result.toFixed(2)))
                  const unitRate = !isReference && active && sourceRate && targetRate
                     ? convertAmount(1, sourceRate, targetRate)
                     : null
                  return (
                     <li
                        key={currency.code}
                        className={cn(
                           'flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border p-3 transition-colors',
                           isReference ? 'border-primary bg-accent/60 dark:bg-accent/40' : 'bg-card'
                        )}
                     >
                        <div className='flex min-w-[10rem] flex-1 items-center gap-3'>
                           <span
                              aria-hidden='true'
                              className={cn(
                                 'flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full text-sm font-bold',
                                 isReference ? 'bg-primary text-primary-foreground' : 'bg-secondary text-secondary-foreground'
                              )}
                           >
                              {currency.symbol_native.length <= 3 ? currency.symbol_native : currency.code.slice(0, 2)}
                           </span>
                           <div className='min-w-0'>
                              <p className='flex items-center gap-2 font-semibold'>
                                 {currency.code}
                                 {isReference && list.length > 1 && (
                                    <span className='bg-primary text-primary-foreground rounded-full px-2 py-0.5 text-[0.6875rem] leading-none font-semibold'>Base</span>
                                 )}
                              </p>
                              <p className='text-muted-foreground truncate text-xs'>{currency.name}</p>
                              {unitRate !== null && (
                                 <p className='text-muted-foreground text-xs tabular-nums'>
                                    1 {active?.code} = {unitRate.toLocaleString(undefined, { maximumSignificantDigits: 6 })} {currency.code}
                                 </p>
                              )}
                           </div>
                        </div>
                        <div className='flex w-full items-center gap-1 sm:ml-auto sm:w-auto'>
                           <div className='min-w-0 flex-1 sm:w-48 sm:flex-none'>
                              <Input
                                 aria-label={`Amount in ${currency.code}`}
                                 type='number'
                                 inputMode='decimal'
                                 min='0'
                                 step='any'
                                 value={display}
                                 disabled={!data || !targetRate}
                                 className='bg-background h-12 rounded-lg text-right text-lg font-semibold tabular-nums md:text-lg'
                                 onChange={(event) => {
                                    const amount = event.target.value
                                    if (amount === '' || (Number.isFinite(Number(amount)) && Number(amount) >= 0)) {
                                       setReference({ code: currency.code, amount })
                                    }
                                 }}
                              />
                              {data && !targetRate && <span className='text-destructive text-xs'>Rate unavailable</span>}
                           </div>
                           <Button variant='ghost' size='icon' className='text-muted-foreground hover:text-destructive' onClick={() => {
                              if (isReference) {
                                 const next = list.find((item) => item.code !== currency.code)
                                 const nextRate = next && data?.data[next.code]?.value
                                 const nextAmount = active && active.amount !== '' && sourceRate && nextRate
                                    ? convertAmount(Number(active.amount), sourceRate, nextRate)
                                    : null
                                 setReference(next && nextAmount !== null
                                    ? { code: next.code, amount: String(Number(nextAmount.toFixed(2))) }
                                    : null)
                              }
                              onRemove(currency.code)
                           }} aria-label={`Remove ${currency.code}`}>
                              <Trash2 aria-hidden='true' />
                           </Button>
                        </div>
                     </li>
                  )
               })}
            </ul>
         )}
      </section>
   )
}

export default ConversionSection
