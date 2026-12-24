import React from 'react';

export const BackupSkeleton: React.FC = () => {
  return (
    <div className="max-w-6xl mx-auto space-y-6 animate-pulse p-4">
      <div className="flex justify-between items-center">
        <div className="h-8 bg-neutral-200 rounded w-1/3"></div>
        <div className="h-10 bg-neutral-200 rounded w-40"></div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map(i => (
          <div key={i} className="h-28 bg-white rounded-xl border border-neutral-200 p-5"></div>
        ))}
      </div>
      <div className="h-48 bg-white rounded-xl border border-neutral-200"></div>
    </div>
  );
};
