import {
  Box,
  Toolbar,
  Typography,
  ToggleButtonGroup,
  ToggleButton,
} from '@mui/material';
import { styled } from '@mui/material/styles';

const highlightColors = [
  { value: '#FFFF00', label: 'Yellow' },
  { value: '#00BFFF', label: 'Blue' },
  { value: '#00FF00', label: 'Green' },
  { value: '#FF0000', label: 'Red' },
];

const ColorToggleButton = styled(ToggleButton)(({ value }: { value: string }) => ({
  width: 80,
  height: 40,
  border: '2px solid #e0e0e0',
  borderRadius: 8,
  position: 'relative',
  '&.Mui-selected': {
    border: '2px solid #6750A4',
    backgroundColor: 'transparent',
    '&:hover': {
      backgroundColor: 'rgba(103, 80, 164, 0.08)',
    },
  },
  '&:hover': {
    backgroundColor: 'rgba(0, 0, 0, 0.04)',
  },
}));

const ColorPreview = styled(Box)(({ bgcolor }: { bgcolor: string }) => ({
  width: '100%',
  height: '100%',
  backgroundColor: bgcolor,
  borderRadius: 6,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontSize: '12px',
  fontWeight: 500,
}));

interface TextHighlightToolbarProps {
  isVisible: boolean;
  selectedColor: string;
  onColorChange: (color: string) => void;
}

export function TextHighlightToolbar({
  isVisible,
  selectedColor,
  onColorChange,
}: TextHighlightToolbarProps) {
  if (!isVisible) {
    return null;
  }

  const handleColorChange = (_event: React.MouseEvent<HTMLElement>, newColor: string | null) => {
    if (newColor !== null) {
      onColorChange(newColor);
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
          {/* Color Selection */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Typography variant="body2" sx={{ color: 'text.secondary', minWidth: 80 }}>
              Highlight Color
            </Typography>
            <ToggleButtonGroup
              value={selectedColor}
              exclusive
              onChange={handleColorChange}
              sx={{
                gap: 1,
              }}
            >
              {highlightColors.map((color) => (
                <ColorToggleButton key={color.value} value={color.value}>
                  <ColorPreview bgcolor={color.value} />
                </ColorToggleButton>
              ))}
            </ToggleButtonGroup>
          </Box>
        </Toolbar>
    </Box>
  );
}
