import { useEffect, useState } from 'react';

export type Breakpoint = 'xs' | 'mobile' | 'tabletV' | 'tabletH' | 'desktop' | 'wide';

export function useBreakpoint(): Breakpoint {
  const get = (): Breakpoint => {
    if (typeof window === 'undefined') return 'desktop';
    const w = window.innerWidth;
    if (w < 360) return 'xs';
    if (w < 600) return 'mobile';
    if (w < 1024) return 'tabletV';
    if (w < 1280) return 'tabletH';
    if (w < 1920) return 'desktop';
    return 'wide';
  };

  const [bp, setBp] = useState<Breakpoint>(get);

  useEffect(() => {
    let raf = 0;
    const onResize = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setBp(get()));
    };
    window.addEventListener('resize', onResize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  return bp;
}

export function useIsMobile(bp: Breakpoint) {
  return bp === 'xs' || bp === 'mobile';
}
export function useIsTabletV(bp: Breakpoint) {
  return bp === 'tabletV';
}
export function useIsRailLayout(bp: Breakpoint) {
  return bp === 'tabletV' || bp === 'tabletH';
}
export function useIsDesktop(bp: Breakpoint) {
  return bp === 'desktop' || bp === 'wide';
}
