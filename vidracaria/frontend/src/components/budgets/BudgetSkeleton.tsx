import React from 'react';

export const BudgetSkeleton: React.FC = () => {
  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-pulse p-4">
      <div className="h-10 bg-neutral-200 rounded-lg w-1/4"></div>
      <div className="bg-white p-8 rounded-xl shadow-sm border border-neutral-200 space-y-6 min-h-[400px]">
        <div className="h-20 bg-neutral-200 rounded-lg w-full"></div>
        <div className="h-24 bg-neutral-100 rounded-lg w-full"></div>
        <div className="space-y-3">
          <div className="h-6 bg-neutral-200 rounded w-full"></div>
          <div className="h-6 bg-neutral-200 rounded w-full"></div>
          <div className="h-6 bg-neutral-100 rounded w-full"></div>
        </div>
      </div>
    </div>
  );
};
