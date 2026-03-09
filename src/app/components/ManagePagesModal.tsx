import { useMemo, useState } from 'react';
import {
  Box,
  Button,
  Dialog,
  Divider,
  IconButton,
  Typography,
} from '@mui/material';
import {
  Add,
  ArrowBack,
  ArrowForward,
  ContentCopy,
  DeleteOutline,
  Description,
  FileOpen,
  IosShare,
  RotateLeft,
  RotateRight,
  Undo,
} from '@mui/icons-material';
import googleDriveIcon from '../assets/icons/google-drive.png';
import dropboxIcon from '../assets/icons/dropbox.png';

interface ManagePagesModalProps {
  open: boolean;
  onClose: () => void;
}

function getLineWidth(page: number, line: number) {
  return 45 + ((page * 17 + line * 11) % 45);
}

export function ManagePagesModal({ open, onClose }: ManagePagesModalProps) {
  const [pages, setPages] = useState<number[]>(Array.from({ length: 10 }, (_, i) => i + 1));
  const [selectedPages, setSelectedPages] = useState<number[]>([]);

  const sortedSelected = useMemo(() => [...selectedPages].sort((a, b) => a - b), [selectedPages]);
  const hasSelection = selectedPages.length > 0;

  const togglePage = (page: number) => {
    setSelectedPages((prev) => (
      prev.includes(page)
        ? prev.filter((item) => item !== page)
        : [...prev, page]
    ));
  };

  const addPage = () => {
    setPages((prev) => [...prev, (Math.max(...prev) || 0) + 1]);
  };

  const deleteSelectedPages = () => {
    if (!hasSelection) {
      return;
    }
    setPages((prev) => prev.filter((page) => !selectedPages.includes(page)));
    setSelectedPages([]);
  };

  const duplicateSelectedPages = () => {
    if (!hasSelection) {
      return;
    }
    setPages((prev) => {
      let nextId = (Math.max(...prev) || 0) + 1;
      const next: number[] = [];
      prev.forEach((page) => {
        next.push(page);
        if (selectedPages.includes(page)) {
          next.push(nextId);
          nextId += 1;
        }
      });
      return next;
    });
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth={false}
      PaperProps={{
        sx: {
          width: 'min(1400px, calc(100vw - 64px))',
          height: 'min(860px, calc(100vh - 96px))',
          borderRadius: 1.5,
          overflow: 'hidden',
        },
      }}
    >
      <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', bgcolor: 'background.paper' }}>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            flexWrap: 'nowrap',
            gap: 0.5,
            px: 1.5,
            py: 1,
            borderBottom: '1px solid',
            borderColor: 'divider',
            overflowX: 'auto',
            '& .MuiButton-root': {
              flexShrink: 0,
              minWidth: 'auto',
              textTransform: 'none',
              whiteSpace: 'nowrap',
              fontSize: 13,
              lineHeight: 1.2,
              px: 1,
              py: 0.5,
            },
          }}
        >
          <Button startIcon={<Add />} variant="text" onClick={addPage}>New Page</Button>
          <Button startIcon={<DeleteOutline />} variant="text" disabled={!hasSelection} onClick={deleteSelectedPages}>Delete Page</Button>
          <Button startIcon={<ContentCopy />} variant="text" disabled={!hasSelection} onClick={duplicateSelectedPages}>Duplicate</Button>
          <Button startIcon={<RotateLeft />} variant="text" disabled={!hasSelection}>Rotate Left</Button>
          <Button startIcon={<RotateRight />} variant="text" disabled={!hasSelection}>Rotate Right</Button>
          <Divider orientation="vertical" flexItem sx={{ mx: 0.5, flexShrink: 0 }} />
          <Button startIcon={<ArrowBack />} variant="text" disabled={!hasSelection}>Move Before</Button>
          <Button startIcon={<ArrowForward />} variant="text" disabled={!hasSelection}>Move After</Button>
          <Button startIcon={<FileOpen />} variant="text">Import Document</Button>
          <IconButton
            size="small"
            sx={{ flexShrink: 0 }}
            aria-label="Import from Google Drive"
          >
            <Box
              component="img"
              src={googleDriveIcon}
              alt=""
              sx={{ width: 20, height: 20, display: 'block', objectFit: 'contain' }}
            />
          </IconButton>
          <IconButton
            size="small"
            sx={{ flexShrink: 0 }}
            aria-label="Import from Dropbox"
          >
            <Box
              component="img"
              src={dropboxIcon}
              alt=""
              sx={{ width: 20, height: 20, display: 'block', objectFit: 'contain' }}
            />
          </IconButton>
          <Button startIcon={<IosShare />} variant="text" disabled={!hasSelection}>Extract Pages</Button>
          <Box sx={{ flexGrow: 1, minWidth: 12 }} />
          <Button startIcon={<Undo />} variant="text">Undo</Button>
        </Box>

        <Box sx={{ flex: 1, minHeight: 0, overflow: 'auto', p: 2 }}>
          <Box
            sx={{
              display: 'grid',
              gap: 2,
              gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
              alignContent: 'start',
            }}
          >
            {pages.map((page) => {
              const isSelected = selectedPages.includes(page);
              return (
                <Box
                  key={page}
                  role="button"
                  tabIndex={0}
                  onClick={() => togglePage(page)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      togglePage(page);
                    }
                  }}
                  sx={{
                    borderRadius: 2,
                    border: '1px solid',
                    borderColor: isSelected ? 'primary.main' : 'divider',
                    bgcolor: 'background.default',
                    p: 1.25,
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                    '&:hover': {
                      borderColor: 'primary.main',
                      boxShadow: 2,
                    },
                    '&:focus-visible': {
                      outline: '1px solid',
                      outlineColor: 'primary.main',
                      outlineOffset: 1,
                    },
                  }}
                >
                  <Box
                    sx={{
                      aspectRatio: '8.5 / 11',
                      bgcolor: 'white',
                      borderRadius: 1,
                      p: 1,
                      overflow: 'hidden',
                    }}
                  >
                    <Typography
                      variant="caption"
                      sx={{ color: 'text.secondary', fontWeight: 600, display: 'block', mb: 0.8 }}
                    >
                      Document Page {page}
                    </Typography>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                      {Array.from({ length: 12 }, (_, line) => (
                        <Box
                          key={line}
                          sx={{
                            width: `${getLineWidth(page, line)}%`,
                            height: 4,
                            borderRadius: 1,
                            bgcolor: line % 4 === 0 ? 'grey.300' : 'grey.200',
                          }}
                        />
                      ))}
                    </Box>
                  </Box>

                  <Box sx={{ position: 'relative', minHeight: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', mt: 1 }}>
                    <Typography
                      variant="body2"
                      sx={{
                        color: '#5F6368',
                        fontSize: '12px',
                        fontFamily: '"Google Sans Flex", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", sans-serif',
                        fontWeight: 500,
                      }}
                    >
                      Page {page}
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
                        setPages((prev) => prev.filter((item) => item !== page));
                        setSelectedPages((prev) => prev.filter((item) => item !== page));
                      }}
                    >
                      <DeleteOutline sx={{ fontSize: 20 }} />
                    </IconButton>
                  </Box>
                </Box>
              );
            })}
          </Box>
        </Box>

        <Divider />
        <Box sx={{ px: 2, py: 1.5, display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Button variant="outlined" onClick={onClose}>Cancel</Button>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'text.secondary' }}>
            <Description sx={{ fontSize: 18 }} />
            <Typography variant="body2" sx={{ whiteSpace: 'nowrap' }}>
              {sortedSelected.length} {sortedSelected.length === 1 ? 'Page' : 'Pages'} Selected
            </Typography>
          </Box>
          <Box sx={{ flexGrow: 1 }} />
          <Button
            variant="contained"
            disabled={!hasSelection}
            onClick={onClose}
            sx={{
              bgcolor: 'primary.main',
              '&:hover': { bgcolor: 'primary.dark' },
            }}
          >
            Save
          </Button>
        </Box>
      </Box>
    </Dialog>
  );
}
