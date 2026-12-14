import '@mui/material/styles';

declare module '@mui/material/styles' {
  interface Palette {
    border: { subtle: string; strong: string };
    surface: { raised: string; sunken: string };
    accent: { subtle: string };
    status: {
      healthy: string;
      warning: string;
      warningText: string;
      critical: string;
      info: string;
      unknown: string;
    };
    chart: string[];
  }
  interface PaletteOptions {
    border?: { subtle: string; strong: string };
    surface?: { raised: string; sunken: string };
    accent?: { subtle: string };
    status?: {
      healthy: string;
      warning: string;
      warningText: string;
      critical: string;
      info: string;
      unknown: string;
    };
    chart?: string[];
  }
  interface TypographyVariants {
    mono: React.CSSProperties;
    label: React.CSSProperties;
    metric: React.CSSProperties;
  }
  interface TypographyVariantsOptions {
    mono?: React.CSSProperties;
    label?: React.CSSProperties;
    metric?: React.CSSProperties;
  }
}

declare module '@mui/material/Typography' {
  interface TypographyPropsVariantOverrides {
    mono: true;
    label: true;
    metric: true;
  }
}
