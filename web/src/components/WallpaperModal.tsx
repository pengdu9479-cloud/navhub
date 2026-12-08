import { useRef, useState, type ChangeEvent } from 'react';
import type { Wallpaper } from '../types';
import { WALLPAPERS } from '../wallpapers';
import { Modal } from './Modal';
import { useToast } from './Toast';
import { ApiError } from '../api';
import { IconCheck, IconUpload } from '../icons';

interface WallpaperModalProps {
  current: Wallpaper;
  onClose: () => void;
  onApply: (wallpaper: Wallpaper) => Promise<void>;
  onUpload: (dataUrl: string) => Promise<void>;
}

export function WallpaperModal({ current, onClose, onApply, onUpload }: WallpaperModalProps) {
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);

  async function apply(wallpaper: Wallpaper) {
    setBusy(true);
    try {
      await onApply(wallpaper);
    } catch (error) {
      toast(error instanceof ApiError ? error.message : '壁纸切换失败', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp)$/i.test(file.type)) {
      toast('只支持 PNG / JPEG / WebP 图片', 'error');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      toast('图片不能超过 8MB', 'error');
      return;
    }

    setUploading(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('读取图片失败'));
        reader.readAsDataURL(file);
      });
      await onUpload(dataUrl);
      toast('壁纸已更新', 'success');
    } catch (error) {
      toast(error instanceof ApiError ? error.message : '壁纸上传失败', 'error');
    } finally {
      setUploading(false);
    }
  }

  const isSelected = (type: Wallpaper['type'], value: string) =>
    current.type === type && (type !== 'preset' || current.value === value);

  return (
    <Modal
      title="桌面壁纸"
      subtitle="选一张喜欢的背景，卡片、侧栏和面板会变成磨砂玻璃效果。"
      onClose={onClose}
      width={720}
      footer={
        <button type="button" className="btn btn-primary" onClick={onClose}>
          完成
        </button>
      }
    >
      <div className="wallpaper-grid">
        <button
          type="button"
          className={`wallpaper-item wallpaper-none ${isSelected('none', '') ? 'is-active' : ''}`}
          onClick={() => void apply({ type: 'none', value: '' })}
          disabled={busy}
        >
          <span className="wallpaper-thumb" />
          <span className="wallpaper-name">无壁纸</span>
          {isSelected('none', '') ? <IconCheck size={15} className="wallpaper-check" /> : null}
        </button>

        {WALLPAPERS.map((preset) => (
          <button
            type="button"
            key={preset.id}
            className={`wallpaper-item ${isSelected('preset', preset.id) ? 'is-active' : ''}`}
            onClick={() => void apply({ type: 'preset', value: preset.id })}
            disabled={busy}
          >
            <span className="wallpaper-thumb" style={{ backgroundImage: preset.thumb }} />
            <span className="wallpaper-name">{preset.name}</span>
            {isSelected('preset', preset.id) ? <IconCheck size={15} className="wallpaper-check" /> : null}
          </button>
        ))}

        <button
          type="button"
          className={`wallpaper-item wallpaper-upload ${current.type === 'custom' ? 'is-active' : ''}`}
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
        >
          <span className="wallpaper-thumb">
            <IconUpload size={20} />
            <small>{uploading ? '上传中…' : '上传图片'}</small>
          </span>
          <span className="wallpaper-name">{current.type === 'custom' ? '自定义壁纸' : '自定义'}</span>
        </button>

        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          hidden
          onChange={(event) => void handleFile(event)}
        />
      </div>

      <p className="wallpaper-hint">支持 JPG / PNG / WebP，最大 8MB。图片保存在 NAS 的 data/wallpapers 目录。</p>
    </Modal>
  );
}
