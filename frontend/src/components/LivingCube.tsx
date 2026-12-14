import Box from '@mui/material/Box';
import { keyframes } from '@mui/material/styles';

const light = keyframes`
  0%, 60%, 100% { opacity: 0.35; }
  25% { opacity: 1; }
`;

/** Top, right and left faces; `shade` is used when the cube is not moving. */
const FACES = [
  { d: 'M16 6l8.7 5L16 16l-8.7-5Z', shade: 1 },
  { d: 'M25.5 12.5V22L17 27v-9.7Z', shade: 0.7 },
  { d: 'M6.5 12.5l8.5 4.8V27l-8.5-5Z', shade: 0.45 },
];

/** The assistant's cube: in colour beside an answer, grey with faces lighting up while busy. */
export function LivingCube({ size = 26, still = false }: { size?: number; still?: boolean }) {
  return (
    <Box
      component="svg"
      viewBox="5 5 22 23"
      sx={{
        width: size,
        height: size,
        flexShrink: 0,
        display: 'block',
        color: still ? 'primary.main' : 'text.secondary',
        transition: (t) => t.transitions.create('color'),
      }}
      aria-hidden
    >
      {FACES.map((face, index) => (
        <Box
          key={face.d}
          component="path"
          d={face.d}
          fill="currentColor"
          sx={
            still
              ? { opacity: face.shade }
              : {
                  opacity: 0.35,
                  animation: `${light} 2.4s ease-in-out ${index * 0.8}s infinite`,
                  '@media (prefers-reduced-motion: reduce)': {
                    animation: 'none',
                    opacity: face.shade,
                  },
                }
          }
        />
      ))}
    </Box>
  );
}
