import { Box, IconButton, Typography } from '@mui/material';
import {
  KeyboardArrowUp,
  KeyboardArrowDown,
  ZoomIn,
  ZoomOut,
  PanToolAltOutlined,
} from '@mui/icons-material';

interface NavigationPlateProps {
  currentPage: number;
  totalPages: number;
  zoom: number;
  canGoPrev: boolean;
  canGoNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  isPanMode: boolean;
  onPanToggle: () => void;
}

export function NavigationPlate({
  currentPage,
  totalPages,
  zoom,
  canGoPrev,
  canGoNext,
  onPrev,
  onNext,
  onZoomIn,
  onZoomOut,
  isPanMode,
  onPanToggle,
}: NavigationPlateProps) {
  const iconButtonSx = {
    width: 28,
    height: 28,
    p: 0,
    borderRadius: 999,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    lineHeight: 0,
    color: 'rgba(255, 255, 255, 0.9)',
    '& .MuiSvgIcon-root': {
      fontSize: 18,
      display: 'block',
    },
    '&:hover': {
      backgroundColor: 'rgba(255, 255, 255, 0.16)',
    },
    '&.Mui-disabled': {
      color: 'rgba(255, 255, 255, 0.34)',
    },
  };

  return (
    <Box
      sx={{
        position: 'absolute',
        left: '50%',
        bottom: 30,
        transform: 'translateX(-50%)',
        zIndex: 30,
        display: 'flex',
        alignItems: 'center',
        gap: 0.25,
        minHeight: 44,
        px: 1.5,
        py: 0.5,
        borderRadius: 999,
        bgcolor: '#2F2B36',
        boxShadow: '0 8px 20px rgba(0, 0, 0, 0.28)',
      }}
    >
      <Typography
        sx={{
          color: 'rgba(255,255,255,0.92)',
          fontSize: 13,
          fontWeight: 500,
          mr: 0.15,
          lineHeight: 1,
        }}
      >
        Page:
      </Typography>
      <IconButton size="small" onClick={onPrev} disabled={!canGoPrev} sx={iconButtonSx}>
        <KeyboardArrowUp fontSize="small" />
      </IconButton>
      <Typography
        sx={{
          color: 'rgba(255,255,255,0.94)',
          minWidth: 44,
          textAlign: 'center',
          fontSize: 14,
          fontWeight: 500,
          lineHeight: 1,
        }}
      >
        {currentPage}/{totalPages}
      </Typography>
      <IconButton size="small" onClick={onNext} disabled={!canGoNext} sx={iconButtonSx}>
        <KeyboardArrowDown fontSize="small" />
      </IconButton>

      <Box sx={{ width: 1, height: 18, mx: 0.5, bgcolor: 'rgba(255,255,255,0.18)' }} />

      <IconButton
        size="small"
        onClick={onZoomIn}
        sx={{ ...iconButtonSx, '& .MuiSvgIcon-root': { fontSize: 21, display: 'block' } }}
      >
        <ZoomIn fontSize="small" />
      </IconButton>
      <Typography
        sx={{
          color: 'rgba(255,255,255,0.75)',
          minWidth: 38,
          textAlign: 'center',
          fontSize: 12,
          fontWeight: 500,
          lineHeight: 1,
        }}
      >
        {zoom}%
      </Typography>
      <IconButton
        size="small"
        onClick={onZoomOut}
        sx={{ ...iconButtonSx, '& .MuiSvgIcon-root': { fontSize: 21, display: 'block' } }}
      >
        <ZoomOut fontSize="small" />
      </IconButton>

      <Box sx={{ width: 1, height: 18, mx: 0.5, bgcolor: 'rgba(255,255,255,0.18)' }} />

      <IconButton
        size="small"
        onClick={onPanToggle}
        sx={{
          ...iconButtonSx,
          bgcolor: isPanMode ? 'rgba(255, 255, 255, 0.22)' : 'transparent',
          color: isPanMode ? '#FFFFFF' : 'rgba(255, 255, 255, 0.9)',
          '& .MuiSvgIcon-root': {
            fontSize: 20,
            display: 'block',
            transform: 'translateX(0.5px)',
          },
        }}
      >
        <PanToolAltOutlined fontSize="small" />
      </IconButton>
    </Box>
  );
}
