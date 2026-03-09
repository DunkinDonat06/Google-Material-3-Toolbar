import { useEffect, useRef, useState } from 'react';
import {
  Dialog,
  Box,
  Typography,
  IconButton,
  Button,
  TextField,
} from '@mui/material';
import { Close, OpenInFull, TextFields, Upload, Draw } from '@mui/icons-material';

export interface SignaturePlacementAsset {
  src: string;
  width: number;
  height: number;
}

interface SignModalProps {
  open: boolean;
  onClose: () => void;
  onComplete: (asset: SignaturePlacementAsset) => void;
}

type SignMode = 'draw' | 'type' | 'upload';
type SignaturePoint = { x: number; y: number; time: number };

export function SignModal({ open, onClose, onComplete }: SignModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const drawingRef = useRef(false);
  const pointsRef = useRef<SignaturePoint[]>([]);
  const lastVelocityRef = useRef(0);
  const lastWidthRef = useRef(2.6);
  const [mode, setMode] = useState<SignMode>('draw');
  const [typedSignature, setTypedSignature] = useState('');
  const [uploadedSignature, setUploadedSignature] = useState<string | null>(null);
  const [hasDrawnSignature, setHasDrawnSignature] = useState(false);
  const minStrokeWidth = 1.2;
  const maxStrokeWidth = 3.8;
  const controlButtonSx = {
    borderColor: '#DADCE0',
    color: '#5F6368',
    '& .MuiSvgIcon-root': {
      color: '#5F6368',
    },
    '&:hover': {
      borderColor: '#BDC1C6',
      backgroundColor: '#F8F9FA',
    },
  } as const;

  const setupCanvas = () => {
    if (!canvasRef.current || !canvasWrapRef.current) {
      return;
    }
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return;
    }

    const dpr = window.devicePixelRatio || 1;
    const width = Math.max(320, Math.floor(canvasWrapRef.current.clientWidth));
    const height = 220;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    pointsRef.current = [];
    lastVelocityRef.current = 0;
    lastWidthRef.current = 2.6;
    setHasDrawnSignature(false);
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#202124';
  };

  useEffect(() => {
    if (!open || mode !== 'draw') {
      return;
    }
    const raf1 = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        setupCanvas();
      });
    });
    if (!canvasWrapRef.current) {
      return () => {
        window.cancelAnimationFrame(raf1);
      };
    }
    const observer = new ResizeObserver(() => {
      setupCanvas();
    });
    observer.observe(canvasWrapRef.current);
    return () => {
      window.cancelAnimationFrame(raf1);
      observer.disconnect();
    };
  }, [open, mode]);

  const pointFromEvent = (event: React.PointerEvent<HTMLCanvasElement>): SignaturePoint => {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
      time: Date.now(),
    };
  };

  const velocityFrom = (start: SignaturePoint, end: SignaturePoint) => {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    const elapsed = Math.max(end.time - start.time, 1);
    return distance / elapsed;
  };

  const strokeWidthFromVelocity = (velocity: number) => {
    const width = maxStrokeWidth / (velocity + 1);
    return Math.max(minStrokeWidth, Math.min(maxStrokeWidth, width));
  };

  const midpoint = (start: SignaturePoint, end: SignaturePoint): SignaturePoint => ({
    x: (start.x + end.x) / 2,
    y: (start.y + end.y) / 2,
    time: (start.time + end.time) / 2,
  });

  const drawDot = (point: SignaturePoint, size: number) => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) {
      return;
    }
    ctx.beginPath();
    ctx.arc(point.x, point.y, size / 2, 0, Math.PI * 2, false);
    ctx.fillStyle = '#202124';
    ctx.fill();
  };

  const drawCurve = (
    start: SignaturePoint,
    control: SignaturePoint,
    end: SignaturePoint,
    startWidth: number,
    endWidth: number,
  ) => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) {
      return;
    }

    const widthDelta = endWidth - startWidth;
    const steps = Math.max(12, Math.floor(
      Math.sqrt((end.x - start.x) ** 2 + (end.y - start.y) ** 2) * 1.5,
    ));

    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      const oneMinusT = 1 - t;
      const x = (oneMinusT * oneMinusT * start.x) + (2 * oneMinusT * t * control.x) + (t * t * end.x);
      const y = (oneMinusT * oneMinusT * start.y) + (2 * oneMinusT * t * control.y) + (t * t * end.y);
      const width = startWidth + (t * widthDelta);

      ctx.beginPath();
      ctx.arc(x, y, width / 2, 0, Math.PI * 2, false);
      ctx.fillStyle = '#202124';
      ctx.fill();
    }
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) {
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    drawingRef.current = true;
    pointsRef.current = [];
    lastVelocityRef.current = 0;
    lastWidthRef.current = 2.6;
    const point = pointFromEvent(event);
    pointsRef.current.push(point);
    setHasDrawnSignature(true);
    drawDot(point, lastWidthRef.current);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) {
      return;
    }

    const point = pointFromEvent(event);
    pointsRef.current.push(point);

    if (pointsRef.current.length < 3) {
      return;
    }

    const p0 = pointsRef.current[pointsRef.current.length - 3];
    const p1 = pointsRef.current[pointsRef.current.length - 2];
    const p2 = pointsRef.current[pointsRef.current.length - 1];

    const start = midpoint(p0, p1);
    const end = midpoint(p1, p2);
    const velocity = velocityFrom(p1, p2);
    const filteredVelocity = (0.7 * velocity) + (0.3 * lastVelocityRef.current);
    const newWidth = strokeWidthFromVelocity(filteredVelocity);

    drawCurve(start, p1, end, lastWidthRef.current, newWidth);
    lastVelocityRef.current = filteredVelocity;
    lastWidthRef.current = newWidth;
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLCanvasElement>) => {
    drawingRef.current = false;
    if (pointsRef.current.length === 1) {
      drawDot(pointsRef.current[0], lastWidthRef.current);
    }
    pointsRef.current = [];
    event.currentTarget.releasePointerCapture(event.pointerId);
  };

  const handleClear = () => {
    if (mode === 'type') {
      setTypedSignature('');
      return;
    }
    if (mode === 'upload') {
      setUploadedSignature(null);
      return;
    }
    setupCanvas();
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setUploadedSignature(typeof reader.result === 'string' ? reader.result : null);
    };
    reader.readAsDataURL(file);
  };

  const isReadyToInsert = (
    (mode === 'draw' && hasDrawnSignature)
    || (mode === 'type' && typedSignature.trim().length > 0)
    || (mode === 'upload' && Boolean(uploadedSignature))
  );

  const cropCanvasToContent = (sourceCanvas: HTMLCanvasElement) => {
    const ctx = sourceCanvas.getContext('2d');
    if (!ctx) {
      return null;
    }
    const { width, height } = sourceCanvas;
    const imageData = ctx.getImageData(0, 0, width, height).data;
    let minX = width;
    let minY = height;
    let maxX = -1;
    let maxY = -1;

    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const alpha = imageData[((y * width) + x) * 4 + 3];
        if (alpha === 0) {
          continue;
        }
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      }
    }

    if (maxX < minX || maxY < minY) {
      return null;
    }

    const padding = 12;
    const cropX = Math.max(0, minX - padding);
    const cropY = Math.max(0, minY - padding);
    const cropWidth = Math.min(width - cropX, (maxX - minX) + (padding * 2));
    const cropHeight = Math.min(height - cropY, (maxY - minY) + (padding * 2));
    const output = document.createElement('canvas');
    output.width = cropWidth;
    output.height = cropHeight;
    const outputCtx = output.getContext('2d');
    if (!outputCtx) {
      return null;
    }
    outputCtx.drawImage(sourceCanvas, cropX, cropY, cropWidth, cropHeight, 0, 0, cropWidth, cropHeight);
    return output;
  };

  const buildTypedSignatureAsset = () => {
    const text = typedSignature.trim();
    if (!text) {
      return null;
    }

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return null;
    }

    const fontSize = 72;
    const fontFamily = '"Segoe Script", "Brush Script MT", cursive';
    ctx.font = `${fontSize}px ${fontFamily}`;
    const metrics = ctx.measureText(text);
    const width = Math.max(220, Math.ceil(metrics.width + 48));
    const height = 120;
    canvas.width = width;
    canvas.height = height;

    const drawCtx = canvas.getContext('2d');
    if (!drawCtx) {
      return null;
    }
    drawCtx.clearRect(0, 0, width, height);
    drawCtx.font = `${fontSize}px ${fontFamily}`;
    drawCtx.fillStyle = '#202124';
    drawCtx.textBaseline = 'middle';
    drawCtx.fillText(text, 24, height / 2);

    const cropped = cropCanvasToContent(canvas) ?? canvas;
    return {
      src: cropped.toDataURL('image/png'),
      width: cropped.width,
      height: cropped.height,
    };
  };

  const buildDrawSignatureAsset = () => {
    if (!canvasRef.current || !hasDrawnSignature) {
      return null;
    }

    const cropped = cropCanvasToContent(canvasRef.current);
    if (!cropped) {
      return null;
    }

    return {
      src: cropped.toDataURL('image/png'),
      width: cropped.width,
      height: cropped.height,
    };
  };

  const buildUploadedSignatureAsset = async () => {
    if (!uploadedSignature) {
      return null;
    }

    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const nextImage = new window.Image();
      nextImage.onload = () => resolve(nextImage);
      nextImage.onerror = () => reject(new Error('Failed to load signature image'));
      nextImage.src = uploadedSignature;
    });

    return {
      src: uploadedSignature,
      width: image.naturalWidth || 320,
      height: image.naturalHeight || 120,
    };
  };

  const handleComplete = async () => {
    let asset: SignaturePlacementAsset | null = null;

    if (mode === 'draw') {
      asset = buildDrawSignatureAsset();
    } else if (mode === 'type') {
      asset = buildTypedSignatureAsset();
    } else if (mode === 'upload') {
      asset = await buildUploadedSignatureAsset();
    }

    if (!asset) {
      return;
    }

    onComplete(asset);
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth={false}
      slotProps={{
        paper: {
          sx: {
            width: 760,
            borderRadius: 1.5,
            p: 3,
          },
        },
      }}
    >
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', mb: 2 }}>
        <Typography variant="h5" sx={{ fontWeight: 500, color: '#202124' }}>
          Signature
        </Typography>
        <Box sx={{ display: 'flex', gap: 0.5 }}>
          <IconButton size="small">
            <OpenInFull fontSize="small" />
          </IconButton>
          <IconButton size="small" onClick={onClose}>
            <Close fontSize="small" />
          </IconButton>
        </Box>
      </Box>

      <Box sx={{ display: 'flex', justifyContent: 'end', gap: 1, mb: 2 }}>
        <Button
          variant={mode === 'type' ? 'contained' : 'outlined'}
          size="small"
          startIcon={<TextFields fontSize="small" />}
          onClick={() => setMode('type')}
          sx={{
            ...controlButtonSx,
            ...(mode === 'type'
              ? {
                  backgroundColor: 'rgba(103, 80, 164, 0.14)',
                  color: '#6750A4',
                  '& .MuiSvgIcon-root': { color: '#6750A4' },
                  '&:hover': { backgroundColor: 'rgba(103, 80, 164, 0.2)' },
                }
              : {}),
          }}
        >
          TYPE
        </Button>
        <Button
          variant={mode === 'upload' ? 'contained' : 'outlined'}
          size="small"
          startIcon={<Upload fontSize="small" />}
          onClick={() => {
            setMode('upload');
            fileInputRef.current?.click();
          }}
          sx={{
            ...controlButtonSx,
            ...(mode === 'upload'
              ? {
                  backgroundColor: 'rgba(103, 80, 164, 0.14)',
                  color: '#6750A4',
                  '& .MuiSvgIcon-root': { color: '#6750A4' },
                  '&:hover': { backgroundColor: 'rgba(103, 80, 164, 0.2)' },
                }
              : {}),
          }}
        >
          UPLOAD
        </Button>
        <Button
          variant={mode === 'draw' ? 'contained' : 'outlined'}
          size="small"
          startIcon={<Draw fontSize="small" />}
          onClick={() => setMode('draw')}
          sx={{
            ...controlButtonSx,
            ...(mode === 'draw'
              ? {
                  backgroundColor: 'rgba(103, 80, 164, 0.14)',
                  color: '#6750A4',
                  '& .MuiSvgIcon-root': { color: '#6750A4' },
                  '&:hover': { backgroundColor: 'rgba(103, 80, 164, 0.2)' },
                }
              : {}),
          }}
        >
          DRAW
        </Button>
        <Button variant="outlined" size="small" onClick={handleClear} sx={controlButtonSx}>
          REDRAW
        </Button>
      </Box>

      <Box
        ref={canvasWrapRef}
        sx={{
          border: '1px solid',
          borderColor: 'divider',
          borderRadius: 1,
          mb: 3,
          mx: 'auto',
          width: '100%',
          maxWidth: 640,
          minHeight: 220,
          overflow: 'hidden',
          bgcolor: '#fff',
          p: mode === 'type' ? 2 : 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {mode === 'draw' && (
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{ touchAction: 'none', display: 'block', cursor: 'crosshair' }}
          />
        )}
        {mode === 'type' && (
          <Box sx={{ width: '100%', px: 2, py: 1 }}>
            <TextField
              fullWidth
              size="small"
              placeholder="Type your signature"
              value={typedSignature}
              onChange={(event) => setTypedSignature(event.target.value)}
              sx={{ mb: 2 }}
            />
            <Box
              sx={{
                minHeight: 120,
                border: '1px dashed',
                borderColor: 'divider',
                borderRadius: 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                px: 2,
              }}
            >
              <Typography
                sx={{
                  fontSize: 42,
                  lineHeight: 1,
                  color: '#202124',
                  fontFamily: '"Segoe Script", "Brush Script MT", cursive',
                }}
              >
                {typedSignature || 'Your signature'}
              </Typography>
            </Box>
          </Box>
        )}
        {mode === 'upload' && (
          <Box sx={{ width: '100%', height: '100%', minHeight: 220, display: 'flex', alignItems: 'center', justifyContent: 'center', p: 2 }}>
            {uploadedSignature ? (
              <Box
                component="img"
                src={uploadedSignature}
                alt="Uploaded signature"
                sx={{ maxWidth: '100%', maxHeight: 190, objectFit: 'contain' }}
              />
            ) : (
              <Button variant="outlined" onClick={() => fileInputRef.current?.click()}>
                Choose signature image
              </Button>
            )}
          </Box>
        )}
      </Box>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={handleFileSelect}
      />

      <Button
        variant="contained"
        sx={{
          width: '100%',
          py: 1.2,
          borderRadius: 1.25,
          fontWeight: 600,
          textTransform: 'uppercase',
          backgroundColor: '#6750A4',
          '&:hover': { backgroundColor: '#5A4395' },
        }}
        onClick={handleComplete}
        disabled={!isReadyToInsert}
      >
        Sign and complete
      </Button>
    </Dialog>
  );
}
