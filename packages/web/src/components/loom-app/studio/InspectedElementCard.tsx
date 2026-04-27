import { Crosshair, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { humanLabel, type InspectedElement } from "@/lib/element-inspector";

interface InspectedElementCardProps {
  element: InspectedElement;
  onDismiss: () => void;
}

export function InspectedElementCard({ element, onDismiss }: InspectedElementCardProps) {
  return (
    <div className="inline-flex items-center gap-1.5 pl-1 pr-1 py-1 bg-brand-primary/80 rounded-lg text-xs text-white max-w-[280px]">
      {element.thumbnailDataUrl ? (
        <Popover>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              className="h-auto shrink-0 overflow-hidden rounded p-0 hover:bg-transparent hover:ring-2 hover:ring-white/50"
            >
              <img
                src={element.thumbnailDataUrl}
                alt=""
                className="w-6 h-6 object-contain bg-white"
              />
            </Button>
          </PopoverTrigger>
          <PopoverContent side="top" className="w-auto p-2 bg-white">
            <img
              src={element.thumbnailDataUrl}
              alt="Selected element preview"
              className="max-w-[80vw] max-h-[60vh] object-contain"
            />
          </PopoverContent>
        </Popover>
      ) : (
        <Crosshair className="w-3 h-3 shrink-0 text-white ml-1" />
      )}
      <span className="truncate">{humanLabel(element)}</span>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={onDismiss}
        className="size-5 shrink-0 text-white hover:bg-brand-primary/60 hover:text-white"
      >
        <X className="w-3 h-3" />
      </Button>
    </div>
  );
}
