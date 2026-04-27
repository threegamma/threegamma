interface GraphLoadingSkeletonProps {
  statusText?: string;
}

export function GraphLoadingSkeleton({ statusText }: GraphLoadingSkeletonProps) {
  return (
    <div className="h-full flex flex-col gap-4">
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-4 gap-4">
        {/* Main Graph Area Skeleton */}
        <div className="lg:col-span-3 border rounded-lg bg-gray-50 h-full relative overflow-hidden flex flex-col">
          <div className="flex-1 relative">
            <div className="absolute inset-0 flex items-center justify-center p-8">
              <div className="w-full h-full max-w-4xl mx-auto relative flex items-center justify-center isolate">
                {/* Skeleton nodes */}
                {/* Top node */}
                <div className="absolute top-[25%] left-1/2 -translate-x-1/2 w-56 h-20 bg-gray-50 rounded-xl border border-brand-primary/30 overflow-hidden z-10">
                  <div className="absolute inset-0 bg-gradient-to-r from-brand-primary/20 via-brand-primary/10 to-brand-primary/20" />
                  <div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-brand-primary/20 to-transparent" />
                </div>

                {/* Bottom left node */}
                <div className="absolute top-[50%] left-[calc(30%-7rem)] w-56 h-20 bg-gray-50 rounded-xl border border-brand-primary/30 overflow-hidden z-10">
                  <div className="absolute inset-0 bg-gradient-to-r from-brand-primary/20 via-brand-primary/10 to-brand-primary/20" />
                  <div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-brand-primary/20 to-transparent [animation-delay:200ms]" />
                </div>

                {/* Bottom right node */}
                <div className="absolute top-[50%] left-[calc(70%-7rem)] w-56 h-20 bg-gray-50 rounded-xl border border-brand-primary/30 overflow-hidden z-10">
                  <div className="absolute inset-0 bg-gradient-to-r from-brand-primary/20 via-brand-primary/10 to-brand-primary/20" />
                  <div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-brand-primary/20 to-transparent [animation-delay:400ms]" />
                </div>

                {/* Skeleton edges/connections - drawn last but positioned behind nodes with z-index */}
                <svg
                  className="absolute inset-0 w-full h-full pointer-events-none -z-10"
                  aria-hidden="true"
                >
                  {/* Top node to left bottom node */}
                  <line
                    x1="50%"
                    y1="30%"
                    x2="30%"
                    y2="55%"
                    stroke="oklch(0.204 0.058 357.5 / 30%)"
                    strokeWidth="2"
                  />
                  {/* Top node to right bottom node */}
                  <line
                    x1="50%"
                    y1="30%"
                    x2="70%"
                    y2="55%"
                    stroke="oklch(0.204 0.058 357.5 / 30%)"
                    strokeWidth="2"
                  />
                </svg>
              </div>
            </div>
          </div>
          {statusText && (
            <div className="absolute bottom-40 left-0 right-0 flex justify-center">
              <p className="text-sm font-medium text-muted-foreground">{statusText}</p>
            </div>
          )}
        </div>

        {/* Side Panel Skeleton */}
        <div className="border rounded-lg bg-background p-4 space-y-4 h-full overflow-hidden">
          <div className="space-y-2">
            <div className="h-6 bg-brand-primary/20 rounded overflow-hidden relative w-3/4">
              <div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-brand-primary/20 to-transparent" />
            </div>
            <div className="h-4 bg-brand-primary/20 rounded overflow-hidden relative w-1/2">
              <div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-brand-primary/20 to-transparent [animation-delay:100ms]" />
            </div>
          </div>
          <div className="space-y-2">
            <div className="h-4 bg-brand-primary/20 rounded overflow-hidden relative">
              <div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-brand-primary/20 to-transparent [animation-delay:200ms]" />
            </div>
            <div className="h-4 bg-brand-primary/20 rounded overflow-hidden relative w-5/6">
              <div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-brand-primary/20 to-transparent [animation-delay:300ms]" />
            </div>
            <div className="h-4 bg-brand-primary/20 rounded overflow-hidden relative w-4/6">
              <div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-brand-primary/20 to-transparent [animation-delay:400ms]" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
