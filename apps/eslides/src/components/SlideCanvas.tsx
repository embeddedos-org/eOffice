import React, { useState, useRef, useCallback } from 'react';
import type { Slide, SlideElement } from '../hooks/usePresentation';

// The elements a browser shows on lines of their own.
const BLOCK_TAG = new RegExp(
  '^(DIV|P|H[1-6]|HGROUP|BLOCKQUOTE|PRE|HR|CENTER|ADDRESS|UL|OL|LI|DL|DT|DD|MENU|DIR|TABLE|TR' +
    '|ARTICLE|ASIDE|HEADER|FOOTER|MAIN|NAV|SEARCH|SECTION|FIGURE|FIGCAPTION|DETAILS|SUMMARY|FORM|FIELDSET|LEGEND)$'
);

/**
 * The text of an edited text box, with its line breaks. Enter puts the new line
 * in a <div> (an empty one holds a <br>), which textContent joins to the line
 * before it. innerText counts those empty lines twice.
 */
function typedText(box: HTMLElement): string {
  let text = '';
  let started = false;
  let breakDue = false; // written only when something follows on the next line

  const add = (part: string) => {
    if (breakDue) text += '\n';
    text += part;
    started = true;
    breakDue = false;
  };
  // A block is on lines of its own. Text that ends in a line break already ended its line.
  const endLine = () => {
    if (started && !text.endsWith('\n')) breakDue = true;
  };
  const walk = (parent: Node) => {
    parent.childNodes.forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        if (node.nodeValue) add(node.nodeValue);
      } else if (node.nodeName === 'BR') {
        add('');
        breakDue = true;
      } else {
        const block = BLOCK_TAG.test(node.nodeName);
        if (block) endLine();
        walk(node);
        if (block) endLine();
      }
    });
  };
  walk(box);
  return text;
}

interface SlideCanvasProps {
  slide: Slide;
  selectedElementId: string | null;
  onSelectElement: (id: string | null) => void;
  onUpdateElement: (id: string, updates: Partial<SlideElement>) => void;
  onAddElement: (type: 'text' | 'shape' | 'image', content: string, extra?: Partial<SlideElement>) => void;
  onUpdateSlideProps: (updates: Partial<Pick<Slide, 'background' | 'transition' | 'notes'>>) => void;
}

export default function SlideCanvas({
  slide,
  selectedElementId,
  onSelectElement,
  onUpdateElement,
  onAddElement,
  onUpdateSlideProps,
}: SlideCanvasProps) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const [dragState, setDragState] = useState<{
    id: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) {
      onSelectElement(null);
    }
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) {
      onAddElement('text', 'Click to edit');
    }
  };

  // ── Drag-and-Drop ──
  const handleMouseDown = useCallback(
    (e: React.MouseEvent, el: SlideElement) => {
      e.preventDefault();
      e.stopPropagation();
      onSelectElement(el.id);
      setDragState({
        id: el.id,
        startX: e.clientX,
        startY: e.clientY,
        origX: el.x,
        origY: el.y,
      });
    },
    [onSelectElement],
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (!dragState || !canvasRef.current) return;
      const rect = canvasRef.current.getBoundingClientRect();
      const dx = ((e.clientX - dragState.startX) / rect.width) * 100;
      const dy = ((e.clientY - dragState.startY) / rect.height) * 100;
      onUpdateElement(dragState.id, {
        x: Math.max(0, Math.min(90, dragState.origX + dx)),
        y: Math.max(0, Math.min(90, dragState.origY + dy)),
      });
    },
    [dragState, onUpdateElement],
  );

  const handleMouseUp = useCallback(() => {
    setDragState(null);
  }, []);

  // ── Shape rendering ──
  const renderShape = (el: SlideElement) => {
    const fill = el.color || '#ea580c';
    switch (el.shapeType) {
      case 'circle':
        return (
          <div
            className="slide-element-shape"
            style={{ background: fill, borderRadius: '50%', width: '100%', height: '100%' }}
          />
        );
      case 'arrow':
        return (
          <svg viewBox="0 0 100 60" className="slide-element-shape" style={{ width: '100%', height: '100%' }}>
            <polygon points="0,20 70,20 70,0 100,30 70,60 70,40 0,40" fill={fill} />
          </svg>
        );
      default: // rectangle
        return (
          <div
            className="slide-element-shape"
            style={{ background: fill, borderRadius: '4px', width: '100%', height: '100%' }}
          />
        );
    }
  };

  // ── Background style ──
  const bgStyle: React.CSSProperties = {};
  if (slide.background) {
    if (slide.background.includes('gradient')) {
      bgStyle.background = slide.background;
    } else {
      bgStyle.backgroundColor = slide.background;
    }
  }

  return (
    <div className="canvas-area">
      <div
        ref={canvasRef}
        className="slide-canvas"
        style={bgStyle}
        onClick={handleCanvasClick}
        onDoubleClick={handleDoubleClick}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      >
        {slide.elements.length === 0 ? (
          <div className="canvas-placeholder">
            <div className="canvas-placeholder-icon">📽️</div>
            <div className="canvas-placeholder-text">Double-click to add text</div>
          </div>
        ) : (
          slide.elements.map((el) => (
            <div
              key={el.id}
              className={`slide-element ${el.id === selectedElementId ? 'selected' : ''} ${dragState?.id === el.id ? 'dragging' : ''}`}
              style={{
                left: `${el.x}%`,
                top: `${el.y}%`,
                width: `${el.width}%`,
                height: `${el.height}%`,
              }}
              onClick={(e) => {
                e.stopPropagation();
                onSelectElement(el.id);
              }}
              onMouseDown={(e) => handleMouseDown(e, el)}
            >
              {el.type === 'text' ? (
                <div
                  className="slide-element-text"
                  contentEditable
                  suppressContentEditableWarning
                  onBlur={(e) =>
                    onUpdateElement(el.id, { content: typedText(e.currentTarget) })
                  }
                  onMouseDown={(e) => e.stopPropagation()}
                  style={{ fontSize: '14px' }}
                >
                  {el.content}
                </div>
              ) : el.type === 'image' ? (
                <img
                  src={el.src}
                  alt={el.content || 'Slide image'}
                  className="slide-element-image"
                  draggable={false}
                />
              ) : (
                renderShape(el)
              )}
              {el.id === selectedElementId && (
                <div className="element-drag-handle" title="Drag to move" />
              )}
            </div>
          ))
        )}
      </div>

      {/* Speaker Notes */}
      <div className="speaker-notes-area">
        <label className="speaker-notes-label">Speaker Notes</label>
        <textarea
          className="speaker-notes-input"
          placeholder="Add speaker notes for this slide…"
          value={slide.notes || ''}
          onChange={(e) => onUpdateSlideProps({ notes: e.target.value })}
        />
      </div>
    </div>
  );
}
