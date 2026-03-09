import { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Typography,
  IconButton,
  Divider,
  CircularProgress,
} from '@mui/material';
import { Close, Add } from '@mui/icons-material';
import { GlobalWorkerOptions, getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import pdfWorkerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';

GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface ThumbnailPanelProps {
  isOpen: boolean;
  onClose: () => void;
  width?: number;
  pdfUrl?: string | null;
  currentPage?: number;
  onPageSelect?: (page: number) => void;
}

type ThumbnailItem = {
  page: number;
  src: string | null;
};

function TrashIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 -960 960 960"
      width="20"
      height="20"
      fill="currentColor"
      aria-hidden="true"
      style={{ display: 'block' }}
    >
      <path d="M280-120q-33 0-56.5-23.5T200-200v-520h-40v-80h200v-40h240v40h200v80h-40v520q0 33-23.5 56.5T680-120H280Zm400-600H280v520h400v-520ZM360-280h80v-360h-80v360Zm160 0h80v-360h-80v360ZM280-720v520-520Z" />
    </svg>
  );
}

export function ThumbnailPanel({
  isOpen,
  onClose,
  width = 280,
  pdfUrl = null,
  currentPage = 1,
  onPageSelect,
}: ThumbnailPanelProps) {
  const [thumbnails, setThumbnails] = useState<ThumbnailItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const previewTargetWidth = Math.max(220, Math.min(width - 44, 340));

  useEffect(() => {
    if (!isOpen || !pdfUrl) {
      setThumbnails([]);
      setIsLoading(false);
      return;
    }

    let disposed = false;
    const thumbnailUrls: string[] = [];
    setIsLoading(true);
    setThumbnails([]);

    const loadingTask = getDocument(pdfUrl);
    loadingTask.promise.then(async (pdfDocument) => {
      if (disposed) {
        await pdfDocument.destroy();
        return;
      }

      setThumbnails(Array.from({ length: pdfDocument.numPages }, (_, index) => ({
        page: index + 1,
        src: null,
      })));

      for (let pageNumber = 1; pageNumber <= pdfDocument.numPages; pageNumber += 1) {
        if (disposed) {
          break;
        }

        const page = await pdfDocument.getPage(pageNumber);
        const baseViewport = page.getViewport({ scale: 1 });
        const targetWidth = previewTargetWidth;
        const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
        const scale = (targetWidth / baseViewport.width) * dpr;
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d', { alpha: false });
        if (!context) {
          continue;
        }

        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        await page.render({
          canvasContext: context,
          viewport,
        }).promise;

        const src = canvas.toDataURL('image/png');
        thumbnailUrls.push(src);
        if (disposed) {
          continue;
        }

        setThumbnails((prev) => prev.map((item) => (
          item.page === pageNumber ? { ...item, src } : item
        )));
      }

      if (!disposed) {
        setIsLoading(false);
      }
      await pdfDocument.destroy();
    }).catch(() => {
      if (!disposed) {
        setThumbnails([]);
        setIsLoading(false);
      }
    });

    return () => {
      disposed = true;
      loadingTask.destroy();
      thumbnailUrls.length = 0;
    };
  }, [isOpen, pdfUrl, previewTargetWidth]);

  const items = useMemo(() => thumbnails, [thumbnails]);

  if (!isOpen) {
    return null;
  }

  return (
    <Box
      sx={{
        position: 'relative',
        width,
        bgcolor: 'background.paper',
        borderRight: '1px solid',
        borderColor: 'divider',
        display: 'flex',
        flexDirection: 'column',
        flexShrink: 0,
        height: '100%',
      }}
    >
      <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
        <Box
          sx={{
            p: 2,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Typography variant="h6" sx={{ fontWeight: 500 }}>
            Pages
          </Typography>
          <IconButton onClick={onClose} size="small">
            <Close />
          </IconButton>
        </Box>

        <Divider />

        <Box
          sx={{
            flex: 1,
            overflowY: 'auto',
            p: 2,
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))',
            gap: 1.5,
            alignContent: 'start',
            scrollbarWidth: 'thin',
            scrollbarColor: '#8A8F98 transparent',
            '&::-webkit-scrollbar': {
              width: 10,
            },
            '&::-webkit-scrollbar-track': {
              backgroundColor: 'transparent',
            },
            '&::-webkit-scrollbar-thumb': {
              backgroundColor: '#8A8F98',
              borderRadius: '999px',
              border: '2px solid #FFFBFE',
            },
            '&::-webkit-scrollbar-thumb:hover': {
              backgroundColor: '#6F747C',
            },
          }}
        >
          {items.map((page) => (
            <Box
              key={page.page}
              onClick={() => onPageSelect?.(page.page)}
              sx={{
                position: 'relative',
                cursor: 'pointer',
                border: '1px solid',
                borderColor: currentPage === page.page ? 'primary.main' : 'divider',
                borderRadius: 2,
                p: 1.25,
                transition: 'all 0.2s',
                bgcolor: 'background.default',
                width: '100%',
                '&:hover': {
                  borderColor: 'primary.main',
                  boxShadow: 2,
                },
              }}
            >
              <Box
                sx={{
                  aspectRatio: '8.5 / 11',
                  bgcolor: '#FFFFFF',
                  position: 'relative',
                  borderRadius: 1,
                  overflow: 'hidden',
                  mb: 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {page.src ? (
                  <Box
                    component="img"
                    src={page.src}
                    alt={`Page ${page.page}`}
                    sx={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'contain',
                      display: 'block',
                      userSelect: 'none',
                      pointerEvents: 'none',
                      imageRendering: 'auto',
                    }}
                  />
                ) : (
                  <CircularProgress size={18} />
                )}
              </Box>

              <Box
                sx={{
                  position: 'relative',
                  minHeight: 24,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Typography
                  variant="body2"
                  sx={{
                    color: '#5F6368',
                    fontSize: '12px',
                    fontFamily: '"Google Sans Flex", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", sans-serif',
                    fontWeight: 500,
                  }}
                >
                  Page {page.page}
                </Typography>
                <IconButton
                  size="small"
                  sx={{
                    position: 'absolute',
                    right: 0,
                    width: 26,
                    height: 26,
                    color: 'text.secondary',
                    borderRadius: 1,
                    '&:hover': {
                      bgcolor: 'rgba(211, 47, 47, 0.08)',
                      color: '#B3261E',
                    },
                  }}
                  onClick={(event) => {
                    event.stopPropagation();
                    console.log(`Delete page ${page.page}`);
                  }}
                >
                  <TrashIcon />
                </IconButton>
              </Box>
            </Box>
          ))}

          {!pdfUrl && (
            <Box
              sx={{
                aspectRatio: '8.5 / 11',
                width: '100%',
                border: '1px dashed',
                borderColor: 'divider',
                borderRadius: 2,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                Upload PDF
              </Typography>
            </Box>
          )}

          <Box
            onClick={() => console.log('Add new page')}
            sx={{
              aspectRatio: '8.5 / 11',
              width: '100%',
              border: '1px dashed',
              borderColor: 'divider',
              borderRadius: 2,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              transition: 'all 0.2s',
              '&:hover': {
                borderColor: 'primary.main',
                bgcolor: 'action.hover',
              },
            }}
          >
            <Add sx={{ fontSize: 48, color: 'text.secondary', mb: 1 }} />
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              Add Page
            </Typography>
          </Box>
        </Box>
      </Box>

      {isLoading && !items.length && (
        <Box
          sx={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
          }}
        >
          <CircularProgress size={24} />
        </Box>
      )}
    </Box>
  );
}
