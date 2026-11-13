'use client';

import { Portal } from '@/components/Portal';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { COUPLE_ART, CoupleArt, CoupleArtKey } from '@/components/CoupleArt';
import { fileToDataUrl } from '@/lib/image';
import { newItemId } from '@/lib/scrapbook';
import { ScrapItem, ScrapPage, ScrapPaper } from '@/types/domain';
import { Doodle, DOODLES, DoodleKey } from './Doodle';
import { ScrapPageView } from './ScrapPageView';

interface ScrapEditorProps {
  title: string;
  initial: ScrapPage;
  /** The auto-generated layout, for "start over". */
  fallback: ScrapPage;
  onCancel: () => void;
  onSave: (page: ScrapPage) => Promise<void>;
}

type Panel = null | 'sticker' | 'doodle' | 'paper' | 'text' | 'color';

const PAPERS: Array<{ v: ScrapPaper; l: string }> = [
  { v: 'cream', l: 'Giấy kem' },
  { v: 'blush', l: 'Hồng phấn' },
  { v: 'grid', l: 'Ô li' },
  { v: 'kraft', l: 'Giấy kraft' },
  { v: 'night', l: 'Đêm' },
];
const STICKERS: CoupleArtKey[] = ['hug', 'love', 'selfie', 'cheers', 'adventure', 'shy', 'sulk', 'girl', 'boy'];
const COLORS = ['#221429', '#FC322A', '#7F5BFD', '#1D92FD', '#2E9E42', '#FFD366', '#FF9EB5', '#FFFCF3'];

type Drag =
  | { mode: 'move'; id: string; sx: number; sy: number; ox: number; oy: number }
  | { mode: 'rotate'; id: string }
  | { mode: 'resize'; id: string; d0: number; w0: number };

export function ScrapEditor({ title, initial, fallback, onCancel, onSave }: ScrapEditorProps) {
  const [page, setPage] = useState<ScrapPage>(initial);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [askDiscard, setAskDiscard] = useState(false);
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const pageRef = useRef(page);
  pageRef.current = page;
  const dirty = JSON.stringify(page) !== JSON.stringify(initial);

  const selected = page.items.find((i) => i.id === selectedId) || null;
  const topZ = page.items.reduce((m, i) => Math.max(m, i.z), 0);

  const patchItem = useCallback((id: string, patch: Partial<ScrapItem>) => {
    setPage((p) => ({ ...p, items: p.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) }));
  }, []);

  function addItem(item: Omit<ScrapItem, 'id' | 'z'>) {
    const it: ScrapItem = { ...item, id: newItemId(), z: topZ + 1 };
    setPage((p) => ({ ...p, items: [...p.items, it] }));
    setSelectedId(it.id);
    return it;
  }

  // Pointer drags run on window so a fast finger never "loses" the item.
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const d = dragRef.current;
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!d || !rect) return;
      const item = pageRef.current.items.find((i) => i.id === d.id);
      if (!item) return;
      if (d.mode === 'move') {
        patchItem(d.id, {
          x: Math.max(-5, Math.min(105, d.ox + ((e.clientX - d.sx) / rect.width) * 100)),
          y: Math.max(-5, Math.min(105, d.oy + ((e.clientY - d.sy) / rect.height) * 100)),
        });
      } else {
        const cx = rect.left + (item.x / 100) * rect.width;
        const cy = rect.top + (item.y / 100) * rect.height;
        if (d.mode === 'rotate') {
          let deg = (Math.atan2(e.clientY - cy, e.clientX - cx) * 180) / Math.PI + 90;
          if (deg > 180) deg -= 360;
          // Gentle snap to straight when close, which is where people usually aim.
          if (Math.abs(deg) < 4) deg = 0;
          patchItem(d.id, { rot: Math.round(deg) });
        } else {
          const dist = Math.hypot(e.clientX - cx, e.clientY - cy);
          patchItem(d.id, { w: Math.max(6, Math.min(110, (d.w0 * dist) / Math.max(8, d.d0))) });
        }
      }
    };
    const onUp = () => {
      dragRef.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [patchItem]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea')) return;
      if (e.key === 'Escape') {
        if (panel) setPanel(null);
        else if (selectedId) setSelectedId(null);
        else if (dirty) setAskDiscard(true);
        else onCancel();
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) {
        e.preventDefault();
        setPage((p) => ({ ...p, items: p.items.filter((i) => i.id !== selectedId) }));
        setSelectedId(null);
      }
    };
    document.addEventListener('keydown', onKey);
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.documentElement.style.overflow = prev;
    };
  }, [panel, selectedId, dirty, onCancel]);

  function startMove(item: ScrapItem, e: React.PointerEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest('.scrap-handle')) return;
    e.preventDefault();
    setSelectedId(item.id);
    if (item.kind === 'text') setPanel((p) => (p === 'text' ? p : null));
    dragRef.current = { mode: 'move', id: item.id, sx: e.clientX, sy: e.clientY, ox: item.x, oy: item.y };
  }

  function startHandle(item: ScrapItem, mode: 'rotate' | 'resize', e: React.PointerEvent) {
    e.preventDefault();
    e.stopPropagation();
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    if (mode === 'rotate') dragRef.current = { mode, id: item.id };
    else {
      const cx = rect.left + (item.x / 100) * rect.width;
      const cy = rect.top + (item.y / 100) * rect.height;
      dragRef.current = { mode, id: item.id, d0: Math.hypot(e.clientX - cx, e.clientY - cy), w0: item.w };
    }
  }

  async function pickPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const src = await fileToDataUrl(file, { maxSide: 900, quality: 0.8 });
      addItem({ kind: 'photo', x: 50, y: 45, w: 52, rot: Math.round(Math.random() * 10 - 5), src });
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function save() {
    setSaving(true);
    setError(null);
    try {
      await onSave(page);
    } catch (err) {
      setError((err as Error).message || 'Chưa lưu được trang. Thử lại nhé.');
      setSaving(false);
    }
  }

  return (
    <Portal>
    <div className="scrap-editor" role="dialog" aria-modal="true" aria-label={`Trang trí trang ${title}`}>
      <header className="scrap-editor-bar">
        <button type="button" className="tactile-btn ghost" onClick={() => (dirty ? setAskDiscard(true) : onCancel())}>
          Hủy
        </button>
        <h2 className="display-title scrap-editor-title">{title}</h2>
        <button type="button" className="tactile-btn hot" onClick={save} disabled={saving || !dirty}>
          {saving ? 'Đang lưu…' : 'Lưu trang'}
        </button>
      </header>

      <div
        className="scrap-editor-stage"
        onPointerDown={(e) => {
          if (e.target === e.currentTarget) {
            setSelectedId(null);
            setPanel(null);
          }
        }}
      >
        <div
          ref={canvasRef}
          className="scrap-editor-canvas"
          onPointerDown={(e) => {
            if ((e.target as HTMLElement).classList.contains('scrap-page')) {
              setSelectedId(null);
              setPanel(null);
            }
          }}
          onDoubleClick={(e) => {
            if ((e.target as HTMLElement).closest('.kind-text')) setPanel('text');
          }}
        >
          <ScrapPageView
            page={page}
            selectedId={selectedId}
            onItemPointerDown={startMove}
            renderHandles={(it) => (
              <>
                <span
                  className="scrap-handle rotate"
                  role="slider"
                  aria-label="Xoay"
                  aria-valuenow={it.rot}
                  onPointerDown={(e) => startHandle(it, 'rotate', e)}
                />
                <span
                  className="scrap-handle resize"
                  role="slider"
                  aria-label="Phóng to thu nhỏ"
                  aria-valuenow={Math.round(it.w)}
                  onPointerDown={(e) => startHandle(it, 'resize', e)}
                />
              </>
            )}
          />
        </div>
      </div>

      {error && (
        <p className="form-alert scrap-editor-error" role="alert">
          {error}
        </p>
      )}

      {panel && (
        <div className="scrap-panel" role="region" aria-label="Tùy chọn">
          {panel === 'sticker' && (
            <div className="scrap-picker">
              {STICKERS.map((k) => (
                <button
                  key={k}
                  type="button"
                  className="scrap-pick"
                  aria-label={COUPLE_ART[k].alt}
                  onClick={() => {
                    addItem({ kind: 'sticker', x: 50, y: 50, w: 40, rot: 0, src: k });
                    setPanel(null);
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <CoupleArt art={k} decorative loading="lazy" />
                </button>
              ))}
            </div>
          )}
          {panel === 'doodle' && (
            <div className="scrap-picker">
              {(Object.keys(DOODLES) as DoodleKey[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  className="scrap-pick doodle"
                  aria-label={DOODLES[k].label}
                  onClick={() => {
                    addItem({ kind: 'doodle', x: 50, y: 50, w: k === 'tape' || k === 'arrow' || k === 'squiggle' ? 30 : 16, rot: 0, src: k });
                    setPanel(null);
                  }}
                >
                  <Doodle name={k} />
                </button>
              ))}
            </div>
          )}
          {panel === 'paper' && (
            <div className="chip-group">
              {PAPERS.map((p) => (
                <button
                  key={p.v}
                  type="button"
                  className={`chip paper-chip paper-${p.v} ${page.paper === p.v ? 'is-on' : ''}`}
                  onClick={() => setPage((pg) => ({ ...pg, paper: p.v }))}
                >
                  {p.l}
                </button>
              ))}
            </div>
          )}
          {panel === 'text' && selected?.kind === 'text' && (
            <div className="scrap-text-edit">
              <label htmlFor="scrap-text" className="visually-hidden">
                Nội dung chữ
              </label>
              <textarea
                id="scrap-text"
                className="text-input"
                rows={2}
                autoFocus
                value={selected.text || ''}
                onChange={(e) => patchItem(selected.id, { text: e.target.value })}
              />
              <div className="chip-group small">
                {(
                  [
                    ['hand', 'Viết tay'],
                    ['serif', 'Tiêu đề'],
                    ['sans', 'Gọn gàng'],
                  ] as const
                ).map(([f, l]) => (
                  <button
                    key={f}
                    type="button"
                    className={`chip font-${f} ${selected.font === f ? 'is-on' : ''}`}
                    onClick={() => patchItem(selected.id, { font: f })}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>
          )}
          {panel === 'color' && selected && (
            <div className="scrap-colors">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`scrap-swatch ${selected.color === c ? 'is-on' : ''}`}
                  style={{ background: c }}
                  aria-label={`Màu ${c}`}
                  onClick={() => patchItem(selected.id, { color: c })}
                />
              ))}
            </div>
          )}
        </div>
      )}

      <nav className="scrap-toolbar" aria-label="Công cụ trang trí">
        {selected ? (
          <>
            {selected.kind === 'text' && (
              <button type="button" className="tool-btn" onClick={() => setPanel(panel === 'text' ? null : 'text')}>
                Sửa chữ
              </button>
            )}
            {(selected.kind === 'text' || selected.kind === 'doodle') && (
              <button type="button" className="tool-btn" onClick={() => setPanel(panel === 'color' ? null : 'color')}>
                Màu
              </button>
            )}
            <button type="button" className="tool-btn" onClick={() => patchItem(selected.id, { z: topZ + 1 })}>
              Lên trên cùng
            </button>
            <button
              type="button"
              className="tool-btn"
              onClick={() => addItem({ ...selected, x: selected.x + 4, y: selected.y + 4 })}
            >
              Nhân đôi
            </button>
            <button
              type="button"
              className="tool-btn danger-text"
              onClick={() => {
                setPage((p) => ({ ...p, items: p.items.filter((i) => i.id !== selected.id) }));
                setSelectedId(null);
                setPanel(null);
              }}
            >
              Xóa
            </button>
            <button type="button" className="tool-btn" onClick={() => setSelectedId(null)}>
              Xong
            </button>
          </>
        ) : (
          <>
            <button type="button" className="tool-btn" onClick={() => fileRef.current?.click()}>
              Ảnh
            </button>
            <button type="button" className="tool-btn" onClick={() => setPanel(panel === 'sticker' ? null : 'sticker')}>
              Sticker
            </button>
            <button
              type="button"
              className="tool-btn"
              onClick={() => {
                addItem({ kind: 'text', x: 50, y: 50, w: 60, rot: 0, text: 'Viết gì đó…', font: 'hand' });
                setPanel('text');
              }}
            >
              Chữ
            </button>
            <button type="button" className="tool-btn" onClick={() => setPanel(panel === 'doodle' ? null : 'doodle')}>
              Hình vẽ
            </button>
            <button type="button" className="tool-btn" onClick={() => setPanel(panel === 'paper' ? null : 'paper')}>
              Giấy
            </button>
            <button
              type="button"
              className="tool-btn"
              onClick={() => {
                setPage(fallback);
                setSelectedId(null);
              }}
            >
              Bố cục gốc
            </button>
          </>
        )}
        <input ref={fileRef} type="file" accept="image/*" className="visually-hidden" tabIndex={-1} onChange={pickPhoto} />
      </nav>

      {askDiscard && (
        <div className="scrap-discard" role="alertdialog" aria-label="Bỏ thay đổi?">
          <p>Bỏ những gì vừa trang trí?</p>
          <div className="sheet-actions">
            <button type="button" className="tactile-btn ghost" onClick={() => setAskDiscard(false)} autoFocus>
              Tiếp tục sửa
            </button>
            <button type="button" className="tactile-btn danger" onClick={onCancel}>
              Bỏ thay đổi
            </button>
          </div>
        </div>
      )}
    </div>
    </Portal>
  );
}
