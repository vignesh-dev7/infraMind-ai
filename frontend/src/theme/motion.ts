import { keyframes } from '@mui/material/styles';

const rise = keyframes`
  from { opacity: 0; transform: translateY(6px); }
  to { opacity: 1; transform: none; }
`;

/** A short entrance. `order` staggers items that appear together. */
export const enter = (order = 0) => ({
  animation: `${rise} 360ms cubic-bezier(0.2, 0.7, 0.2, 1) ${order * 60}ms both`,
});
