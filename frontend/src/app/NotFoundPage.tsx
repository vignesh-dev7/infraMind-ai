import Button from '@mui/material/Button';
import { Link as RouterLink } from 'react-router-dom';

import { paths } from '@/app/paths';
import { EmptyState } from '@/components/states/EmptyState';

export function NotFoundPage() {
  return (
    <EmptyState
      title="Page not found"
      description="The page you are looking for does not exist."
      action={
        <Button component={RouterLink} to={paths.dashboard} variant="outlined">
          Go to overview
        </Button>
      }
    />
  );
}
