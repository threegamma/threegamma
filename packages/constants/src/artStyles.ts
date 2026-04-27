// Art style definition
export interface ArtStyle {
  id: string;
  name: string;
  description: string;
  prompt: string;
}

// Art styles available for remix - single source of truth
export const ART_STYLES: ArtStyle[] = [
  {
    id: "realistic",
    name: "Realistic",
    description: "Photorealistic like an actual photograph",
    prompt:
      "Hyperrealistic photograph, looks like a real photo taken with a DSLR camera, 35mm photography, natural lighting, high resolution, no illustration or digital art style, actual real-world photograph",
  },
  {
    id: "cartoon",
    name: "Cartoon",
    description: "3D Pixar-style illustration with bright saturated colors",
    prompt:
      "3D Pixar-style illustration, bright saturated colors, soft rounded forms, cheerful and playful mood, vibrant lighting",
  },
  {
    id: "minimalist",
    name: "Minimalist",
    description: "Minimalist flat design with geometric shapes",
    prompt:
      "Minimalist flat illustration, clean geometric shapes, limited color palette, modern design, simple silhouettes, negative space",
  },
  {
    id: "pixel-art",
    name: "Pixel Art",
    description: "8-bit retro game style pixel art",
    prompt:
      "8-bit pixel art style, low resolution chunky pixels, retro NES/Game Boy aesthetic, very limited color palette, visible individual pixels, nostalgic classic video game look",
  },
  {
    id: "watercolor",
    name: "Watercolor",
    description: "Loose watercolor painting with wet-on-wet effects",
    prompt:
      "ACTUAL WATERCOLOR PAINTING on textured paper. Must look like real watercolor paint on paper with: wet-on-wet paint bleeding, translucent color washes, visible white paper showing through, soft feathered edges where paint meets paper, irregular organic brushstrokes, pigment granulation and pooling. NOT digital art. NOT illustration. Real traditional watercolor medium.",
  },
  {
    id: "vector",
    name: "Vector",
    description: "Modern vector illustration with bold shapes",
    prompt:
      "Vector illustration style, flat design, clean crisp lines, gradient fills, modern graphic design aesthetic, bold shapes",
  },
];
