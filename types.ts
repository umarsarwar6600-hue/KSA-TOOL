
export interface ImageResult {
  url: string;
  suggestion: string;
  originalPrompt: string;
}

export type AppTab = 'generator' | 'processor' | 'vectorizer' | 'invoicer' | 'portfolio';

export interface UpscaleConfig {
  unit: 'px' | 'in';
  width: number;
  height: number;
  dpi: number;
}
