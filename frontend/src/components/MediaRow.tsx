import { useRef, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export function MediaRow({
  children,
  itemWidth = "w-[148px] sm:w-[166px] lg:w-[184px]",
}: {
  children: ReactNode;
  itemWidth?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  const scroll = (direction: number) => {
    ref.current?.scrollBy({ left: direction * (ref.current.clientWidth * 0.8), behavior: "smooth" });
  };

  return (
    <div className="group/row relative min-w-0">
      <div
        ref={ref}
        className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-4 pb-2 sm:-mx-1 sm:px-1"
      >
        {Array.isArray(children)
          ? children.map((child, index) => (
              <div key={index} className={`${itemWidth} shrink-0 snap-start`}>
                {child}
              </div>
            ))
          : children}
      </div>
      <button
        onClick={() => scroll(-1)}
        className="absolute -left-3 top-[38%] hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/10 bg-black/80 text-white opacity-0 shadow-xl backdrop-blur-md transition hover:bg-black group-hover/row:opacity-100 lg:flex"
        aria-label="Scroll left"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
      <button
        onClick={() => scroll(1)}
        className="absolute -right-3 top-[38%] hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/10 bg-black/80 text-white opacity-0 shadow-xl backdrop-blur-md transition hover:bg-black group-hover/row:opacity-100 lg:flex"
        aria-label="Scroll right"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}
