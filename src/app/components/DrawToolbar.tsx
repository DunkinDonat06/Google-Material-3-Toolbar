import { useEffect, useRef, useState } from 'react';
import {
  Box,
  Toolbar,
  IconButton,
  Divider,
  Tooltip,
  Slider,
  Typography,
  Popover,
  TextField,
  InputAdornment,
} from '@mui/material';
import { styled } from '@mui/material/styles';

const predefinedColors = [
  '#000000', '#FFFFFF', '#FF0000', '#00FF00', '#0000FF',
  '#FFFF00', '#FF00FF', '#00FFFF', '#FFA500', '#800080',
  '#008000', '#FFC0CB', '#A52A2A', '#808080', '#000080',
];

const ColorBox = styled(Box)(({ color }: { color: string }) => ({
  width: 32,
  height: 32,
  backgroundColor: color,
  border: '2px solid #e0e0e0',
  borderRadius: 4,
  cursor: 'pointer',
  transition: 'transform 0.2s',
  '&:hover': {
    transform: 'scale(1.1)',
    borderColor: '#6750A4',
  },
}));

interface DrawToolbarProps {
  isVisible: boolean;
  selectedColor: string;
  onColorChange: (color: string) => void;
  opacity: number;
  onOpacityChange: (opacity: number) => void;
  strokeSize: number;
  onStrokeSizeChange: (size: number) => void;
}

interface ColorPopoverContentProps {
  color: string;
  onPreviewColorChange: (color: string) => void;
  onColorCommit: (color: string) => void;
}

function ColorPopoverContent({
  color,
  onPreviewColorChange,
  onColorCommit,
}: ColorPopoverContentProps) {
  const [draftColor, setDraftColor] = useState(color);
  const [rawCustomColor, setRawCustomColor] = useState(color);
  const colorInputRef = useRef<HTMLInputElement | null>(null);
  const colorFrameRef = useRef<number | null>(null);
  const pendingNativeColorRef = useRef(color);

  useEffect(() => {
    setDraftColor(color);
    setRawCustomColor(color);
    pendingNativeColorRef.current = color;
    if (colorInputRef.current && colorInputRef.current.value !== color) {
      colorInputRef.current.value = color;
    }
  }, [color]);

  useEffect(() => {
    return () => {
      if (colorFrameRef.current !== null) {
        window.cancelAnimationFrame(colorFrameRef.current);
      }
    };
  }, []);

  const commitColor = (nextColor: string) => {
    setDraftColor(nextColor);
    setRawCustomColor(nextColor);
    pendingNativeColorRef.current = nextColor;
    onPreviewColorChange(nextColor);
    onColorCommit(nextColor);
  };

  const flushPreviewColor = () => {
    colorFrameRef.current = null;
    const nextColor = pendingNativeColorRef.current;
    setDraftColor(nextColor);
    setRawCustomColor(nextColor);
    onPreviewColorChange(nextColor);
  };

  const handleNativeColorInput = (event: React.FormEvent<HTMLInputElement>) => {
    pendingNativeColorRef.current = event.currentTarget.value;
    if (colorFrameRef.current === null) {
      colorFrameRef.current = window.requestAnimationFrame(flushPreviewColor);
    }
  };

  const handleNativeColorChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const nextColor = event.currentTarget.value;
    if (colorFrameRef.current !== null) {
      window.cancelAnimationFrame(colorFrameRef.current);
      colorFrameRef.current = null;
    }
    commitColor(nextColor);
  };

  return (
    <Box sx={{ width: 280 }}>
      <Typography variant="subtitle2" sx={{ mb: 1.5 }}>
        Predefined Colors
      </Typography>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(5, 1fr)',
          gap: 1,
          mb: 2,
        }}
      >
        {predefinedColors.map((presetColor) => (
          <ColorBox
            key={presetColor}
            color={presetColor}
            onClick={() => commitColor(presetColor)}
            sx={{
              border: draftColor === presetColor ? '2px solid #6750A4' : '2px solid #e0e0e0',
            }}
          />
        ))}
      </Box>

      <Divider sx={{ my: 2 }} />

      <Typography variant="subtitle2" sx={{ mb: 1.5 }}>
        Custom Color
      </Typography>
      <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>
        <input
          ref={colorInputRef}
          type="color"
          defaultValue={draftColor}
          onInput={handleNativeColorInput}
          onChange={handleNativeColorChange}
          style={{
            width: 60,
            height: 40,
            border: '2px solid #e0e0e0',
            borderRadius: 4,
            cursor: 'pointer',
          }}
        />
        <TextField
          value={rawCustomColor}
          onChange={(event) => {
            const value = event.target.value;
            setRawCustomColor(value);
            if (/^#[0-9A-F]{6}$/i.test(value)) {
              commitColor(value);
            }
          }}
          size="small"
          placeholder="#000000"
          sx={{ flex: 1 }}
        />
      </Box>
    </Box>
  );
}

export function DrawToolbar({
  isVisible,
  selectedColor,
  onColorChange,
  opacity,
  onOpacityChange,
  strokeSize,
  onStrokeSizeChange,
}: DrawToolbarProps) {
  if (!isVisible) {
    return null;
  }

  const [colorAnchor, setColorAnchor] = useState<null | HTMLElement>(null);
  const colorButtonRef = useRef<HTMLButtonElement | null>(null);

  const handleColorClick = (event: React.MouseEvent<HTMLElement>) => {
    setColorAnchor(event.currentTarget);
  };

  const handleColorClose = () => {
    setColorAnchor(null);
  };

  const updateColorPreview = (color: string) => {
    if (colorButtonRef.current) {
      colorButtonRef.current.style.backgroundColor = color;
    }
  };

  const commitColorChange = (color: string) => {
    onColorChange(color);
  };

  useEffect(() => {
    if (colorButtonRef.current) {
      colorButtonRef.current.style.backgroundColor = selectedColor;
    }
  }, [selectedColor]);

  const handleOpacityChange = (_event: Event, newValue: number | number[]) => {
    onOpacityChange(newValue as number);
  };

  const handleStrokeSizeChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseFloat(event.target.value);
    if (!isNaN(value)) {
      onStrokeSizeChange(Math.min(10, Math.max(1, value)));
    }
  };

  useEffect(() => {
    if (!colorAnchor) {
      updateColorPreview(selectedColor);
    }
  }, [colorAnchor, selectedColor]);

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
          {/* Color Picker */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Typography variant="body2" sx={{ color: 'text.secondary', minWidth: 80 }}>
              Color
            </Typography>
            <Tooltip title="Select color">
              <IconButton
                ref={colorButtonRef}
                onClick={handleColorClick}
                sx={{
                  p: 0,
                  width: 40,
                  height: 40,
                  border: '2px solid',
                  borderColor: 'divider',
                  borderRadius: 1,
                  bgcolor: selectedColor,
                  '&:hover': {
                    borderColor: 'primary.main',
                  },
                }}
              />
            </Tooltip>
          </Box>

          <Divider orientation="vertical" flexItem sx={{ height: 32, alignSelf: 'center' }} />

          {/* Opacity */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 250 }}>
            <Typography variant="body2" sx={{ color: 'text.secondary', minWidth: 80 }}>
              Opacity
            </Typography>
            <Slider
              value={opacity}
              onChange={handleOpacityChange}
              min={0}
              max={100}
              sx={{
                width: 120,
                color: 'primary.main',
              }}
            />
            <Typography variant="body2" sx={{ color: 'text.primary', minWidth: 40 }}>
              {opacity}%
            </Typography>
          </Box>

          <Divider orientation="vertical" flexItem sx={{ height: 32, alignSelf: 'center' }} />

          {/* Stroke Size */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Typography variant="body2" sx={{ color: 'text.secondary', minWidth: 80 }}>
              Size
            </Typography>
            <TextField
              type="number"
              value={strokeSize}
              onChange={handleStrokeSizeChange}
              inputProps={{
                min: 1,
                max: 10,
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

        {/* Color Picker Popover */}
        <Popover
          open={Boolean(colorAnchor)}
          anchorEl={colorAnchor}
          onClose={handleColorClose}
          anchorOrigin={{
            vertical: 'bottom',
            horizontal: 'left',
          }}
          transformOrigin={{
            vertical: 'top',
            horizontal: 'left',
          }}
          slotProps={{
            paper: {
              sx: {
                p: 2,
                mt: 1,
                borderRadius: 2,
              },
            },
          }}
        >
          <ColorPopoverContent
            color={selectedColor}
            onPreviewColorChange={updateColorPreview}
            onColorCommit={commitColorChange}
          />
        </Popover>
    </Box>
  );
}
