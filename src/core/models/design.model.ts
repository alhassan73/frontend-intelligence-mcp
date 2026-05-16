// ============================================================
// DESIGN MODEL
// Represents design system tokens and their expected
// implementation in the frontend codebase.
// ============================================================

export interface DesignToken {
  name: string;
  category: 'color' | 'spacing' | 'typography' | 'shadow' | 'border' | 'animation' | 'breakpoint';
  value: string;
  cssVariable?: string;
  tailwindKey?: string;
  description?: string;
}

export interface DesignComponent {
  name: string;
  variants: string[];
  states: string[];
  props: Record<string, string>;
  accessibility: string[];
  tokens: string[];           // design token names used
}

export interface DesignSystem {
  name: string;
  version: string;
  tokens: DesignToken[];
  components: DesignComponent[];
  typography: TypographyScale;
  colorPalette: ColorPalette;
  spacing: SpacingScale;
  source: string;
}

export interface TypographyScale {
  fontFamilies: Record<string, string>;
  fontSizes: Record<string, string>;
  fontWeights: Record<string, string>;
  lineHeights: Record<string, string>;
  letterSpacings: Record<string, string>;
}

export interface ColorPalette {
  primary: Record<string, string>;
  secondary: Record<string, string>;
  neutral: Record<string, string>;
  semantic: {
    success: string;
    warning: string;
    error: string;
    info: string;
  };
}

export interface SpacingScale {
  base: number;        // px
  scale: Record<string, string>;
}

export interface DesignViolation {
  id: string;
  componentPath: string;
  type: 'hardcoded-color' | 'hardcoded-spacing' | 'wrong-font' | 'token-mismatch' |
        'missing-variant' | 'accessibility-violation' | 'inconsistent-spacing';
  severity: 'critical' | 'high' | 'medium' | 'low';
  expected: string;
  actual: string;
  line?: number;
  suggestion: string;
}

export interface DesignAnalysisResult {
  system: DesignSystem;
  violations: DesignViolation[];
  compliance: number;          // percentage 0-100
  stats: {
    totalComponentsChecked: number;
    violationsByType: Record<string, number>;
    mostViolatedTokens: string[];
  };
}
