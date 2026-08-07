import React from 'react';

export const ClientSkeleton: React.FC = () => {
  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-pulse p-4">
      <div className="flex items-center gap-4">
        <div className="w-10 h-10 bg-neutral-200 rounded-lg"></div>
        <div className="space-y-2">
          <div className="h-6 bg-neutral-200 rounded w-48"></div>
          <div className="h-4 bg-neutral-150 rounded w-32"></div>
        </div>
      </div>
      <div className="bg-white p-6 rounded-xl shadow-sm border border-neutral-200 space-y-6 min-h-[300px]">
        <div className="h-20 bg-neutral-100 rounded-lg w-full"></div>
        <div className="h-40 bg-neutral-50 rounded-lg w-full"></div>
      </div>
    </div>
  );
};
