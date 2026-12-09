import { createTheme, type Theme } from '@mui/material/styles';

import { buildComponents } from '@/theme/components';
import { darkPalette, lightPalette } from '@/theme/palette';
import { radii, SPACING_UNIT } from '@/theme/tokens';
import { typography } from '@/theme/typography';

export type ColorMode = 'light' | 'dark';

export function createAppTheme(mode: ColorMode): Theme {
  const base = createTheme({
    palette: mode === 'dark' ? darkPalette : lightPalette,
    typography,
    spacing: SPACING_UNIT,
    shape: { borderRadius: radii.md },
  });
  return createTheme(base, { components: buildComponents(base) });
}

export { fonts, layout, radii } from '@/theme/tokens';
