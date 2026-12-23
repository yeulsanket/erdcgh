export function SliderControl({ label, value, min, max, step = 1, onChange, displayValue, suffix = '' }) {
  const formatted = displayValue !== undefined ? displayValue : `${value}${suffix}`;
  return (
    <div className="ctrl-group">
      <div className="ctrl-label-row">
        <span>{label}</span>
        <span className="ctrl-val">{formatted}</span>
      </div>
      <input
        className="lab-slider"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
      />
    </div>
  );
}

export function ToggleGroup({ label, options, value, onChange }) {
  return (
    <div className="ctrl-group">
      {label && (
        <div className="ctrl-label-row">
          <span>{label}</span>
        </div>
      )}
      <div className="toggle-group">
        {options.map((opt) => (
          <button
            key={opt.value}
            type="button"
            className={`toggle-btn ${value === opt.value ? 'active' : ''}`}
            onClick={() => onChange(opt.value)}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function MetricTile({ label, value, color }) {
  return (
    <div className="metric-tile">
      <div className="metric-lbl">{label}</div>
      <div className="metric-val" style={color ? { color } : undefined}>
        {value}
      </div>
    </div>
  );
}
