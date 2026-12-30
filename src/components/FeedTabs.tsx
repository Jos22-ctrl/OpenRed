import type { FeedTab } from '../data/types';

interface Props {
  active: FeedTab;
  onChange: (t: FeedTab) => void;
}

export default function FeedTabs({ active, onChange }: Props) {
  return (
    <div className="feed-tabs" role="tablist" aria-label="Filtro del feed">
      <button
        type="button"
        role="tab"
        aria-selected={active === 'para-ti'}
        className={`feed-tab ${active === 'para-ti' ? 'active' : ''}`}
        onClick={() => onChange('para-ti')}
      >
        <span className="feed-tab-label">Para ti</span>
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={active === 'siguiendo'}
        className={`feed-tab ${active === 'siguiendo' ? 'active' : ''}`}
        onClick={() => onChange('siguiendo')}
      >
        <span className="feed-tab-label">Siguiendo</span>
      </button>
    </div>
  );
}
