import {
  Box,
  Toolbar,
  Typography,
  TextField,
  InputAdornment,
} from '@mui/material';

interface EraserToolbarProps {
  isVisible: boolean;
  eraserSize: number;
  onEraserSizeChange: (size: number) => void;
}

export function EraserToolbar({
  isVisible,
  eraserSize,
  onEraserSizeChange,
}: EraserToolbarProps) {
  if (!isVisible) {
    return null;
  }

  const handleEraserSizeChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseFloat(event.target.value);
    if (!isNaN(value)) {
      onEraserSizeChange(Math.min(40, Math.max(4, value)));
    }
  };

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
            minHeight: 56,
            px: 2,
            gap: 3,
            display: 'flex',
            alignItems: 'center',
          }}
        >
          {/* Eraser Size */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Typography variant="body2" sx={{ color: 'text.secondary', minWidth: 80 }}>
              Size
            </Typography>
            <TextField
              type="number"
              value={eraserSize}
              onChange={handleEraserSizeChange}
              inputProps={{
                min: 4,
                max: 40,
                step: 1,
              }}
              size="small"
              InputProps={{
                endAdornment: <InputAdornment position="end">pt</InputAdornment>,
                sx: {
                  '& input[type=number]': {
                    MozAppearance: 'textfield',
                  },
                  '& input[type=number]::-webkit-outer-spin-button': {
                    WebkitAppearance: 'none',
                    margin: 0,
                  },
                  '& input[type=number]::-webkit-inner-spin-button': {
                    WebkitAppearance: 'none',
                    margin: 0,
                  },
                },
              }}
              sx={{
                width: 100,
                '& .MuiOutlinedInput-root': {
                  borderRadius: 2,
                  '& fieldset': {
                    borderColor: 'divider',
                    borderWidth: '1px',
                  },
                  '&:hover fieldset': {
                    borderColor: 'primary.main',
                  },
                  '&.Mui-focused fieldset': {
                    borderColor: 'primary.main',
                    borderWidth: '2px',
                  },
                },
              }}
            />
          </Box>
        </Toolbar>
    </Box>
  );
}
