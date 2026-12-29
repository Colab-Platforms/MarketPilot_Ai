import { useEffect } from 'react';

// Dark colours print badly, so printable pages are shown light without changing the saved choice.
export function useLightTheme() {
  useEffect(() => {
    const root = document.documentElement;
    const previous = root.getAttribute('data-theme');
    root.setAttribute('data-theme', 'light');
    return () => {
      if (previous) root.setAttribute('data-theme', previous);
    };
  }, []);
}
