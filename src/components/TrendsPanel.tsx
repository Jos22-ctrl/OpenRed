import { ChevronRight } from 'lucide-react';
import type { Trend } from '../data/types';

interface Props {
  trends: Trend[];
}

export default function TrendsPanel({ trends }: Props) {
  return (
    <section className="panel-card trends-panel" aria-label="En tendencia">
      <div className="trends-header">
        <h2 className="panel-title">En tendencia</h2>
      </div>
      <ul className="trend-list">
        {trends.map((t, i) => (
          <li key={t.id}>
            <button type="button" className="trend-item">
              <span className="trend-body">
                <span className="trend-meta">{t.category}</span>
                <span className="trend-tag">{t.tag}</span>
                <span className="trend-count">{t.postsLabel}</span>
              </span>
              <span className="trend-arrow" aria-hidden="true">
                <ChevronRight size={18} />
              </span>
            </button>
            {i < trends.length - 1 && <div className="trend-divider" role="separator"></div>}
          </li>
        ))}
      </ul>
    </section>
  );
}
