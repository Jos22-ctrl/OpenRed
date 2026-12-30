import type { ThemeMode } from '../data/types';
import { Monitor, Moon, Sun } from 'lucide-react';

interface Props {
  value: ThemeMode;
  onChange: (mode: ThemeMode) => void;
}

const options: { value: ThemeMode; label: string; Icon: typeof Sun }[] = [
  { value: 'light', label: 'Claro', Icon: Sun },
  { value: 'dark', label: 'Oscuro', Icon: Moon },
  { value: 'system', label: 'Sistema', Icon: Monitor },
];

export default function ThemeSwitch({ value, onChange }: Props) {
  return (
    <div className="theme-switch" role="radiogroup" aria-label="Tema">
      <p className="menu-section-label">Tema</p>
      {options.map(({ value: v, label, Icon }) => {
        const selected = value === v;
        return (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={selected}
            className={`menu-item ${selected ? 'selected' : ''}`}
            onClick={() => onChange(v)}
          >
            <Icon size={16} aria-hidden="true" />
            <span>{label}</span>
            {selected && <span className="menu-check" aria-hidden="true">✓</span>}
          </button>
        );
      })}
    </div>
  );
}
