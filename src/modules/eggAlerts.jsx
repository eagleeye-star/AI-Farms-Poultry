import { fmtPieces } from '../eggStock';
import { num } from './storage';

/* Small warning strip shown on the poultry dashboard and in Egg Market:
   old eggs in store, overdue credit, delivered orders with no sale. */
export function EggAlerts({ aging, overdue, unsoldCount, crateSize = 30, onOpen }) {
  const items = [];
  if (aging && aging.oldPieces > 0) {
    items.push({
      key: 'old', tone: '#e0a23c',
      text: `${fmtPieces(aging.oldPieces, crateSize)} in store ${aging.oldPieces === 1 ? 'is' : 'are'} older than ${aging.maxAge} days (oldest: ${aging.oldestAge} days). Sell the oldest eggs first.`,
    });
  }
  if (overdue && overdue.count > 0) {
    items.push({
      key: 'credit', tone: '#e05c5c',
      text: `${overdue.buyerCount} customer${overdue.buyerCount === 1 ? '' : 's'} past the payment deadline, GH₵ ${num(overdue.amount, 2)} overdue.`,
    });
  }
  if (unsoldCount > 0) {
    items.push({
      key: 'unsold', tone: '#9b8ec4',
      text: `${unsoldCount} delivered order${unsoldCount === 1 ? '' : 's'} not logged as a sale, so stock has not gone down for ${unsoldCount === 1 ? 'it' : 'them'}.`,
    });
  }
  if (!items.length) return null;
  return (
    <div style={{ display: 'grid', gap: 6, margin: '10px 0' }}>
      {items.map((i) => (
        <div key={i.key} style={{
          background: `${i.tone}1f`, border: `1px solid ${i.tone}66`, borderRadius: 8,
          padding: '8px 12px', fontSize: 13, display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap',
        }}>
          <span>⚠️ {i.text}</span>
          {onOpen && <button className="link-btn" style={{ fontSize: 12 }} onClick={() => onOpen(i.key)}>Open Egg Stock</button>}
        </div>
      ))}
    </div>
  );
}
