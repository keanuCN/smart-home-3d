import React from 'react';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
}

interface SlidingSegmentedControlProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  size?: 'xs' | 'sm' | 'md';
  fullWidth?: boolean;
  ariaLabel?: string;
}

/**
 * Uiverse 风格物理滑动分段控件：
 * 白色立体滑块以 exponential ease-out 曲线在选项之间平滑滑动，自带细腻内高光与触感按压。
 */
export function SlidingSegmentedControl<T extends string>({
  options,
  value,
  onChange,
  size = 'sm',
  fullWidth = false,
  ariaLabel,
}: SlidingSegmentedControlProps<T>) {
  const activeIndex = Math.max(
    0,
    options.findIndex((o) => o.value === value)
  );
  const count = options.length;

  const heightCls =
    size === 'xs' ? 'h-6 text-[11px]' : size === 'sm' ? 'h-7 text-xs' : 'h-8 text-xs';
  const padCls = size === 'xs' ? 'px-2' : size === 'sm' ? 'px-2.5' : 'px-3';

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`relative inline-grid shrink-0 p-[3px] rounded-xl bg-slate-100/95 border border-slate-200/80 shadow-[inset_0_1px_2px_rgba(15,23,42,0.06)] select-none ${
        fullWidth ? 'w-full' : 'w-max'
      }`}
      style={{
        gridTemplateColumns: fullWidth
          ? `repeat(${count}, minmax(0, 1fr))`
          : `repeat(${count}, minmax(max-content, 1fr))`,
      }}
    >
      {/* 滑动中的立体白胶囊 */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[3px] bottom-[3px] left-[3px] rounded-[9px] bg-white border border-slate-200/60 shadow-[0_1px_3px_rgba(15,23,42,0.10),0_1px_1px_rgba(15,23,42,0.04)]"
        style={{
          width: `calc((100% - 6px) / ${count})`,
          transform: `translateX(${activeIndex * 100}%)`,
          transition: 'transform 240ms cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      />

      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            role="tab"
            aria-selected={active}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`relative z-10 ${heightCls} ${padCls} rounded-[9px] font-medium flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 transition-colors duration-150 ${
              active
                ? 'text-slate-900 font-semibold'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            {opt.icon && (
              <span
                className={`transition-transform duration-200 ${
                  active ? 'scale-105 text-blue-600' : 'text-slate-400'
                }`}
              >
                {opt.icon}
              </span>
            )}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

interface TactileSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  ariaLabel: string;
}

/**
 * Uiverse 风格机械光感拨动开关（按压滑珠弹性拉伸 + 顺滑过渡）
 */
export const TactileSwitch: React.FC<TactileSwitchProps> = ({
  checked,
  onChange,
  ariaLabel,
}) => {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      data-checked={checked ? 'true' : 'false'}
      onClick={() => onChange(!checked)}
      className="uiv-switch focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 focus-visible:ring-offset-1"
    >
      <span className="uiv-switch-thumb" />
    </button>
  );
};

interface TactileRangeProps {
  min: number;
  max: number;
  step?: number;
  value: number;
  onChange: (value: number) => void;
  trackGradient?: string;
  accentColor?: string;
  ariaLabel?: string;
}

/**
 * 带动态填充轨道 / 色温光谱的触感滑块
 */
export const TactileRange: React.FC<TactileRangeProps> = ({
  min,
  max,
  step = 1,
  value,
  onChange,
  trackGradient,
  accentColor = '#2563EB',
  ariaLabel,
}) => {
  const pct = Math.max(0, Math.min(100, ((value - min) / Math.max(1e-6, max - min)) * 100));
  const background =
    trackGradient ??
    `linear-gradient(90deg, ${accentColor} 0%, ${accentColor} ${pct}%, #E2E8F0 ${pct}%, #E2E8F0 100%)`;

  return (
    <input
      type="range"
      aria-label={ariaLabel}
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      className="uiv-range w-full"
      style={{ background }}
    />
  );
};
