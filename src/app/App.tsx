import { useEffect, useRef, useState } from 'react';
import { MaterialToolbar } from './components/MaterialToolbar';
import { TextToolbar } from './components/TextToolbar';
import { DrawToolbar } from './components/DrawToolbar';
import { EraserToolbar } from './components/EraserToolbar';
import { TextHighlightToolbar } from './components/TextHighlightToolbar';
import { SignModal } from './components/SignModal';
import { ThumbnailPanel } from './components/ThumbnailPanel';
import { ManagePagesModal } from './components/ManagePagesModal';
import { SearchToolbar } from './components/SearchToolbar';
import { NavigationPlate } from './components/NavigationPlate';
import { PdfCanvasViewer } from './components/PdfCanvasViewer';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import type { SignaturePlacementAsset } from './components/SignModal';

const mockPages = [
  {
    page: 1,
    text: 'Material 3 toolbar demo document. Use search to find words like signature, page, color, and annotation.',
  },
  {
    page: 2,
    text: 'Search should work fast and keep UI stable. Manage pages, duplicate page, and rotate page are available.',
  },
  {
    page: 3,
    text: 'Signature mode supports draw, type, and upload. Toolbar includes print, search, and thumbnail tools.',
  },
];

type SearchResult = {
  id: string;
  page: number;
  start: number;
  end: number;
};

const theme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: '#6750A4',
    },
    secondary: {
      main: '#625B71',
    },
    background: {
      default: '#FFFBFE',
      paper: '#FFFBFE',
    },
  },
  shape: {
    borderRadius: 12,
  },
  typography: {
    fontFamily: '"Roboto", "Helvetica", "Arial", sans-serif',
  },
});

export default function App() {
  const [viewerCommand, setViewerCommand] = useState<{ type: 'undo' | 'redo' | 'download'; nonce: number } | null>(null);
  const [activeTool, setActiveTool] = useState<string | null>(null);
  const [isThumbnailPanelOpen, setIsThumbnailPanelOpen] = useState(false);
  const [thumbnailWidth, setThumbnailWidth] = useState(280);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentResultIndex, setCurrentResultIndex] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [pdfPageCount, setPdfPageCount] = useState(1);
  const [zoom, setZoom] = useState(100);
  const [isPanMode, setIsPanMode] = useState(false);
  const [drawHighlightColor, setDrawHighlightColor] = useState('#FFFF00');
  const [drawHighlightOpacity, setDrawHighlightOpacity] = useState(100);
  const [drawHighlightSize, setDrawHighlightSize] = useState(4);
  const [eraserSize, setEraserSize] = useState(12);
  const [textInsertColor, setTextInsertColor] = useState('#000000');
  const [textInsertFontSize, setTextInsertFontSize] = useState(18);
  const [textHighlightColor, setTextHighlightColor] = useState('#FFFF00');
  const [uploadedPdf, setUploadedPdf] = useState<File | null>(null);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [isSignModalOpen, setIsSignModalOpen] = useState(false);
  const [signatureAsset, setSignatureAsset] = useState<SignaturePlacementAsset | null>(null);
  const [signaturePlacementRequest, setSignaturePlacementRequest] = useState<number>(0);
  const isResizingRef = useRef(false);
  const startXRef = useRef(0);
  const startWidthRef = useRef(280);
  const pageRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const contentScrollRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const panDraggingRef = useRef(false);
  const panStartRef = useRef({ x: 0, y: 0, left: 0, top: 0 });

  const handleToolChange = (tool: string | null) => {
    if (tool === 'sign') {
      setActiveTool('sign');
      setIsSignModalOpen(true);
      return;
    }
    setActiveTool(tool);
  };

  const handleViewerCommand = (type: 'undo' | 'redo' | 'download') => {
    setViewerCommand({ type, nonce: Date.now() + Math.random() });
  };

  const handleThumbnailToggle = () => {
    setIsThumbnailPanelOpen(!isThumbnailPanelOpen);
  };

  useEffect(() => {
    const handleMouseMove = (event: MouseEvent) => {
      if (!isResizingRef.current) {
        return;
      }
      const delta = event.clientX - startXRef.current;
      const nextWidth = Math.max(220, Math.min(760, startWidthRef.current + delta));
      setThumbnailWidth(nextWidth);
    };

    const handleMouseUp = () => {
      isResizingRef.current = false;
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, []);

  const handleResizeStart = (event: React.MouseEvent<HTMLDivElement>) => {
    isResizingRef.current = true;
    startXRef.current = event.clientX;
    startWidthRef.current = thumbnailWidth;
  };

  const searchResults: SearchResult[] = (() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) {
      return [];
    }

    const results: SearchResult[] = [];
    mockPages.forEach((pageData) => {
      const text = pageData.text.toLowerCase();
      let cursor = 0;
      while (cursor < text.length) {
        const foundAt = text.indexOf(query, cursor);
        if (foundAt === -1) {
          break;
        }
        results.push({
          id: `${pageData.page}-${foundAt}`,
          page: pageData.page,
          start: foundAt,
          end: foundAt + query.length,
        });
        cursor = foundAt + query.length;
      }
    });
    return results;
  })();

  useEffect(() => {
    if (currentResultIndex >= searchResults.length) {
      setCurrentResultIndex(0);
    }
  }, [currentResultIndex, searchResults.length]);

  useEffect(() => {
    if (pdfUrl) {
      return;
    }
    const target = searchResults[currentResultIndex];
    if (!target) {
      return;
    }
    setCurrentPage(target.page);
    pageRefs.current[target.page]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [currentResultIndex, searchResults, pdfUrl]);

  useEffect(() => {
    const handleMouseMove = (event: MouseEvent) => {
      if (!panDraggingRef.current || !contentScrollRef.current) {
        return;
      }
      const dx = event.clientX - panStartRef.current.x;
      const dy = event.clientY - panStartRef.current.y;
      contentScrollRef.current.scrollLeft = panStartRef.current.left - dx;
      contentScrollRef.current.scrollTop = panStartRef.current.top - dy;
    };

    const stopPan = () => {
      panDraggingRef.current = false;
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', stopPan);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', stopPan);
    };
  }, []);

  const goToNextResult = () => {
    if (!searchResults.length) {
      return;
    }
    setCurrentResultIndex((prev) => (prev + 1) % searchResults.length);
  };

  const goToPrevResult = () => {
    if (!searchResults.length) {
      return;
    }
    setCurrentResultIndex((prev) => (prev - 1 + searchResults.length) % searchResults.length);
  };

  const renderHighlightedText = (text: string, page: number) => {
    const query = searchQuery.trim();
    if (!query) {
      return text;
    }

    const lowerText = text.toLowerCase();
    const lowerQuery = query.toLowerCase();
    const nodes: React.ReactNode[] = [];
    let cursor = 0;
    let localMatch = 0;

    while (cursor < text.length) {
      const foundAt = lowerText.indexOf(lowerQuery, cursor);
      if (foundAt === -1) {
        nodes.push(text.slice(cursor));
        break;
      }

      if (foundAt > cursor) {
        nodes.push(text.slice(cursor, foundAt));
      }

      const globalResultIndex = searchResults.findIndex(
        (result) => result.page === page && result.start === foundAt,
      );
      const isActive = globalResultIndex === currentResultIndex;
      nodes.push(
        <mark
          key={`${page}-${foundAt}-${localMatch}`}
          className={isActive ? 'bg-yellow-300 text-black rounded px-0.5' : 'bg-yellow-100 text-black rounded px-0.5'}
        >
          {text.slice(foundAt, foundAt + query.length)}
        </mark>,
      );

      cursor = foundAt + query.length;
      localMatch += 1;
    }

    return nodes;
  };

  const goToPage = (page: number) => {
    const next = Math.max(1, Math.min(pdfPageCount, page));
    setCurrentPage(next);
    if (!pdfUrl) {
      pageRefs.current[next]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handlePdfFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    if (file.type !== 'application/pdf') {
      window.alert('Please choose a PDF file.');
      return;
    }
    if (pdfUrl) {
      URL.revokeObjectURL(pdfUrl);
    }
    setUploadedPdf(file);
    setPdfUrl(URL.createObjectURL(file));
    setCurrentPage(1);
    setSearchQuery('');
    setCurrentResultIndex(0);
  };

  useEffect(() => {
    return () => {
      if (pdfUrl) {
        URL.revokeObjectURL(pdfUrl);
      }
    };
  }, [pdfUrl]);

  const searchEnabled = !pdfUrl;
  const secondaryToolbar = activeTool === 'add-text' ? (
    <TextToolbar
      isVisible
      selectedColor={textInsertColor}
      onColorChange={setTextInsertColor}
      fontSize={textInsertFontSize}
      onFontSizeChange={setTextInsertFontSize}
    />
  ) : activeTool === 'draw' || activeTool === 'highlight' || activeTool === 'line' || activeTool === 'arrow' || activeTool === 'box' || activeTool === 'circle' || activeTool === 'polygon' ? (
    <DrawToolbar
      isVisible
      selectedColor={drawHighlightColor}
      onColorChange={setDrawHighlightColor}
      opacity={drawHighlightOpacity}
      onOpacityChange={setDrawHighlightOpacity}
      strokeSize={drawHighlightSize}
      onStrokeSizeChange={setDrawHighlightSize}
    />
  ) : activeTool === 'eraser' ? (
    <EraserToolbar
      isVisible
      eraserSize={eraserSize}
      onEraserSizeChange={setEraserSize}
    />
  ) : activeTool === 'text-highlight' ? (
    <TextHighlightToolbar
      isVisible
      selectedColor={textHighlightColor}
      onColorChange={setTextHighlightColor}
    />
  ) : activeTool === 'search' ? (
    <SearchToolbar
      isVisible
      query={searchQuery}
      resultLabel={searchEnabled && searchResults.length ? `${currentResultIndex + 1}/${searchResults.length}` : '0/0'}
      hasResults={searchEnabled && searchResults.length > 0}
      onQueryChange={(value) => {
        setSearchQuery(value);
        setCurrentResultIndex(0);
      }}
      onPrev={() => {
        if (searchEnabled) {
          goToPrevResult();
        }
      }}
      onNext={() => {
        if (searchEnabled) {
          goToNextResult();
        }
      }}
      onQueryKeyDown={(event) => {
        if (!searchEnabled) {
          return;
        }
        if (event.key === 'Enter') {
          if (event.shiftKey) {
            goToPrevResult();
          } else {
            goToNextResult();
          }
        }
      }}
    />
  ) : null;

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      {!uploadedPdf ? (
        <div className="h-screen w-full bg-background flex items-center justify-center p-6">
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf"
            hidden
            onChange={handlePdfFileSelect}
          />
          <div className="w-full max-w-xl rounded-2xl border border-[rgba(0,0,0,0.12)] bg-white p-8 text-center shadow-sm">
            <h1 className="mb-2 text-[30px] text-[#1D1B20]">Open PDF</h1>
            <p className="mb-6 text-[#49454F]">
              Upload a PDF and continue to the editor.
            </p>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="h-11 rounded-full bg-[#6750A4] px-6 text-sm font-medium text-white transition hover:bg-[#5A4395]"
            >
              Upload PDF
            </button>
          </div>
        </div>
      ) : (
        <div className="h-screen w-full overflow-hidden flex flex-col bg-background">
          <MaterialToolbar
            activeTool={activeTool}
            onToolChange={handleToolChange}
            onThumbnailClick={handleThumbnailToggle}
            onUndo={() => handleViewerCommand('undo')}
            onRedo={() => handleViewerCommand('redo')}
            onDownload={() => handleViewerCommand('download')}
          />
          <div className="relative z-20">
            <div
              className={`pointer-events-none absolute inset-x-0 top-0 transition duration-200 ease-out ${
                secondaryToolbar ? 'translate-y-0 opacity-100' : '-translate-y-2 opacity-0'
              }`}
            >
              <div className="pointer-events-auto shadow-[0_1px_2px_rgba(0,0,0,0.06)]">
                {secondaryToolbar}
              </div>
            </div>
          </div>
          <SignModal
            open={isSignModalOpen}
            onClose={() => {
              setIsSignModalOpen(false);
              if (activeTool === 'sign' && !signatureAsset) {
                setActiveTool(null);
              }
            }}
            onComplete={(asset) => {
              setSignatureAsset(asset);
              setSignaturePlacementRequest(Date.now());
              setIsSignModalOpen(false);
              setActiveTool(null);
            }}
          />
          <ManagePagesModal
            open={activeTool === 'manage-pages'}
            onClose={() => setActiveTool(null)}
          />
          <div className="flex-1 min-h-0 flex">
            <ThumbnailPanel
              isOpen={isThumbnailPanelOpen}
              onClose={() => setIsThumbnailPanelOpen(false)}
              width={thumbnailWidth}
              pdfUrl={pdfUrl}
              currentPage={currentPage}
              onPageSelect={goToPage}
            />
            {isThumbnailPanelOpen && (
              <div
                tabIndex={0}
                role="separator"
                aria-label="Sidebar resizer handle"
                aria-orientation="vertical"
                aria-valuenow={thumbnailWidth}
                onMouseDown={handleResizeStart}
                onKeyDown={(event) => {
                  if (event.key === 'ArrowLeft') {
                    setThumbnailWidth((prev) => Math.max(220, prev - 16));
                  } else if (event.key === 'ArrowRight') {
                    setThumbnailWidth((prev) => Math.min(760, prev + 16));
                  }
                }}
                className="w-1.5 cursor-col-resize bg-transparent hover:bg-black/10 focus:outline-none focus:bg-black/10"
              />
            )}
            <div className="flex-1 min-h-0 relative">
              <div
                ref={contentScrollRef}
                className="absolute inset-0 h-full overflow-auto bg-[#E8EAED]"
                style={{
                  cursor: isPanMode ? (panDraggingRef.current ? 'grabbing' : 'grab') : 'default',
                  userSelect: isPanMode ? 'none' : 'auto',
                  scrollbarGutter: 'stable both-edges',
                }}
                onMouseDown={(event) => {
                  if (!isPanMode || !contentScrollRef.current) {
                    return;
                  }
                  if (
                    event.target instanceof Element &&
                    event.target.closest(
                      '.annotationEditorLayer, .annotationLayer, .textLayer, .freeTextEditor, .inkEditor, .highlightEditor, .stampEditor, .signatureEditor, .editToolbar, .custom-pdf-overlay-item, .custom-pdf-overlay-toolbar, .custom-pdf-overlay-handle',
                    )
                  ) {
                    return;
                  }
                  panDraggingRef.current = true;
                  panStartRef.current = {
                    x: event.clientX,
                    y: event.clientY,
                    left: contentScrollRef.current.scrollLeft,
                    top: contentScrollRef.current.scrollTop,
                  };
                }}
              >
                <div className="min-h-full">
                  {pdfUrl ? (
                    <PdfCanvasViewer
                      containerRef={contentScrollRef}
                      pdfUrl={pdfUrl}
                      currentPage={currentPage}
                      zoom={zoom}
                      activeTool={activeTool}
                      drawHighlightColor={drawHighlightColor}
                      drawHighlightOpacity={drawHighlightOpacity}
                      drawHighlightSize={drawHighlightSize}
                      eraserSize={eraserSize}
                      textInsertColor={textInsertColor}
                      textInsertFontSize={textInsertFontSize}
                      textHighlightColor={textHighlightColor}
                      signatureAsset={signatureAsset}
                      signaturePlacementRequest={signaturePlacementRequest}
                      downloadFileName={uploadedPdf?.name || 'document.pdf'}
                      viewerCommand={viewerCommand}
                      onPageCountChange={(count) => {
                        setPdfPageCount(count);
                        setCurrentPage((prev) => Math.max(1, Math.min(count, prev)));
                      }}
                      onPageChange={setCurrentPage}
                      onZoomChange={setZoom}
                    />
                  ) : (
                    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-8">
                      {mockPages.map((pageData) => {
                        const selectedSearchPage = searchResults[currentResultIndex]?.page;
                        const selected = activeTool === 'search'
                          ? selectedSearchPage === pageData.page
                          : currentPage === pageData.page;
                        return (
                          <div
                            key={pageData.page}
                            ref={(node) => { pageRefs.current[pageData.page] = node; }}
                            onClick={() => setCurrentPage(pageData.page)}
                            className={`rounded-xl border bg-white p-5 transition ${
                              selected ? 'border-[#6750A4] shadow-md' : 'border-gray-200'
                            }`}
                          >
                            <p className="mb-2 text-sm font-medium text-gray-500">Page {pageData.page}</p>
                            <p className="text-[15px] leading-7 text-gray-800">
                              {renderHighlightedText(pageData.text, pageData.page)}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
              <NavigationPlate
                currentPage={currentPage}
                totalPages={pdfPageCount}
                zoom={zoom}
                canGoPrev={currentPage > 1}
                canGoNext={currentPage < pdfPageCount}
                onPrev={() => goToPage(currentPage - 1)}
                onNext={() => goToPage(currentPage + 1)}
                onZoomIn={() => setZoom((prev) => Math.min(200, prev + 10))}
                onZoomOut={() => setZoom((prev) => Math.max(50, prev - 10))}
                isPanMode={isPanMode}
                onPanToggle={() => setIsPanMode((prev) => !prev)}
              />
            </div>
          </div>
        </div>
      )}
    </ThemeProvider>
  );
}
