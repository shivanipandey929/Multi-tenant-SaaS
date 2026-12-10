import { useMemo } from 'react';
import { useAuth } from '../context/AuthContext';

export function useChartTokens() {
  const { theme } = useAuth();

  return useMemo(() => {
    const styles =
      typeof window !== 'undefined' ? getComputedStyle(document.documentElement) : null;
    const read = (name, fallback) => {
      const val = styles?.getPropertyValue(name)?.trim();
      return val || fallback;
    };

    return {
      grid: read('--chart-grid', 'currentColor'),
      axis: read('--chart-axis', 'currentColor'),
      tooltipBg: read('--chart-tooltip-bg', 'var(--surface)'),
      tooltipBorder: read('--chart-tooltip-border', 'var(--border)'),
      tooltipText: read('--chart-tooltip-text', 'var(--text)'),
      primary: read('--primary', 'currentColor'),
      accent: read('--accent', 'currentColor'),
      success: read('--success', 'currentColor'),
      planned: read('--chart-planned', 'currentColor'),
      inProgress: read('--chart-progress', 'currentColor'),
      completed: read('--chart-completed', 'currentColor'),
      onHold: read('--chart-hold', 'currentColor'),
      high: read('--chart-high', 'currentColor'),
      medium: read('--chart-medium', 'currentColor'),
      low: read('--chart-low', 'currentColor'),
    };
  }, [theme]);
}
