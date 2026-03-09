import { useEffect, useRef, useState, type RefObject } from 'react';
import { Box, CircularProgress } from '@mui/material';
import { DeleteOutline } from '@mui/icons-material';
import {
  AnnotationEditorParamsType,
  AnnotationEditorType,
  GlobalWorkerOptions,
  getDocument,
  type PDFDocumentProxy,
} from 'pdfjs-dist/legacy/build/pdf.mjs';
import {
  EventBus,
  PDFLinkService,
  PDFViewer,
} from 'pdfjs-dist/legacy/web/pdf_viewer.mjs';
import 'pdfjs-dist/legacy/web/pdf_viewer.css';
import pdfWorkerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import type { SignaturePlacementAsset } from './SignModal';

GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const HIGHLIGHT_COLORS = 'yellow=#FFFF00,blue=#00BFFF,green=#00FF00,red=#FF0000';
const HIGHLIGHT_MATCH_EPSILON = 0.0025;
const SHAPE_TOOLS = ['line', 'arrow', 'box', 'circle', 'polygon'] as const;

type ShapeTool = (typeof SHAPE_TOOLS)[number];

type CustomAnnotation = {
  id: string;
  kind: ShapeTool | 'signature';
  pageNumber: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  color: string;
  opacity: number;
  strokeWidth: number;
  assetSrc?: string;
};

type PageLayout = {
  pageNumber: number;
  left: number;
  top: number;
  width: number;
  height: number;
};

interface PdfCanvasViewerProps {
  containerRef: RefObject<HTMLDivElement | null>;
  pdfUrl: string;
  currentPage: number;
  zoom: number;
  activeTool: string | null;
  drawHighlightColor: string;
  drawHighlightOpacity: number;
  drawHighlightSize: number;
  eraserSize: number;
  textInsertColor: string;
  textInsertFontSize: number;
  textHighlightColor: string;
  signatureAsset: SignaturePlacementAsset | null;
  signaturePlacementRequest: number;
  downloadFileName: string;
  viewerCommand: { type: 'undo' | 'redo' | 'download'; nonce: number } | null;
  onPageCountChange: (count: number) => void;
  onPageChange: (page: number) => void;
  onZoomChange: (zoom: number) => void;
}

export function PdfCanvasViewer({
  containerRef,
  pdfUrl,
  currentPage,
  zoom,
  activeTool,
  drawHighlightColor,
  drawHighlightOpacity,
  drawHighlightSize,
  eraserSize,
  textInsertColor,
  textInsertFontSize,
  textHighlightColor,
  signatureAsset,
  signaturePlacementRequest,
  downloadFileName,
  viewerCommand,
  onPageCountChange,
  onPageChange,
  onZoomChange,
}: PdfCanvasViewerProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [pageLayouts, setPageLayouts] = useState<PageLayout[]>([]);
  const [customAnnotations, setCustomAnnotations] = useState<CustomAnnotation[]>([]);
  const [draftAnnotation, setDraftAnnotation] = useState<CustomAnnotation | null>(null);
  const [selectedCustomAnnotationId, setSelectedCustomAnnotationId] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const viewerRef = useRef<HTMLDivElement | null>(null);
  const eventBusRef = useRef<EventBus | null>(null);
  const linkServiceRef = useRef<PDFLinkService | null>(null);
  const pdfViewerRef = useRef<PDFViewer | null>(null);
  const pdfDocumentRef = useRef<PDFDocumentProxy | null>(null);
  const uiManagerRef = useRef<any>(null);
  const hasInitialScaleRef = useRef(false);
  const onPageCountChangeRef = useRef(onPageCountChange);
  const onPageChangeRef = useRef(onPageChange);
  const onZoomChangeRef = useRef(onZoomChange);
  const highlightColorRef = useRef(textHighlightColor);
  const highlightFreeRef = useRef(false);
  const highlightOpacityRef = useRef(1);
  const highlightThicknessRef = useRef(4);
  const inkColorRef = useRef(drawHighlightColor);
  const inkOpacityRef = useRef(1);
  const inkThicknessRef = useRef(4);
  const freeTextColorRef = useRef(textInsertColor);
  const freeTextFontSizeRef = useRef(textInsertFontSize);
  const erasingRef = useRef(false);
  const erasedEditorIdsRef = useRef<Set<string>>(new Set());
  const customAnnotationsRef = useRef<CustomAnnotation[]>([]);
  const draftAnnotationRef = useRef<CustomAnnotation | null>(null);
  const customUndoStackRef = useRef<CustomAnnotation[][]>([]);
  const customRedoStackRef = useRef<CustomAnnotation[][]>([]);
  const lastHistorySourceRef = useRef<'custom' | 'pdfjs' | null>(null);
  const lastUndoSourceRef = useRef<'custom' | 'pdfjs' | null>(null);
  const draftCreationRef = useRef<{
    pageNumber: number;
    tool: ShapeTool;
    startX: number;
    startY: number;
  } | null>(null);
  const dragAnnotationRef = useRef<{
    annotationId: string;
    pointerId: number;
    origin: CustomAnnotation;
    snapshot: CustomAnnotation[];
    pageNumber: number;
    pageWidth: number;
    pageHeight: number;
    startClientX: number;
    startClientY: number;
  } | null>(null);
  const resizeAnnotationRef = useRef<{
    annotationId: string;
    pointerId: number;
    origin: CustomAnnotation;
    snapshot: CustomAnnotation[];
    pageNumber: number;
    pageWidth: number;
    pageHeight: number;
    left: number;
    top: number;
    width: number;
    height: number;
    aspectRatio: number;
  } | null>(null);
  const handledSignaturePlacementRef = useRef(0);

  const isShapeTool = (tool: string | null): tool is ShapeTool => (
    Boolean(tool) && SHAPE_TOOLS.includes(tool as ShapeTool)
  );

  const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

  const areCustomAnnotationListsEqual = (left: CustomAnnotation[], right: CustomAnnotation[]) => {
    if (left.length !== right.length) {
      return false;
    }

    return left.every((item, index) => {
      const other = right[index];
      return other
        && item.id === other.id
        && item.kind === other.kind
        && item.pageNumber === other.pageNumber
        && item.startX === other.startX
        && item.startY === other.startY
        && item.endX === other.endX
        && item.endY === other.endY
        && item.color === other.color
        && item.opacity === other.opacity
        && item.strokeWidth === other.strokeWidth
        && item.assetSrc === other.assetSrc;
    });
  };

  const commitCustomAnnotations = (
    nextAnnotations: CustomAnnotation[] | ((prev: CustomAnnotation[]) => CustomAnnotation[]),
  ) => {
    const previousAnnotations = customAnnotationsRef.current;
    const resolvedNextAnnotations = typeof nextAnnotations === 'function'
      ? nextAnnotations(previousAnnotations)
      : nextAnnotations;

    if (areCustomAnnotationListsEqual(previousAnnotations, resolvedNextAnnotations)) {
      return;
    }

    customUndoStackRef.current.push(previousAnnotations.map((annotation) => ({ ...annotation })));
    if (customUndoStackRef.current.length > 100) {
      customUndoStackRef.current.shift();
    }
    customRedoStackRef.current = [];
    lastHistorySourceRef.current = 'custom';
    lastUndoSourceRef.current = null;
    setCustomAnnotations(resolvedNextAnnotations);
  };

  const finalizeCustomLiveMutation = (previousAnnotations: CustomAnnotation[]) => {
    const currentAnnotations = customAnnotationsRef.current;
    if (areCustomAnnotationListsEqual(previousAnnotations, currentAnnotations)) {
      return;
    }

    customUndoStackRef.current.push(previousAnnotations.map((annotation) => ({ ...annotation })));
    if (customUndoStackRef.current.length > 100) {
      customUndoStackRef.current.shift();
    }
    customRedoStackRef.current = [];
    lastHistorySourceRef.current = 'custom';
    lastUndoSourceRef.current = null;
  };

  const getActiveHighlightColor = () => (
    activeTool === 'highlight' ? drawHighlightColor : textHighlightColor
  );
  const getActiveHighlightOpacity = () => (
    activeTool === 'highlight' ? Math.min(1, Math.max(0, drawHighlightOpacity / 100)) : 1
  );
  const getActiveHighlightThickness = () => (
    activeTool === 'highlight' ? Math.min(10, Math.max(1, drawHighlightSize)) : 4
  );
  const getInkOpacity = () => Math.min(1, Math.max(0.05, drawHighlightOpacity / 100));
  const getInkThickness = () => Math.min(10, Math.max(1, drawHighlightSize));
  const getFreeTextFontSize = () => Math.min(72, Math.max(6, textInsertFontSize));
  const getShapeOpacity = () => Math.min(1, Math.max(0.08, drawHighlightOpacity / 100));
  const getShapeThickness = () => Math.min(10, Math.max(1, drawHighlightSize));

  const measurePageLayouts = () => {
    if (!viewerRef.current) {
      return;
    }

    const nextLayouts = Array.from(
      viewerRef.current.querySelectorAll<HTMLElement>('.page[data-page-number]'),
    ).map((pageElement) => ({
      pageNumber: Number(pageElement.dataset.pageNumber ?? '0'),
      left: pageElement.offsetLeft,
      top: pageElement.offsetTop,
      width: pageElement.offsetWidth,
      height: pageElement.offsetHeight,
    })).filter((layout) => layout.pageNumber > 0);

    setPageLayouts((prev) => {
      if (
        prev.length === nextLayouts.length
        && prev.every((layout, index) => {
          const nextLayout = nextLayouts[index];
          return nextLayout
            && layout.pageNumber === nextLayout.pageNumber
            && layout.left === nextLayout.left
            && layout.top === nextLayout.top
            && layout.width === nextLayout.width
            && layout.height === nextLayout.height;
        })
      ) {
        return prev;
      }
      return nextLayouts;
    });
  };

  const getPageLayout = (pageNumber: number) => pageLayouts.find((layout) => layout.pageNumber === pageNumber) ?? null;

  const getPageElementFromPoint = (clientX: number, clientY: number) => {
    const pageElement = document.elementsFromPoint(clientX, clientY)
      .find((element) => element instanceof HTMLElement && element.classList.contains('page')) as HTMLElement | undefined;
    return pageElement ?? null;
  };

  const createSignatureAnnotation = (asset: SignaturePlacementAsset, pageNumber: number, centerX: number, centerY: number) => {
    const pageLayout = getPageLayout(pageNumber);
    if (!pageLayout) {
      return null;
    }

    const aspectRatio = asset.width / Math.max(asset.height, 1);
    const defaultWidthPx = clamp(pageLayout.width * 0.24, 120, pageLayout.width * 0.38);
    const defaultHeightPx = defaultWidthPx / Math.max(aspectRatio, 0.25);
    const normalizedWidth = clamp(defaultWidthPx / pageLayout.width, 0.12, 0.45);
    const normalizedHeight = clamp(defaultHeightPx / pageLayout.height, 0.04, 0.22);
    const startX = clamp(centerX - (normalizedWidth / 2), 0, 1 - normalizedWidth);
    const startY = clamp(centerY - (normalizedHeight / 2), 0, 1 - normalizedHeight);

    return {
      id: createAnnotationId(),
      kind: 'signature' as const,
      pageNumber,
      startX,
      startY,
      endX: startX + normalizedWidth,
      endY: startY + normalizedHeight,
      color: '#000000',
      opacity: 1,
      strokeWidth: 1,
      assetSrc: asset.src,
    };
  };

  const getNormalizedPoint = (clientX: number, clientY: number, pageElement: HTMLElement) => {
    const rect = pageElement.getBoundingClientRect();
    return {
      x: clamp((clientX - rect.left) / rect.width, 0, 1),
      y: clamp((clientY - rect.top) / rect.height, 0, 1),
      width: rect.width,
      height: rect.height,
    };
  };

  const normalizeAnnotationBounds = (annotation: CustomAnnotation) => {
    const left = Math.min(annotation.startX, annotation.endX);
    const top = Math.min(annotation.startY, annotation.endY);
    const right = Math.max(annotation.startX, annotation.endX);
    const bottom = Math.max(annotation.startY, annotation.endY);
    return { left, top, right, bottom, width: right - left, height: bottom - top };
  };

  const createAnnotationId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

  const resizeAnnotationFromHandle = (
    annotation: CustomAnnotation,
    targetX: number,
    targetY: number,
    keepAspectRatio = false,
  ) => {
    const bounds = normalizeAnnotationBounds(annotation);
    const left = bounds.left;
    const top = bounds.top;
    const minSize = annotation.kind === 'signature' ? 0.04 : 0.015;

    let width = clamp(targetX - left, minSize, 1 - left);
    let height = clamp(targetY - top, minSize, 1 - top);

    if (keepAspectRatio) {
      const aspectRatio = (bounds.width || 0.0001) / Math.max(bounds.height || 0.0001, 0.0001);
      if (width / Math.max(height, 0.0001) > aspectRatio) {
        width = height * aspectRatio;
      } else {
        height = width / Math.max(aspectRatio, 0.0001);
      }
      width = clamp(width, minSize, 1 - left);
      height = clamp(height, minSize, 1 - top);
    }

    const startOffsetX = annotation.startX - left;
    const startOffsetY = annotation.startY - top;
    const endOffsetX = annotation.endX - left;
    const endOffsetY = annotation.endY - top;
    const scaleX = width / Math.max(bounds.width, 0.0001);
    const scaleY = height / Math.max(bounds.height, 0.0001);

    return {
      ...annotation,
      startX: left + (startOffsetX * scaleX),
      startY: top + (startOffsetY * scaleY),
      endX: left + (endOffsetX * scaleX),
      endY: top + (endOffsetY * scaleY),
    };
  };

  const applyHighlightDefaults = () => {
    const uiManager = uiManagerRef.current;
    const eventBus = eventBusRef.current;
    const pdfViewer = pdfViewerRef.current;
    if (!uiManager || !eventBus || !pdfViewer) {
      return;
    }

    const activeHighlightColor = getActiveHighlightColor();
    const isFreeHighlight = activeTool === 'highlight';
    const activeHighlightThickness = getActiveHighlightThickness();

    uiManager.updateParams(AnnotationEditorParamsType.HIGHLIGHT_COLOR, activeHighlightColor);
    uiManager.updateParams(AnnotationEditorParamsType.HIGHLIGHT_FREE, isFreeHighlight);
    uiManager.updateParams(AnnotationEditorParamsType.HIGHLIGHT_THICKNESS, activeHighlightThickness);

    eventBus.dispatch('switchannotationeditorparams', {
      source: pdfViewer,
      type: AnnotationEditorParamsType.HIGHLIGHT_COLOR,
      value: activeHighlightColor,
    });
    eventBus.dispatch('switchannotationeditorparams', {
      source: pdfViewer,
      type: AnnotationEditorParamsType.HIGHLIGHT_FREE,
      value: isFreeHighlight,
    });
    eventBus.dispatch('switchannotationeditorparams', {
      source: pdfViewer,
      type: AnnotationEditorParamsType.HIGHLIGHT_THICKNESS,
      value: activeHighlightThickness,
    });
  };

  const applyInkDefaults = () => {
    const uiManager = uiManagerRef.current;
    const eventBus = eventBusRef.current;
    const pdfViewer = pdfViewerRef.current;
    if (!uiManager || !eventBus || !pdfViewer) {
      return;
    }

    const nextColor = drawHighlightColor;
    const nextOpacity = getInkOpacity();
    const nextThickness = getInkThickness();

    uiManager.updateParams(AnnotationEditorParamsType.INK_COLOR, nextColor);
    uiManager.updateParams(AnnotationEditorParamsType.INK_OPACITY, nextOpacity);
    uiManager.updateParams(AnnotationEditorParamsType.INK_THICKNESS, nextThickness);

    eventBus.dispatch('switchannotationeditorparams', {
      source: pdfViewer,
      type: AnnotationEditorParamsType.INK_COLOR,
      value: nextColor,
    });
    eventBus.dispatch('switchannotationeditorparams', {
      source: pdfViewer,
      type: AnnotationEditorParamsType.INK_OPACITY,
      value: nextOpacity,
    });
    eventBus.dispatch('switchannotationeditorparams', {
      source: pdfViewer,
      type: AnnotationEditorParamsType.INK_THICKNESS,
      value: nextThickness,
    });
  };

  const applyFreeTextDefaults = () => {
    const uiManager = uiManagerRef.current;
    const eventBus = eventBusRef.current;
    const pdfViewer = pdfViewerRef.current;
    if (!uiManager || !eventBus || !pdfViewer) {
      return;
    }

    const nextColor = textInsertColor;
    const nextFontSize = getFreeTextFontSize();

    uiManager.updateParams(AnnotationEditorParamsType.FREETEXT_COLOR, nextColor);
    uiManager.updateParams(AnnotationEditorParamsType.FREETEXT_SIZE, nextFontSize);

    eventBus.dispatch('switchannotationeditorparams', {
      source: pdfViewer,
      type: AnnotationEditorParamsType.FREETEXT_COLOR,
      value: nextColor,
    });
    eventBus.dispatch('switchannotationeditorparams', {
      source: pdfViewer,
      type: AnnotationEditorParamsType.FREETEXT_SIZE,
      value: nextFontSize,
    });
  };

  const findMatchingHighlightEditor = (pageIndex: number, boxes: Array<{
    x: number;
    y: number;
    width: number;
    height: number;
  }>) => {
    const uiManager = uiManagerRef.current;
    if (!uiManager || !boxes.length) {
      return null;
    }

    let left = Number.POSITIVE_INFINITY;
    let top = Number.POSITIVE_INFINITY;
    let right = Number.NEGATIVE_INFINITY;
    let bottom = Number.NEGATIVE_INFINITY;

    for (const box of boxes) {
      left = Math.min(left, box.x);
      top = Math.min(top, box.y);
      right = Math.max(right, box.x + box.width);
      bottom = Math.max(bottom, box.y + box.height);
    }

    for (const editor of uiManager.getEditors(pageIndex)) {
      if (editor.editorType !== 'highlight' || editor.deleted) {
        continue;
      }
      if (
        Math.abs(editor.x - left) <= HIGHLIGHT_MATCH_EPSILON &&
        Math.abs(editor.y - top) <= HIGHLIGHT_MATCH_EPSILON &&
        Math.abs(editor.width - (right - left)) <= HIGHLIGHT_MATCH_EPSILON &&
        Math.abs(editor.height - (bottom - top)) <= HIGHLIGHT_MATCH_EPSILON
      ) {
        return editor;
      }
    }

    return null;
  };

  const findNewHighlightEditor = (pageIndex: number, existingIds: Set<string>) => {
    const uiManager = uiManagerRef.current;
    if (!uiManager) {
      return null;
    }

    for (const editor of uiManager.getEditors(pageIndex)) {
      if (editor.editorType !== 'highlight' || editor.deleted) {
        continue;
      }
      const editorId = String(editor.id ?? '');
      if (!existingIds.has(editorId)) {
        return editor;
      }
    }

    return null;
  };

  useEffect(() => {
    onPageCountChangeRef.current = onPageCountChange;
    onPageChangeRef.current = onPageChange;
    onZoomChangeRef.current = onZoomChange;
    highlightColorRef.current = getActiveHighlightColor();
    highlightFreeRef.current = activeTool === 'highlight';
    highlightOpacityRef.current = getActiveHighlightOpacity();
    highlightThicknessRef.current = getActiveHighlightThickness();
    inkColorRef.current = drawHighlightColor;
    inkOpacityRef.current = getInkOpacity();
    inkThicknessRef.current = getInkThickness();
    freeTextColorRef.current = textInsertColor;
    freeTextFontSizeRef.current = getFreeTextFontSize();
  }, [onPageCountChange, onPageChange, onZoomChange]);

  useEffect(() => {
    highlightColorRef.current = getActiveHighlightColor();
    highlightFreeRef.current = activeTool === 'highlight';
    highlightOpacityRef.current = getActiveHighlightOpacity();
    highlightThicknessRef.current = getActiveHighlightThickness();
    inkColorRef.current = drawHighlightColor;
    inkOpacityRef.current = getInkOpacity();
    inkThicknessRef.current = getInkThickness();
    freeTextColorRef.current = textInsertColor;
    freeTextFontSizeRef.current = getFreeTextFontSize();
  }, [activeTool, drawHighlightColor, drawHighlightOpacity, drawHighlightSize, textHighlightColor, textInsertColor, textInsertFontSize]);

  useEffect(() => {
    customAnnotationsRef.current = customAnnotations;
  }, [customAnnotations]);

  useEffect(() => {
    draftAnnotationRef.current = draftAnnotation;
  }, [draftAnnotation]);

  useEffect(() => {
    setCustomAnnotations([]);
    setDraftAnnotation(null);
    setSelectedCustomAnnotationId(null);
    customUndoStackRef.current = [];
    customRedoStackRef.current = [];
    lastHistorySourceRef.current = null;
    lastUndoSourceRef.current = null;
  }, [pdfUrl]);

  useEffect(() => {
    if (!containerRef.current || !viewerRef.current || pdfViewerRef.current) {
      return;
    }

    const eventBus = new EventBus();
    const linkService = new PDFLinkService({ eventBus });
    const pdfViewer = new PDFViewer({
      container: containerRef.current,
      viewer: viewerRef.current,
      eventBus,
      linkService,
      textLayerMode: 1,
      annotationEditorMode: AnnotationEditorType.NONE,
      annotationEditorHighlightColors: HIGHLIGHT_COLORS,
      removePageBorders: false,
    });

    linkService.setViewer(pdfViewer);

    const handlePagesInit = () => {
      hasInitialScaleRef.current = true;
      pdfViewer.currentScaleValue = 'page-width';
    };
    const handlePageChanging = ({ pageNumber }: { pageNumber: number }) => {
      onPageChangeRef.current(pageNumber);
    };
    const handleScaleChanging = ({ scale }: { scale: number }) => {
      if (typeof scale === 'number' && Number.isFinite(scale) && scale > 0) {
        onZoomChangeRef.current(Math.round(scale * 100));
      }
    };
    const handleEditorUiManager = ({ uiManager }: { uiManager: any }) => {
      if (!uiManager.__codexHighlightSelectionWrapped) {
        const originalHighlightSelection = uiManager.highlightSelection.bind(uiManager);
        uiManager.highlightSelection = (methodOfCreation = '', comment = false) => {
          const selection = document.getSelection();
          const anchorElement = selection?.anchorNode instanceof Element
            ? selection.anchorNode
            : selection?.anchorNode?.parentElement;
          const textLayer = anchorElement?.closest('.textLayer') as HTMLElement | null;
          const pageElement = anchorElement?.closest('.page') as HTMLElement | null;
          const pageNumber = Number(pageElement?.dataset.pageNumber ?? 0);
          const pageIndex = Math.max(0, pageNumber - 1);
          const existingIds = new Set<string>();

          if (pageNumber > 0) {
            for (const editor of uiManager.getEditors(pageIndex)) {
              if (editor.editorType === 'highlight' && !editor.deleted) {
                existingIds.add(String(editor.id ?? ''));
              }
            }
          }

          originalHighlightSelection(methodOfCreation, comment);
          lastHistorySourceRef.current = 'pdfjs';
          lastUndoSourceRef.current = null;

          if (pageNumber > 0) {
            window.setTimeout(() => {
              const createdEditor = findNewHighlightEditor(pageIndex, existingIds);
              if (createdEditor) {
                createdEditor.updateParams(
                  AnnotationEditorParamsType.HIGHLIGHT_COLOR,
                  highlightColorRef.current,
                );
                createdEditor.updateParams(
                  AnnotationEditorParamsType.HIGHLIGHT_FREE,
                  highlightFreeRef.current,
                );
                createdEditor.updateParams(
                  AnnotationEditorParamsType.HIGHLIGHT_THICKNESS,
                  highlightThicknessRef.current,
                );
                createdEditor.opacity = highlightOpacityRef.current;
                createdEditor.onUpdatedColor?.();
              }
            }, 0);
          }
        };
        uiManager.__codexHighlightSelectionWrapped = true;
      }
      if (!uiManager.__codexAddEditorWrapped) {
        const originalAddEditor = uiManager.addEditor.bind(uiManager);
        uiManager.addEditor = (editor: any) => {
          originalAddEditor(editor);
          lastHistorySourceRef.current = 'pdfjs';
          lastUndoSourceRef.current = null;
          window.setTimeout(() => {
            if (editor?.editorType === 'highlight' && !editor.deleted) {
              editor.updateParams(
                AnnotationEditorParamsType.HIGHLIGHT_COLOR,
                highlightColorRef.current,
              );
              editor.updateParams(
                AnnotationEditorParamsType.HIGHLIGHT_THICKNESS,
                highlightThicknessRef.current,
              );
              editor.opacity = highlightOpacityRef.current;
              editor.onUpdatedColor?.();
            }
            if (editor?.editorType === 'ink' && !editor.deleted) {
              editor.updateParams(
                AnnotationEditorParamsType.INK_COLOR,
                inkColorRef.current,
              );
              editor.updateParams(
                AnnotationEditorParamsType.INK_THICKNESS,
                inkThicknessRef.current,
              );
              editor.updateParams(
                AnnotationEditorParamsType.INK_OPACITY,
                inkOpacityRef.current,
              );
            }
            if (editor?.editorType === 'freetext' && !editor.deleted) {
              editor.updateParams(
                AnnotationEditorParamsType.FREETEXT_COLOR,
                freeTextColorRef.current,
              );
              editor.updateParams(
                AnnotationEditorParamsType.FREETEXT_SIZE,
                freeTextFontSizeRef.current,
              );
            }
          }, 0);
        };
        uiManager.__codexAddEditorWrapped = true;
      }
      uiManagerRef.current = uiManager;
    };

    eventBus.on('pagesinit', handlePagesInit);
    eventBus.on('pagechanging', handlePageChanging);
    eventBus.on('scalechanging', handleScaleChanging);
    eventBus.on('annotationeditoruimanager', handleEditorUiManager);

    eventBusRef.current = eventBus;
    linkServiceRef.current = linkService;
    pdfViewerRef.current = pdfViewer;

    return () => {
      eventBus.off('pagesinit', handlePagesInit);
      eventBus.off('pagechanging', handlePageChanging);
      eventBus.off('scalechanging', handleScaleChanging);
      eventBus.off('annotationeditoruimanager', handleEditorUiManager);
      pdfViewerRef.current = null;
      linkServiceRef.current = null;
      eventBusRef.current = null;
      uiManagerRef.current = null;
    };
  }, [containerRef]);

  useEffect(() => {
    if (!viewerRef.current) {
      return;
    }

    const observer = new ResizeObserver(() => {
      measurePageLayouts();
    });
    const mutationObserver = new MutationObserver(() => {
      measurePageLayouts();
      if (!viewerRef.current) {
        return;
      }
      viewerRef.current.querySelectorAll<HTMLElement>('.page[data-page-number]').forEach((pageElement) => {
        observer.observe(pageElement);
      });
    });

    observer.observe(viewerRef.current);
    viewerRef.current.querySelectorAll<HTMLElement>('.page[data-page-number]').forEach((pageElement) => {
      observer.observe(pageElement);
    });
    mutationObserver.observe(viewerRef.current, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['style', 'data-loaded'],
    });
    measurePageLayouts();

    return () => {
      mutationObserver.disconnect();
      observer.disconnect();
    };
  }, [pdfUrl, zoom]);

  useEffect(() => {
    const pdfViewer = pdfViewerRef.current;
    const linkService = linkServiceRef.current;
    if (!pdfViewer || !linkService) {
      return;
    }

    let disposed = false;
    hasInitialScaleRef.current = false;
    uiManagerRef.current = null;
    setIsLoading(true);

    const previousDocument = pdfDocumentRef.current;
    pdfDocumentRef.current = null;
    pdfViewer.setDocument(null as never);
    linkService.setDocument(null as never);
    previousDocument?.destroy();

    const loadingTask = getDocument(pdfUrl);
    loadingTask.promise.then((pdfDocument) => {
      if (disposed) {
        pdfDocument.destroy();
        return;
      }
      pdfDocumentRef.current = pdfDocument;
      onPageCountChangeRef.current(pdfDocument.numPages);
      linkService.setDocument(pdfDocument);
      pdfViewer.setDocument(pdfDocument);
      setIsLoading(false);
    }).catch(() => {
      if (disposed) {
        return;
      }
      onPageCountChangeRef.current(1);
      setIsLoading(false);
    });

    return () => {
      disposed = true;
      loadingTask.destroy();
      pdfViewer.setDocument(null as never);
      linkService.setDocument(null as never);
      const currentDocument = pdfDocumentRef.current;
      pdfDocumentRef.current = null;
      currentDocument?.destroy();
      setIsLoading(false);
    };
  }, [pdfUrl]);

  useEffect(() => {
    const pdfViewer = pdfViewerRef.current;
    if (!pdfViewer || !pdfDocumentRef.current) {
      return;
    }

    const safePage = Math.max(1, Math.min(currentPage, pdfViewer.pagesCount || 1));
    if (pdfViewer.currentPageNumber !== safePage) {
      pdfViewer.currentPageNumber = safePage;
    }
  }, [currentPage]);

  useEffect(() => {
    const pdfViewer = pdfViewerRef.current;
    if (!pdfViewer || !pdfDocumentRef.current || !hasInitialScaleRef.current) {
      return;
    }

    const targetScale = zoom / 100;
    if (!Number.isFinite(targetScale) || targetScale <= 0) {
      return;
    }
    if (Math.abs(pdfViewer.currentScale - targetScale) > 0.001) {
      pdfViewer.currentScale = targetScale;
    }
  }, [zoom]);

  useEffect(() => {
    const pdfViewer = pdfViewerRef.current;
    const eventBus = eventBusRef.current;
    if (!pdfViewer || !eventBus || !pdfDocumentRef.current) {
      return;
    }

    const nextMode = activeTool === 'add-text'
      ? AnnotationEditorType.FREETEXT
      : activeTool === 'draw'
      ? AnnotationEditorType.INK
      : activeTool === 'text-highlight' || activeTool === 'highlight'
        ? AnnotationEditorType.HIGHLIGHT
        : AnnotationEditorType.NONE;

    if (pdfViewer.annotationEditorMode.mode !== nextMode) {
      pdfViewer.annotationEditorMode = { mode: nextMode };
    }

    if (activeTool === 'add-text') {
      applyFreeTextDefaults();
    }
    if (activeTool === 'draw') {
      applyInkDefaults();
    }
    if (activeTool === 'text-highlight' || activeTool === 'highlight') {
      applyHighlightDefaults();
    }
  }, [activeTool, drawHighlightColor, drawHighlightOpacity, drawHighlightSize, textHighlightColor, textInsertColor, textInsertFontSize]);

  useEffect(() => {
    if (!viewerRef.current) {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      if (
        !(event.target instanceof Element)
        || !rootRef.current?.contains(event.target)
        || event.button !== 0
      ) {
        return;
      }

      if (event.target.closest('.custom-pdf-overlay-toolbar')) {
        return;
      }

      const resizeHandle = event.target.closest<HTMLElement>('[data-custom-annotation-resize-id]');
      if (resizeHandle) {
        const annotationId = resizeHandle.dataset.customAnnotationResizeId;
        const annotation = customAnnotationsRef.current.find((item) => item.id === annotationId);
        const pageNumber = Number(resizeHandle.dataset.pageNumber ?? '0');
        const pageLayout = getPageLayout(pageNumber);
        if (!annotation || !pageLayout) {
          return;
        }

        const bounds = normalizeAnnotationBounds(annotation);
        resizeAnnotationRef.current = {
          annotationId: annotation.id,
          pointerId: event.pointerId,
          origin: annotation,
          snapshot: customAnnotationsRef.current.map((item) => ({ ...item })),
          pageNumber,
          pageWidth: pageLayout.width,
          pageHeight: pageLayout.height,
          left: bounds.left,
          top: bounds.top,
          width: Math.max(bounds.width, 0.0001),
          height: Math.max(bounds.height, 0.0001),
          aspectRatio: Math.max(bounds.width, 0.0001) / Math.max(bounds.height, 0.0001),
        };
        setSelectedCustomAnnotationId(annotation.id);
        event.preventDefault();
        return;
      }

      const selectedAnnotation = event.target.closest<HTMLElement>('[data-custom-annotation-id]');
      if (selectedAnnotation) {
        const annotationId = selectedAnnotation.dataset.customAnnotationId;
        const annotation = customAnnotationsRef.current.find((item) => item.id === annotationId);
        const pageNumber = Number(selectedAnnotation.dataset.pageNumber ?? '0');
        const pageLayout = getPageLayout(pageNumber);
        if (!annotation || !pageLayout) {
          return;
        }

        setSelectedCustomAnnotationId(annotation.id);
        dragAnnotationRef.current = {
          annotationId: annotation.id,
          pointerId: event.pointerId,
          origin: annotation,
          snapshot: customAnnotationsRef.current.map((item) => ({ ...item })),
          pageNumber,
          pageWidth: pageLayout.width,
          pageHeight: pageLayout.height,
          startClientX: event.clientX,
          startClientY: event.clientY,
        };
        event.preventDefault();
        return;
      }

      if (activeTool === 'sign' && signatureAsset) {
        const pageElement = getPageElementFromPoint(event.clientX, event.clientY);
        if (!pageElement) {
          return;
        }

        const pageNumber = Number(pageElement.dataset.pageNumber ?? '0');
        if (!pageNumber) {
          return;
        }

        const point = getNormalizedPoint(event.clientX, event.clientY, pageElement);
        const nextAnnotation = createSignatureAnnotation(signatureAsset, pageNumber, point.x, point.y);
        if (!nextAnnotation) {
          return;
        }

        commitCustomAnnotations((prev) => [...prev, nextAnnotation]);
        setSelectedCustomAnnotationId(nextAnnotation.id);
        event.preventDefault();
        return;
      }

      if (!isShapeTool(activeTool)) {
        if (!(event.target.closest('.annotationEditorLayer, .annotationLayer, .textLayer, .custom-pdf-overlay-toolbar'))) {
          setSelectedCustomAnnotationId(null);
        }
        return;
      }

      if (event.target.closest('.freeTextEditor, .inkEditor, .highlightEditor, .stampEditor, .signatureEditor, .editToolbar')) {
        return;
      }

      const pageElement = getPageElementFromPoint(event.clientX, event.clientY);
      if (!pageElement) {
        return;
      }

      const pageNumber = Number(pageElement.dataset.pageNumber ?? '0');
      if (!pageNumber) {
        return;
      }

      const point = getNormalizedPoint(event.clientX, event.clientY, pageElement);
      const nextDraft: CustomAnnotation = {
        id: createAnnotationId(),
        kind: activeTool,
        pageNumber,
        startX: point.x,
        startY: point.y,
        endX: point.x,
        endY: point.y,
        color: drawHighlightColor,
        opacity: getShapeOpacity(),
        strokeWidth: getShapeThickness(),
      };

      draftCreationRef.current = {
        pageNumber,
        tool: activeTool,
        startX: point.x,
        startY: point.y,
      };
      setDraftAnnotation(nextDraft);
      setSelectedCustomAnnotationId(nextDraft.id);
      event.preventDefault();
    };

    const handlePointerMove = (event: PointerEvent) => {
      const resizeState = resizeAnnotationRef.current;
      if (resizeState) {
        const pageElement = viewerRef.current?.querySelector<HTMLElement>(`.page[data-page-number="${resizeState.pageNumber}"]`);
        if (!pageElement) {
          return;
        }

        const point = getNormalizedPoint(event.clientX, event.clientY, pageElement);
        setCustomAnnotations((prev) => prev.map((annotation) => (
          annotation.id === resizeState.annotationId
            ? resizeAnnotationFromHandle(
                annotation,
                point.x,
                point.y,
                annotation.kind === 'signature',
              )
            : annotation
        )));
        event.preventDefault();
        return;
      }

      const dragState = dragAnnotationRef.current;
      if (dragState) {
        const deltaX = (event.clientX - dragState.startClientX) / dragState.pageWidth;
        const deltaY = (event.clientY - dragState.startClientY) / dragState.pageHeight;
        setCustomAnnotations((prev) => prev.map((annotation) => {
          if (annotation.id !== dragState.annotationId) {
            return annotation;
          }

          const bounds = normalizeAnnotationBounds(dragState.origin);
          const width = bounds.width;
          const height = bounds.height;
          const nextLeft = clamp(bounds.left + deltaX, 0, 1 - width);
          const nextTop = clamp(bounds.top + deltaY, 0, 1 - height);
          const offsetX = dragState.origin.startX - bounds.left;
          const offsetY = dragState.origin.startY - bounds.top;
          return {
            ...annotation,
            startX: nextLeft + offsetX,
            startY: nextTop + offsetY,
            endX: nextLeft + offsetX + (dragState.origin.endX - dragState.origin.startX),
            endY: nextTop + offsetY + (dragState.origin.endY - dragState.origin.startY),
          };
        }));
        event.preventDefault();
        return;
      }

      const draftState = draftCreationRef.current;
      if (!draftState) {
        return;
      }

      const pageElement = viewerRef.current?.querySelector<HTMLElement>(`.page[data-page-number="${draftState.pageNumber}"]`);
      if (!pageElement) {
        return;
      }

      const point = getNormalizedPoint(event.clientX, event.clientY, pageElement);
      setDraftAnnotation((prev) => (
        prev
          ? {
              ...prev,
              endX: point.x,
              endY: point.y,
              color: drawHighlightColor,
              opacity: getShapeOpacity(),
              strokeWidth: getShapeThickness(),
            }
          : prev
      ));
      event.preventDefault();
    };

    const handlePointerUp = () => {
      const resizeState = resizeAnnotationRef.current;
      const dragState = dragAnnotationRef.current;
      resizeAnnotationRef.current = null;
      dragAnnotationRef.current = null;

      if (resizeState) {
        finalizeCustomLiveMutation(resizeState.snapshot);
      }
      if (dragState) {
        finalizeCustomLiveMutation(dragState.snapshot);
      }

      const draftState = draftCreationRef.current;
      const currentDraft = draftAnnotationRef.current;
      if (!draftState || !currentDraft) {
        draftCreationRef.current = null;
        return;
      }

      const bounds = normalizeAnnotationBounds(currentDraft);
      draftCreationRef.current = null;
      if (bounds.width < 0.005 && bounds.height < 0.005) {
        setDraftAnnotation(null);
        return;
      }

      commitCustomAnnotations((prev) => [...prev, currentDraft]);
      setSelectedCustomAnnotationId(currentDraft.id);
      setDraftAnnotation(null);
    };

    document.addEventListener('pointerdown', handlePointerDown, { capture: true });
    document.addEventListener('pointermove', handlePointerMove, { capture: true });
    document.addEventListener('pointerup', handlePointerUp, { capture: true });

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, { capture: true });
      document.removeEventListener('pointermove', handlePointerMove, { capture: true });
      document.removeEventListener('pointerup', handlePointerUp, { capture: true });
      draftCreationRef.current = null;
      dragAnnotationRef.current = null;
      resizeAnnotationRef.current = null;
    };
  }, [
    activeTool,
    drawHighlightColor,
    drawHighlightOpacity,
    drawHighlightSize,
    pageLayouts,
    signatureAsset,
  ]);

  useEffect(() => {
    if (!signatureAsset || !signaturePlacementRequest || handledSignaturePlacementRef.current === signaturePlacementRequest) {
      return;
    }

    const pageNumber = Math.max(1, currentPage);
    const nextAnnotation = createSignatureAnnotation(signatureAsset, pageNumber, 0.5, 0.18);
    if (!nextAnnotation) {
      return;
    }

    handledSignaturePlacementRef.current = signaturePlacementRequest;
    commitCustomAnnotations((prev) => [...prev, nextAnnotation]);
    setSelectedCustomAnnotationId(nextAnnotation.id);
  }, [currentPage, pageLayouts, signatureAsset, signaturePlacementRequest]);

  useEffect(() => {
    const eventBus = eventBusRef.current;
    if (!viewerCommand) {
      return;
    }

    if (viewerCommand.type === 'download') {
      const pdfDocument = pdfDocumentRef.current;
      if (!pdfDocument) {
        return;
      }

      const downloadOriginal = async () => {
        const response = await fetch(pdfUrl);
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = downloadFileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      };

      const downloadAnnotated = async () => {
        if (pdfDocument.annotationStorage.size <= 0) {
          await downloadOriginal();
          return;
        }

        const data = await pdfDocument.saveDocument();
        const blob = new Blob([data], { type: 'application/pdf' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = downloadFileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      };

      void downloadAnnotated();
      return;
    }

    if (!eventBus) {
      return;
    }

    if (viewerCommand.type === 'undo' && customUndoStackRef.current.length && lastHistorySourceRef.current === 'custom') {
      const previousAnnotations = customUndoStackRef.current.pop();
      if (previousAnnotations) {
        customRedoStackRef.current.push(customAnnotationsRef.current.map((annotation) => ({ ...annotation })));
        lastUndoSourceRef.current = 'custom';
        setCustomAnnotations(previousAnnotations.map((annotation) => ({ ...annotation })));
      }
      return;
    }

    if (viewerCommand.type === 'redo' && customRedoStackRef.current.length && lastUndoSourceRef.current === 'custom') {
      const nextAnnotations = customRedoStackRef.current.pop();
      if (nextAnnotations) {
        customUndoStackRef.current.push(customAnnotationsRef.current.map((annotation) => ({ ...annotation })));
        lastHistorySourceRef.current = 'custom';
        setCustomAnnotations(nextAnnotations.map((annotation) => ({ ...annotation })));
      }
      return;
    }

    lastHistorySourceRef.current = 'pdfjs';
    lastUndoSourceRef.current = 'pdfjs';
    eventBus.dispatch('editingaction', {
      source: pdfViewerRef.current,
      name: viewerCommand.type,
    });
  }, [downloadFileName, pdfUrl, viewerCommand]);

  useEffect(() => {
    if (activeTool !== 'eraser') {
      erasingRef.current = false;
      erasedEditorIdsRef.current.clear();
      return;
    }

    const deleteEditorAtPoint = (clientX: number, clientY: number) => {
      const uiManager = uiManagerRef.current;
      if (!uiManager && !viewerRef.current) {
        return;
      }

      const radius = eraserSize / 2;
      const hitEditors: any[] = [];
      if (uiManager) {
        for (let pageIndex = 0; pageIndex < (pdfViewerRef.current?.pagesCount ?? 0); pageIndex += 1) {
          for (const editor of uiManager.getEditors(pageIndex)) {
            if (editor.deleted || !editor.div) {
              continue;
            }
            const isInk = editor.editorType === 'ink';
            const isFreeHighlight = editor.editorType === 'highlight' && editor.div.classList.contains('free');
            if (!isInk && !isFreeHighlight) {
              continue;
            }
            const rect = editor.div.getBoundingClientRect();
            const withinBounds = (
              clientX >= rect.left - radius &&
              clientX <= rect.right + radius &&
              clientY >= rect.top - radius &&
              clientY <= rect.bottom + radius
            );
            if (!withinBounds) {
              continue;
            }
            hitEditors.push(editor);
          }
        }
      }

      for (const editor of hitEditors) {
        const id = String(editor.id ?? '');
        if (erasedEditorIdsRef.current.has(id)) {
          continue;
        }
        erasedEditorIdsRef.current.add(id);
        uiManager.unselectAll();
        lastHistorySourceRef.current = 'pdfjs';
        lastUndoSourceRef.current = null;
        editor.remove();
      }

      const customHitIds = Array.from(
        viewerRef.current?.querySelectorAll<HTMLElement>('[data-custom-annotation-id]') ?? [],
      ).flatMap((element) => {
        const rect = element.getBoundingClientRect();
        const withinBounds = (
          clientX >= rect.left - radius &&
          clientX <= rect.right + radius &&
          clientY >= rect.top - radius &&
          clientY <= rect.bottom + radius
        );
        return withinBounds && element.dataset.customAnnotationId
          ? [element.dataset.customAnnotationId]
          : [];
      });

      if (customHitIds.length) {
        commitCustomAnnotations((prev) => prev.filter((annotation) => !customHitIds.includes(annotation.id)));
        if (customHitIds.includes(selectedCustomAnnotationId ?? '')) {
          setSelectedCustomAnnotationId(null);
        }
      }
    };

    const handlePointerDown = (event: PointerEvent) => {
      if (!(event.target instanceof Node) || !rootRef.current?.contains(event.target)) {
        return;
      }
      erasingRef.current = true;
      erasedEditorIdsRef.current.clear();
      deleteEditorAtPoint(event.clientX, event.clientY);
      event.preventDefault();
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (!erasingRef.current) {
        return;
      }
      deleteEditorAtPoint(event.clientX, event.clientY);
      event.preventDefault();
    };

    const stopErasing = () => {
      erasingRef.current = false;
      erasedEditorIdsRef.current.clear();
    };

    document.addEventListener('pointerdown', handlePointerDown, { capture: true });
    document.addEventListener('pointermove', handlePointerMove, { capture: true });
    document.addEventListener('pointerup', stopErasing, { capture: true });
    window.addEventListener('blur', stopErasing);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, { capture: true });
      document.removeEventListener('pointermove', handlePointerMove, { capture: true });
      document.removeEventListener('pointerup', stopErasing, { capture: true });
      window.removeEventListener('blur', stopErasing);
      stopErasing();
    };
  }, [activeTool, eraserSize]);

  useEffect(() => {
    if (activeTool !== 'text-highlight') {
      return;
    }

    const tryHighlightSelection = () => {
      const selection = document.getSelection();
      const uiManager = uiManagerRef.current;
      if (!selection || selection.isCollapsed || !viewerRef.current || !uiManager) {
        return;
      }
      const anchorElement = selection.anchorNode instanceof Element
        ? selection.anchorNode
        : selection.anchorNode?.parentElement;
      if (!anchorElement || !viewerRef.current.contains(anchorElement)) {
        return;
      }
      const textLayer = anchorElement.closest('.textLayer') as HTMLElement | null;
      const pageElement = anchorElement.closest('.page') as HTMLElement | null;
      const pageNumber = Number(pageElement?.dataset.pageNumber ?? 0);
      const pageIndex = Math.max(0, pageNumber - 1);
      const boxes = uiManager.getSelectionBoxes(textLayer);
      if (!boxes?.length) {
        return;
      }

      applyHighlightDefaults();
      const existingHighlightIds = new Set<string>();
      for (const editor of uiManager.getEditors(pageIndex)) {
        if (editor.editorType === 'highlight' && !editor.deleted) {
          existingHighlightIds.add(String(editor.id ?? ''));
        }
      }

      const matchingEditor = findMatchingHighlightEditor(pageIndex, boxes);
      if (matchingEditor) {
        if ((matchingEditor.color ?? '').toUpperCase() !== textHighlightColor.toUpperCase()) {
          matchingEditor.updateParams(AnnotationEditorParamsType.HIGHLIGHT_COLOR, textHighlightColor);
        }
        selection.removeAllRanges();
        return;
      }

      uiManager.highlightSelection('toolbar');
    };

    const handleMouseUp = (event: MouseEvent) => {
      if (!(event.target instanceof Node) || !viewerRef.current?.contains(event.target)) {
        return;
      }
      window.requestAnimationFrame(tryHighlightSelection);
    };

    const handleKeyUp = () => {
      window.requestAnimationFrame(tryHighlightSelection);
    };

    document.addEventListener('mouseup', handleMouseUp);
    document.addEventListener('keyup', handleKeyUp);
    return () => {
      document.removeEventListener('mouseup', handleMouseUp);
      document.removeEventListener('keyup', handleKeyUp);
    };
  }, [activeTool, textHighlightColor]);

  const renderCustomAnnotation = (annotation: CustomAnnotation, pageLayout: PageLayout) => {
    const bounds = normalizeAnnotationBounds(annotation);
    const left = bounds.left * pageLayout.width;
    const top = bounds.top * pageLayout.height;
    const width = Math.max(bounds.width * pageLayout.width, annotation.kind === 'signature' ? 24 : 8);
    const height = Math.max(bounds.height * pageLayout.height, annotation.kind === 'signature' ? 24 : 8);
    const startX = (annotation.startX - bounds.left) * pageLayout.width;
    const startY = (annotation.startY - bounds.top) * pageLayout.height;
    const endX = (annotation.endX - bounds.left) * pageLayout.width;
    const endY = (annotation.endY - bounds.top) * pageLayout.height;
    const isSelected = selectedCustomAnnotationId === annotation.id;

    const sharedBoxSx = {
      position: 'absolute',
      left,
      top,
      width,
      height,
      pointerEvents: 'auto',
      cursor: 'move',
    } as const;

    if (annotation.kind === 'signature') {
      return (
        <Box
          key={annotation.id}
          className="custom-pdf-overlay-item"
          data-custom-annotation-id={annotation.id}
          data-page-number={annotation.pageNumber}
          sx={{
            ...sharedBoxSx,
            border: isSelected ? '1px solid rgba(103, 80, 164, 0.7)' : '1px solid transparent',
            borderRadius: '8px',
            boxShadow: isSelected ? '0 0 0 2px rgba(103, 80, 164, 0.14)' : 'none',
            userSelect: 'none',
          }}
        >
          <Box
            component="img"
            src={annotation.assetSrc}
            alt=""
            draggable={false}
            sx={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              opacity: annotation.opacity,
              pointerEvents: 'none',
              userSelect: 'none',
            }}
          />
          {isSelected && (
            <Box
              className="custom-pdf-overlay-handle"
              data-custom-annotation-resize-id={annotation.id}
              data-page-number={annotation.pageNumber}
              sx={{
                position: 'absolute',
                right: -7,
                bottom: -7,
                width: 14,
                height: 14,
                borderRadius: '50%',
                border: '2px solid #6750A4',
                backgroundColor: '#FFFBFE',
                boxShadow: '0 1px 3px rgba(0,0,0,0.18)',
                cursor: 'nwse-resize',
                pointerEvents: 'auto',
              }}
            />
          )}
        </Box>
      );
    }

    const polygonPoints = [
      `${width * 0.5},0`,
      `${width},${height * 0.38}`,
      `${width * 0.81},${height}`,
      `${width * 0.19},${height}`,
      `0,${height * 0.38}`,
    ].join(' ');

    return (
      <Box
        key={annotation.id}
        className="custom-pdf-overlay-item"
        data-custom-annotation-id={annotation.id}
        data-page-number={annotation.pageNumber}
        sx={{
          ...sharedBoxSx,
          overflow: 'visible',
          border: isSelected ? '1px dashed rgba(103, 80, 164, 0.55)' : '1px solid transparent',
        }}
      >
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${Math.max(width, 1)} ${Math.max(height, 1)}`}
          style={{ overflow: 'visible', display: 'block' }}
        >
          {annotation.kind === 'line' && (
            <line
              x1={startX}
              y1={startY}
              x2={endX}
              y2={endY}
              stroke={annotation.color}
              strokeWidth={annotation.strokeWidth}
              strokeLinecap="round"
              opacity={annotation.opacity}
            />
          )}
          {annotation.kind === 'arrow' && (
            <g opacity={annotation.opacity}>
              <defs>
                <marker
                  id={`arrow-head-${annotation.id}`}
                  markerWidth="10"
                  markerHeight="10"
                  refX="8"
                  refY="5"
                  orient="auto"
                  markerUnits="strokeWidth"
                >
                  <path d="M0,0 L10,5 L0,10 z" fill={annotation.color} />
                </marker>
              </defs>
              <line
                x1={startX}
                y1={startY}
                x2={endX}
                y2={endY}
                stroke={annotation.color}
                strokeWidth={annotation.strokeWidth}
                strokeLinecap="round"
                markerEnd={`url(#arrow-head-${annotation.id})`}
              />
            </g>
          )}
          {annotation.kind === 'box' && (
            <rect
              x={0}
              y={0}
              width={Math.max(width - annotation.strokeWidth, 1)}
              height={Math.max(height - annotation.strokeWidth, 1)}
              rx="2"
              fill="none"
              stroke={annotation.color}
              strokeWidth={annotation.strokeWidth}
              opacity={annotation.opacity}
            />
          )}
          {annotation.kind === 'circle' && (
            <ellipse
              cx={width / 2}
              cy={height / 2}
              rx={Math.max((width - annotation.strokeWidth) / 2, 1)}
              ry={Math.max((height - annotation.strokeWidth) / 2, 1)}
              fill="none"
              stroke={annotation.color}
              strokeWidth={annotation.strokeWidth}
              opacity={annotation.opacity}
            />
          )}
          {annotation.kind === 'polygon' && (
            <polygon
              points={polygonPoints}
              fill="none"
              stroke={annotation.color}
              strokeWidth={annotation.strokeWidth}
              opacity={annotation.opacity}
            />
          )}
        </svg>
        {isSelected && (
          <Box
            className="custom-pdf-overlay-handle"
            data-custom-annotation-resize-id={annotation.id}
            data-page-number={annotation.pageNumber}
            sx={{
              position: 'absolute',
              right: -7,
              bottom: -7,
              width: 14,
              height: 14,
              borderRadius: '50%',
              border: '2px solid #6750A4',
              backgroundColor: '#FFFBFE',
              boxShadow: '0 1px 3px rgba(0,0,0,0.18)',
              cursor: 'nwse-resize',
              pointerEvents: 'auto',
            }}
          />
        )}
      </Box>
    );
  };

  const selectedCustomAnnotation = customAnnotations.find((annotation) => annotation.id === selectedCustomAnnotationId) ?? null;
  const selectedCustomAnnotationLayout = selectedCustomAnnotation
    ? getPageLayout(selectedCustomAnnotation.pageNumber)
    : null;

  return (
    <Box
      ref={rootRef}
      sx={{
        position: 'relative',
        minHeight: '100%',
        width: '100%',
        '& .pdfViewer': {
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          padding: '24px 0 96px',
        },
        '& .pdfViewer .page': {
          margin: '0 0 24px',
          border: 'none',
          borderRadius: 0,
          boxShadow: '0 1px 2px rgba(0,0,0,0.12), 0 8px 24px rgba(0,0,0,0.08)',
          backgroundColor: '#FFFFFF',
        },
        '& .pdfViewer .canvasWrapper': {
          overflow: 'hidden',
        },
        '& .pdfViewer .textLayer': {
          inset: 0,
          userSelect: activeTool === 'highlight' || activeTool === 'draw' || isShapeTool(activeTool) || activeTool === 'sign' ? 'none' : 'text',
          pointerEvents: activeTool === 'text-highlight' ? 'none' : 'auto',
        },
        '& .pdfViewer .textLayer :is(span, br)': {
          cursor: activeTool === 'text-highlight' ? 'text' : 'auto',
          pointerEvents: activeTool === 'text-highlight' ? 'auto' : 'none',
        },
        '& .pdfViewer .annotationEditorLayer': {
          cursor: activeTool === 'draw' || activeTool === 'eraser' || isShapeTool(activeTool) || activeTool === 'sign'
            ? 'crosshair'
            : activeTool === 'text-highlight'
              ? 'text'
              : 'auto',
        },
        '& .pdfViewer .annotationEditorLayer .editToolbar': {
          zIndex: 3,
        },
        '& .pdfViewer .annotationEditorLayer .highlightEditor > .editToolbar': {
          '--editor-toolbar-bg-color': '#FFFBFE',
          '--editor-toolbar-border-color': 'rgba(121, 116, 126, 0.28)',
          '--editor-toolbar-fg-color': '#1D1B20',
          '--editor-toolbar-hover-fg-color': '#1D1B20',
          '--editor-toolbar-hover-bg-color': 'rgba(103, 80, 164, 0.08)',
          backgroundColor: '#FFFBFE',
          border: '1px solid rgba(121, 116, 126, 0.28)',
          borderRadius: '12px',
          boxShadow: '0 2px 6px rgba(0,0,0,0.18)',
          padding: '4px',
        },
        '& .pdfViewer .annotationEditorLayer .highlightEditor > .editToolbar .buttons': {
          gap: '2px',
        },
        '& .pdfViewer .annotationEditorLayer .highlightEditor > .editToolbar .colorPicker': {
          width: '24px',
          height: '24px',
          minWidth: '24px',
          minHeight: '24px',
          borderRadius: '999px',
          backgroundColor: 'transparent',
        },
        '& .pdfViewer .annotationEditorLayer .highlightEditor > .editToolbar .colorPicker::after': {
          display: 'none',
        },
        '& .pdfViewer .annotationEditorLayer .highlightEditor > .editToolbar .divider': {
          height: '16px',
          margin: '0 2px',
          backgroundColor: 'rgba(121, 116, 126, 0.22)',
        },
        '& .pdfViewer .annotationEditorLayer .highlightEditor > .editToolbar button': {
          width: '24px',
          height: '24px',
          minWidth: '24px',
          minHeight: '24px',
          borderRadius: '8px',
        },
        '& .pdfViewer .annotationEditorLayer .highlightEditor > .editToolbar button:hover': {
          backgroundColor: 'rgba(103, 80, 164, 0.08)',
        },
        '& .pdfViewer .annotationEditorLayer .highlightEditor > .editToolbar .deleteButton': {
          color: '#1D1B20',
        },
        '& .pdfViewer .annotationEditorLayer .highlightEditor > .editToolbar .deleteButton::before': {
          backgroundColor: '#1D1B20 !important',
        },
        '& .pdfViewer .annotationEditorLayer .highlightEditor > .editToolbar .highlightButton': {
          color: '#1D1B20',
        },
        '& .pdfViewer .annotationEditorLayer .highlightEditor > .editToolbar .highlightButton::before': {
          backgroundColor: '#1D1B20 !important',
        },
      }}
    >
      <div ref={viewerRef} className="pdfViewer" />
      <Box
        sx={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          zIndex: 4,
        }}
      >
        {pageLayouts.map((pageLayout) => (
          <Box
            key={pageLayout.pageNumber}
            sx={{
              position: 'absolute',
              left: pageLayout.left,
              top: pageLayout.top,
              width: pageLayout.width,
              height: pageLayout.height,
              pointerEvents: 'none',
            }}
          >
            {customAnnotations
              .filter((annotation) => annotation.pageNumber === pageLayout.pageNumber)
              .map((annotation) => renderCustomAnnotation(annotation, pageLayout))}
            {draftAnnotation?.pageNumber === pageLayout.pageNumber && renderCustomAnnotation(draftAnnotation, pageLayout)}
          </Box>
        ))}
        {selectedCustomAnnotation && selectedCustomAnnotationLayout && (
          <Box
            className="custom-pdf-overlay-toolbar"
            sx={{
              position: 'absolute',
              left: (normalizeAnnotationBounds(selectedCustomAnnotation).right * selectedCustomAnnotationLayout.width) + selectedCustomAnnotationLayout.left + 8,
              top: (normalizeAnnotationBounds(selectedCustomAnnotation).top * selectedCustomAnnotationLayout.height) + selectedCustomAnnotationLayout.top,
              display: 'flex',
              alignItems: 'center',
              gap: 0.5,
              px: 0.75,
              py: 0.5,
              borderRadius: '12px',
              border: '1px solid rgba(121, 116, 126, 0.28)',
              backgroundColor: '#FFFBFE',
              boxShadow: '0 2px 6px rgba(0,0,0,0.18)',
              pointerEvents: 'auto',
            }}
          >
            <Box
              component="button"
              type="button"
              onClick={() => {
                commitCustomAnnotations((prev) => prev.filter((annotation) => annotation.id !== selectedCustomAnnotation.id));
                setSelectedCustomAnnotationId(null);
              }}
              sx={{
                width: 24,
                height: 24,
                border: 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: '8px',
                backgroundColor: 'transparent',
                color: '#1D1B20',
                cursor: 'pointer',
                '&:hover': {
                  backgroundColor: 'rgba(103, 80, 164, 0.08)',
                },
              }}
            >
              <DeleteOutline sx={{ fontSize: 18 }} />
            </Box>
          </Box>
        )}
      </Box>
      {isLoading && (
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
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 40,
              height: 40,
              borderRadius: '50%',
              backgroundColor: 'rgba(255, 255, 255, 0.92)',
              boxShadow: '0 1px 3px rgba(0,0,0,0.14)',
            }}
          >
            <CircularProgress size={20} />
          </Box>
        </Box>
      )}
    </Box>
  );
}
