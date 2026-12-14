// Made-up sample data for the embedded app, in the app's own storage shape (src/storage.ts, dev branch).
const products = [
  { name: 'Sticker', price: 10000, cost: 3000, color: '#f76495', payments: ['Cash', 'QRIS'] },
  { name: 'Keychain', price: 25000, cost: 10000, color: '#4f6eff', payments: ['Cash', 'QRIS'] },
  { name: 'A5', price: 15000, cost: 4000, color: '#199e70', payments: ['Cash', 'QRIS'], group: 'Print' },
  { name: 'Pin', price: 8000, cost: 2000, color: '#c08024', payments: ['Cash', 'QRIS'] },
  { name: 'Tote bag', price: 60000, cost: 28000, color: '#7c5cd6', payments: ['Cash', 'QRIS'], type: 'Merch', stock: 10 },
  { name: 'A3', price: 35000, cost: 12000, color: '#199e70', payments: ['Cash', 'QRIS'], group: 'Print' },
];
const SOLD = [['Sticker', 'Cash', 14], ['Sticker', 'QRIS', 11], ['Keychain', 'Cash', 6], ['Keychain', 'QRIS', 8], ['A5', 'QRIS', 7], ['A3', 'Cash', 3], ['Pin', 'Cash', 9], ['Tote bag', 'QRIS', 2]];

function sales(start) {
  return SOLD.flatMap(([name, payment, count]) => {
    const { price, cost } = products.find((p) => p.name === name);
    const stock = products.find((p) => p.name === name).stock !== undefined; // a Stock category's sale took 1 from stock
    return Array.from({ length: count }, () => ({ product: name, price, cost, payment, ...(stock && { stockTaken: true }) }));
  }).map((sale, i) => ({ ...sale, timestamp: new Date(start + i * 1000).toISOString() }));
}

// The app offers to end an event whose last sale is over 3 days old. A returning visitor's sample event moves up to now instead.
function keepCurrent(storage, now) {
  const read = (key) => JSON.parse(storage.getItem(key));
  const live = read('cntrLiveEvent'), list = read('cntrSales');
  if (live?.id !== 'sample-live' || !list?.length) return;
  const shift = now.getTime() - 60_000 - Math.max(...list.map((sale) => Date.parse(sale.timestamp)));
  if (shift < 86_400_000) return; // still the same day or so
  const move = (time) => new Date(Date.parse(time) + shift).toISOString();
  storage.setItem('cntrSales', JSON.stringify(list.map((sale) => ({ ...sale, timestamp: move(sale.timestamp) }))));
  storage.setItem('cntrLiveEvent', JSON.stringify({ ...live, startedAt: move(live.startedAt), dayBreaks: live.dayBreaks.map(move) }));
}

// Raised when the sample changes: an older sample is replaced, a visitor's own event never
const VERSION = '2';

export function seed(storage, now) {
  const sample = JSON.parse(storage.getItem('cntrLiveEvent'))?.id === 'sample-live';
  if (storage.getItem('cntrProducts') !== null && (!sample || storage.getItem('cntrPage.seed') === VERSION)) return keepCurrent(storage, now);
  storage.setItem('cntrPage.seed', VERSION);
  storage.setItem('cntrPage.sold', '0');
  const today = now.getTime() - 60_000; // just before now, so they count as today's sales
  const past = now.getTime() - 14 * 86_400_000;
  const put = (key, value) => storage.setItem(key, JSON.stringify(value));
  put('cntrCategories', [{ name: 'General', counting: 'simple', pricing: 'product', default: true }, { name: 'Merch', counting: 'stock', pricing: 'product', color: '#7c5cd6' }]);
  put('cntrProducts', products);
  put('cntrProductHistory', products);
  put('cntrSales', sales(today));
  put('cntrEventCosts', [{ id: 'sample-rent', name: 'Booth fee', amount: 250000 }]);
  put('cntrLiveEvent', { id: 'sample-live', name: 'Sample Con', startedAt: new Date(today).toISOString(), dayBreaks: [] });
  put('cntrEvents', [{ id: 'sample-past', name: 'Sample Pop-up', startedAt: new Date(past).toISOString(), endedAt: new Date(past + 8 * 3_600_000).toISOString(), dayBreaks: [], products, sales: sales(past), expenses: [{ id: 'sample-past-rent', name: 'Booth fee', amount: 200000 }] }]);
  put('cntrSettings', { currency: 'IDR', theme: 'dark', language: 'en' });
  storage.setItem('cntrMeta.tutorialOffered', now.toISOString()); // no first-launch prompt inside the page
}
