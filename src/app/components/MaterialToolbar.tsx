import { useState, useRef } from 'react';
import {
  AppBar,
  Toolbar,
  IconButton,
  Divider,
  Tooltip,
  Box,
  Menu,
  MenuItem,
  ListItemIcon,
  ListItemText,
  ButtonGroup,
} from '@mui/material';
import {
  Undo,
  Redo,
  TextFields,
  Draw,
  Create,
  Highlight,
  FormatColorText,
  Image,
  Link,
  Note,
  Description,
  Download,
  Print,
  Search,
  ArrowDropDown,
  ArrowForward,
  CropSquare,
  Circle,
  Pentagon,
} from '@mui/icons-material';

function ThumbnailIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 -960 960 960"
      width="24"
      height="24"
      fill="currentColor"
      aria-hidden="true"
      style={{ display: 'block' }}
    >
      <path d="M160-160q-33 0-56.5-23.5T80-240v-480q0-33 23.5-56.5T160-800h640q33 0 56.5 23.5T880-720v480q0 33-23.5 56.5T800-160H160Zm240-80h400v-480H400v480Zm-80 0v-480H160v480h160Zm-160 0v-480 480Zm160 0h80-80Zm0-480h80-80Z" />
    </svg>
  );
}

function SignIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 -960 960 960"
      width="24"
      height="24"
      fill="currentColor"
      aria-hidden="true"
      style={{ display: 'block' }}
    >
      <path d="M563-491q73-54 114-118.5T718-738q0-32-10.5-47T679-800q-47 0-83 79.5T560-541q0 14 .5 26.5T563-491ZM120-120v-80h80v80h-80Zm160 0v-80h80v80h-80Zm160 0v-80h80v80h-80Zm160 0v-80h80v80h-80Zm160 0v-80h80v80h-80ZM136-280l-56-56 64-64-64-64 56-56 64 64 64-64 56 56-64 64 64 64-56 56-64-64-64 64Zm482-40q-30 0-55-11.5T520-369q-25 14-51.5 25T414-322l-28-75q28-10 53.5-21.5T489-443q-5-22-7.5-48t-2.5-56q0-144 57-238.5T679-880q52 0 85 38.5T797-734q0 86-54.5 170T591-413q7 7 14.5 10.5T621-399q26 0 60.5-33t62.5-87l73 34q-7 17-11 41t1 42q10-5 23.5-17t27.5-30l63 49q-26 36-60 58t-63 22q-21 0-37.5-12.5T733-371q-28 25-57 38t-58 13Z" />
    </svg>
  );
}

function EditTextIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 -960 960 960"
      width="24"
      height="24"
      fill="currentColor"
      aria-hidden="true"
      style={{ display: 'block' }}
    >
      <path d="M560-80v-123l221-220q9-9 20-13t22-4q12 0 23 4.5t20 13.5l37 37q8 9 12.5 20t4.5 22q0 11-4 22.5T903-300L683-80H560Zm300-263-37-37 37 37ZM620-140h38l121-122-18-19-19-18-122 121v38ZM240-80q-33 0-56.5-23.5T160-160v-640q0-33 23.5-56.5T240-880h320l240 240v120h-80v-80H520v-200H240v640h240v80H240Zm280-400Zm241 199-19-18 37 37-18-19Z" />
    </svg>
  );
}

function LineIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      aria-hidden="true"
      style={{ display: 'block' }}
    >
      <path
        d="M5 19L19 5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function EraserIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 20 17"
      width="20"
      height="17"
      fill="currentColor"
      aria-hidden="true"
      style={{ display: 'block' }}
    >
      <path d="M15.2128 15H19.9628V17H13.2128L15.2128 15ZM2.71277 17L0.587766 14.875C0.204433 14.4917 0.00859929 14.0167 0.000265957 13.45C-0.00806738 12.8833 0.179433 12.4 0.562766 12L11.5628 0.6C11.9461 0.2 12.4169 0 12.9753 0C13.5336 0 14.0044 0.191667 14.3878 0.575L19.3628 5.55C19.7461 5.93333 19.9378 6.40833 19.9378 6.975C19.9378 7.54167 19.7461 8.01667 19.3628 8.4L10.9628 17H2.71277Z" />
    </svg>
  );
}

function StampIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 640 640"
      width="24"
      height="24"
      fill="currentColor"
      aria-hidden="true"
      style={{ display: 'block' }}
    >
      <path d="M376 265.8C376 248.4 385.2 232.6 395.9 218.8C408.5 202.6 416 182.2 416 160C416 107 373 64 320 64C267 64 224 107 224 160C224 182.1 231.5 202.5 244.1 218.8C254.8 232.6 264 248.4 264 265.8C264 295.7 239.7 320 209.8 320L176 320C114.1 320 64 370.1 64 432C64 458.5 85.5 480 112 480L528 480C554.5 480 576 458.5 576 432C576 370.1 525.9 320 464 320L430.2 320C400.3 320 376 295.7 376 265.8zM120 528C106.7 528 96 538.7 96 552C96 565.3 106.7 576 120 576L520 576C533.3 576 544 565.3 544 552C544 538.7 533.3 528 520 528L120 528z" />
    </svg>
  );
}

interface MaterialToolbarProps {
  activeTool?: string | null;
  onToolChange?: (tool: string | null) => void;
  onThumbnailClick?: () => void;
  onUndo?: () => void;
  onRedo?: () => void;
  onDownload?: () => void;
}

export function MaterialToolbar({
  activeTool = null,
  onToolChange,
  onThumbnailClick,
  onUndo,
  onRedo,
  onDownload,
}: MaterialToolbarProps) {
  const [lineMenuAnchor, setLineMenuAnchor] = useState<null | HTMLElement>(null);
  const [selectedLineType, setSelectedLineType] = useState<string>('line');
  const lineButtonRef = useRef<HTMLDivElement>(null);

  const handleToolClick = (tool: string) => {
    if (tool === 'thumbnails') {
      if (onThumbnailClick) {
        onThumbnailClick();
      }
      return;
    }

    if (tool === 'undo' || tool === 'redo' || tool === 'download') {
      if (tool === 'undo') {
        onUndo?.();
      } else if (tool === 'download') {
        onDownload?.();
      } else {
        onRedo?.();
      }
      return;
    }

    const newTool = activeTool === tool ? null : tool;
    console.log(`Activated tool: ${newTool}`);
    if (onToolChange) {
      onToolChange(newTool);
    }
  };

  const handleLineMenuOpen = (event: React.MouseEvent<HTMLElement>) => {
    event.stopPropagation();
    setLineMenuAnchor(lineButtonRef.current);
  };

  const handleLineMenuClose = () => {
    setLineMenuAnchor(null);
  };

  const handleLineTypeSelect = (type: string) => {
    setSelectedLineType(type);
    console.log(`Selected line type: ${type}`);
    if (onToolChange) {
      onToolChange(type);
    }
    handleLineMenuClose();
  };

  const lineShapes = [
    { id: 'line', icon: LineIcon, label: 'Line' },
    { id: 'arrow', icon: ArrowForward, label: 'Arrow' },
    { id: 'box', icon: CropSquare, label: 'Box' },
    { id: 'circle', icon: Circle, label: 'Circle' },
    { id: 'polygon', icon: Pentagon, label: 'Polygon' },
  ];

  const getCurrentLineIcon = () => {
    return lineShapes.find(shape => shape.id === selectedLineType)?.icon || LineIcon;
  };

  const tools = [
    { id: 'thumbnails', icon: ThumbnailIcon, label: 'Thumbnails' },
    { id: 'undo', icon: Undo, label: 'Undo' },
    { id: 'redo', icon: Redo, label: 'Redo' },
    { id: 'add-text', icon: TextFields, label: 'Add text' },
    { id: 'edit-text', icon: EditTextIcon, label: 'Edit text' },
    { id: 'sign', icon: SignIcon, label: 'Sign' },
    { id: 'line', icon: getCurrentLineIcon(), label: lineShapes.find(s => s.id === selectedLineType)?.label || 'Line', hasDropdown: true },
    { id: 'draw', icon: Draw, label: 'Draw' },
    { id: 'eraser', icon: EraserIcon, label: 'Eraser' },
    { id: 'highlight', icon: Highlight, label: 'Highlight' },
    { id: 'text-highlight', icon: FormatColorText, label: 'Text highlight' },
    { id: 'image', icon: Image, label: 'Image' },
    { id: 'stamp', icon: StampIcon, label: 'Stamp' },
    { id: 'link', icon: Link, label: 'Link' },
    { id: 'note', icon: Note, label: 'Note' },
  ];

  const rightTools = [
    { id: 'manage-pages', icon: Description, label: 'Manage pages' },
    { id: 'download', icon: Download, label: 'Download' },
    { id: 'print', icon: Print, label: 'Print' },
    { id: 'search', icon: Search, label: 'Search' },
  ];

  return (
    <AppBar
      position="static"
      elevation={0}
      sx={{
        bgcolor: 'background.paper',
        color: 'text.primary',
        borderBottom: '1px solid',
        borderColor: 'divider',
      }}
    >
      <Toolbar
        variant="dense"
        sx={{
          minHeight: 64,
          px: 2,
          gap: 0.5,
        }}
      >
        {tools.map((tool, index) => (
          <Box key={tool.id} sx={{ display: 'flex', alignItems: 'center' }}>
            {tool.hasDropdown ? (
              <Box ref={lineButtonRef}>
                <ButtonGroup
                  variant="text"
                  sx={{
                    bgcolor: lineShapes.some(s => s.id === activeTool) ? 'action.selected' : 'transparent',
                    borderRadius: 2,
                    '& .MuiButtonGroup-grouped': {
                      border: 'none',
                    },
                  }}
                >
                  <Tooltip title={tool.label} arrow>
                    <IconButton
                      onClick={() => handleToolClick(selectedLineType)}
                      sx={{
                        color: lineShapes.some(s => s.id === activeTool) ? 'primary.main' : 'text.secondary',
                        borderRadius: '8px 0 0 8px',
                        '&:hover': {
                          bgcolor: 'action.hover',
                        },
                        transition: 'all 0.2s',
                      }}
                      size="medium"
                    >
                      <tool.icon />
                    </IconButton>
                  </Tooltip>
                  <IconButton
                    onClick={handleLineMenuOpen}
                    size="small"
                    sx={{
                      color: lineShapes.some(s => s.id === activeTool) ? 'primary.main' : 'text.secondary',
                      borderRadius: '0 8px 8px 0',
                      px: 0.5,
                      '&:hover': {
                        bgcolor: 'action.hover',
                      },
                      transition: 'all 0.2s',
                    }}
                  >
                    <ArrowDropDown fontSize="small" />
                  </IconButton>
                </ButtonGroup>
              </Box>
            ) : (
              <Tooltip title={tool.label} arrow>
                <IconButton
                  onClick={() => handleToolClick(tool.id)}
                  sx={{
                    color: activeTool === tool.id ? 'primary.main' : 'text.secondary',
                    bgcolor: activeTool === tool.id ? 'action.selected' : 'transparent',
                    borderRadius: 2,
                    '&:hover': {
                      bgcolor: 'action.hover',
                    },
                    transition: 'all 0.2s',
                  }}
                  size="medium"
                >
                  <tool.icon />
                </IconButton>
              </Tooltip>
            )}
            {(index === 2 || index === 4 || index === 5 || index === 8 ||
              index === 10) && (
              <Divider
                orientation="vertical"
                flexItem
                sx={{
                  mx: 1,
                  height: 32,
                  alignSelf: 'center',
                  bgcolor: 'divider',
                }}
              />
            )}
          </Box>
        ))}

        <Box sx={{ flexGrow: 1 }} />

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          {rightTools.map((tool, index) => (
            <Box key={tool.id} sx={{ display: 'flex', alignItems: 'center' }}>
              <Tooltip title={tool.label} arrow>
                <IconButton
                  onClick={() => handleToolClick(tool.id)}
                  sx={{
                    color: activeTool === tool.id ? 'primary.main' : 'text.secondary',
                    bgcolor: activeTool === tool.id ? 'action.selected' : 'transparent',
                    borderRadius: 2,
                    '&:hover': {
                      bgcolor: 'action.hover',
                    },
                    transition: 'all 0.2s',
                  }}
                  size="medium"
                >
                  <tool.icon />
                </IconButton>
              </Tooltip>
              {index === 2 && (
                <Divider
                  orientation="vertical"
                  flexItem
                  sx={{
                    mx: 1,
                    height: 32,
                    alignSelf: 'center',
                    bgcolor: 'divider',
                  }}
                />
              )}
            </Box>
          ))}
        </Box>

        <Menu
          anchorEl={lineMenuAnchor}
          open={Boolean(lineMenuAnchor)}
          onClose={handleLineMenuClose}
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
                mt: 1,
                borderRadius: 2,
                minWidth: 180,
              },
            },
          }}
        >
          {lineShapes.map((shape) => (
            <MenuItem
              key={shape.id}
              onClick={() => handleLineTypeSelect(shape.id)}
              selected={selectedLineType === shape.id}
              sx={{
                py: 1.5,
                px: 2,
              }}
            >
              <ListItemIcon>
                <shape.icon fontSize="small" />
              </ListItemIcon>
              <ListItemText>{shape.label}</ListItemText>
            </MenuItem>
          ))}
        </Menu>
      </Toolbar>
    </AppBar>
  );
}
