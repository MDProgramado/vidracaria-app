import { useState, useEffect } from 'react';

export function ResponsiveTester() {
  if ((import.meta as any).env?.PROD) return null;
  
  const [width, setWidth] = useState(typeof window !== 'undefined' ? window.innerWidth : 0);

  useEffect(() => {
    const handleResize = () => setWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return (
    <div className="fixed bottom-4 right-4 z-[9999] bg-neutral-900/90 text-white px-3.5 py-1.5 rounded-full text-xs font-mono border border-neutral-700 shadow-xl pointer-events-none select-none flex items-center gap-1.5 backdrop-blur-sm">
      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
      <span>{width}px</span>
    </div>
  );
}
