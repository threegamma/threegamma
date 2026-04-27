import { ART_STYLES } from "@fifth-door/constants";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface ArtStyleSelectorProps {
  value?: string;
  onChange: (artStyle: string) => void;
  disabled?: boolean;
}

export function ArtStyleSelector({ value, onChange, disabled }: ArtStyleSelectorProps) {
  // Use the prompt as the value (for backwards compatibility with existing usage)
  const defaultValue = ART_STYLES[0].prompt;

  return (
    <div className="space-y-2">
      <Label htmlFor="art-style">Art Style</Label>
      <Select value={value || defaultValue} onValueChange={onChange} disabled={disabled}>
        <SelectTrigger id="art-style" className="w-full">
          <SelectValue placeholder="Select an art style" />
        </SelectTrigger>
        <SelectContent>
          {ART_STYLES.map((style) => (
            <SelectItem key={style.id} value={style.prompt}>
              {style.description}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
