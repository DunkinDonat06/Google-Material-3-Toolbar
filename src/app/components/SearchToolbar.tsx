import {
  Box,
  IconButton,
  TextField,
  Toolbar,
  Typography,
} from '@mui/material';
import { NavigateBefore, NavigateNext } from '@mui/icons-material';

interface SearchToolbarProps {
  isVisible: boolean;
  query: string;
  resultLabel: string;
  hasResults: boolean;
  onQueryChange: (value: string) => void;
  onPrev: () => void;
  onNext: () => void;
  onQueryKeyDown: (event: React.KeyboardEvent<HTMLInputElement>) => void;
}

export function SearchToolbar({
  isVisible,
  query,
  resultLabel,
  hasResults,
  onQueryChange,
  onPrev,
  onNext,
  onQueryKeyDown,
}: SearchToolbarProps) {
  if (!isVisible) {
    return null;
  }

  return (
    <Box
      sx={{
        bgcolor: 'background.paper',
        borderBottom: '1px solid',
        borderColor: 'divider',
      }}
    >
        <Toolbar
          variant="dense"
          sx={{
            minHeight: 52,
            px: 2,
            gap: 1,
            justifyContent: 'flex-end',
          }}
        >
          <TextField
            size="small"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            onKeyDown={onQueryKeyDown}
            placeholder="Search in document"
            sx={{
              width: 260,
              '& .MuiInputBase-root': {
                borderRadius: 2,
              },
            }}
          />
          <IconButton
            size="small"
            onClick={onPrev}
            disabled={!hasResults}
            sx={{ borderRadius: 2 }}
          >
            <NavigateBefore />
          </IconButton>
          <IconButton
            size="small"
            onClick={onNext}
            disabled={!hasResults}
            sx={{ borderRadius: 2 }}
          >
            <NavigateNext />
          </IconButton>
          <Typography
            variant="body2"
            sx={{
              minWidth: 44,
              textAlign: 'center',
              color: 'text.secondary',
              fontWeight: 500,
            }}
          >
            {resultLabel}
          </Typography>
        </Toolbar>
    </Box>
  );
}
