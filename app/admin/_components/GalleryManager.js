'use client';
import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/lib/supabase';

function IconUpload({ cls = 'w-4 h-4' }) { return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1M16 12l-4-4-4 4M12 8v8" /></svg>; }
function IconTrash({ cls = 'w-4 h-4' }) { return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a1 1 0 011-1h4a1 1 0 011 1v2" /></svg>; }
function IconCheck({ cls = 'w-4 h-4' }) { return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>; }
function IconGrip({ cls = 'w-4 h-4' }) { return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><circle cx="9" cy="6" r="1.2" /><circle cx="9" cy="12" r="1.2" /><circle cx="9" cy="18" r="1.2" /><circle cx="15" cy="6" r="1.2" /><circle cx="15" cy="12" r="1.2" /><circle cx="15" cy="18" r="1.2" /></svg>; }
function IconImage({ cls = 'w-10 h-10' }) { return <svg className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="M21 15l-5-5L5 21" /></svg>; }

const MAX_FILE_BYTES = 8 * 1024 * 1024; // 8MB raw upload cap, before compression
const MAX_DIMENSION  = 1600;            // px — downscale anything larger
const JPEG_QUALITY    = 0.85;

// Downscales large images client-side before upload (canvas-based — no extra dependency).
// SVGs and anything already under MAX_DIMENSION pass through untouched.
function compressImage(file) {
  return new Promise((resolve) => {
    if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') { resolve(file); return; }
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width <= MAX_DIMENSION && height <= MAX_DIMENSION) { resolve(file); return; }
      const scale = MAX_DIMENSION / Math.max(width, height);
      width = Math.round(width * scale);
      height = Math.round(height * scale);
      const canvas = document.createElement('canvas');
      canvas.width = width; canvas.height = height;
      canvas.getContext('2d').drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => resolve(blob ? new File([blob], file.name, { type: 'image/jpeg' }) : file),
        'image/jpeg', JPEG_QUALITY
      );
    };
    img.onerror = () => resolve(file);
    img.src = url;
  });
}

// public-assets is a public bucket — the stored image_url is always the full public URL,
// so the storage path has to be derived back out of it to delete the underlying file.
function storagePathFromUrl(url) {
  const marker = '/public-assets/';
  const idx = url.indexOf(marker);
  return idx === -1 ? null : url.slice(idx + marker.length);
}

export default function GalleryManager() {
  const [photos, setPhotos]     = useState([]);
  const [loading, setLoading]   = useState(true);
  const [uploading, setUploading] = useState(false);
  const [toast, setToast]       = useState('');
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [dragIndex, setDragIndex] = useState(null);
  const [savingCaptionId, setSavingCaptionId] = useState(null);
  const fileInputRef = useRef(null);

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(''), 3000); };

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from('gallery_photos').select('*').order('sort_order');
    setPhotos(data || []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { alert('Please choose an image file.'); if (fileInputRef.current) fileInputRef.current.value = ''; return; }
    if (file.size > MAX_FILE_BYTES) { alert('Image is too large (max 8MB).'); if (fileInputRef.current) fileInputRef.current.value = ''; return; }

    setUploading(true);
    try {
      const compressed = await compressImage(file);
      const ext  = (file.name.split('.').pop() || 'jpg').toLowerCase();
      const path = `gallery/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
      const { error: upErr } = await supabase.storage.from('public-assets').upload(path, compressed, { upsert: true });
      if (upErr) throw new Error(upErr.message);
      const { data: urlData } = supabase.storage.from('public-assets').getPublicUrl(path);

      const nextOrder = photos.length ? Math.max(...photos.map(p => p.sort_order)) + 1 : 0;
      const { data: row, error: insErr } = await supabase
        .from('gallery_photos')
        .insert({ image_url: urlData.publicUrl, sort_order: nextOrder })
        .select()
        .single();
      if (insErr) throw new Error(insErr.message);

      setPhotos(prev => [...prev, row]);
      showToast('Photo uploaded.');
    } catch (err) {
      alert('Upload failed: ' + err.message);
    }
    setUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDelete = async (photo) => {
    const storagePath = storagePathFromUrl(photo.image_url);
    if (storagePath) {
      const { error: removeErr } = await supabase.storage.from('public-assets').remove([storagePath]);
      if (removeErr) console.error('[gallery] storage file delete failed (row will still be removed):', removeErr.message);
    }
    const { error } = await supabase.from('gallery_photos').delete().eq('id', photo.id);
    if (error) { alert('Delete failed: ' + error.message); return; }
    setPhotos(prev => prev.filter(p => p.id !== photo.id));
    setConfirmDelete(null);
    showToast('Photo deleted.');
  };

  const handleCaptionChange = (id, caption) => {
    setPhotos(prev => prev.map(p => (p.id === id ? { ...p, caption } : p)));
  };

  const handleCaptionSave = async (photo) => {
    setSavingCaptionId(photo.id);
    await supabase.from('gallery_photos').update({ caption: photo.caption || null }).eq('id', photo.id);
    setSavingCaptionId(null);
  };

  // ── Drag-and-drop reorder (native HTML5 DnD — no extra dependency) ──────────
  const handleDragStart = (idx) => setDragIndex(idx);
  const handleDragOver  = (e) => e.preventDefault();
  const handleDrop = async (idx) => {
    if (dragIndex === null || dragIndex === idx) { setDragIndex(null); return; }
    const reordered = [...photos];
    const [moved] = reordered.splice(dragIndex, 1);
    reordered.splice(idx, 0, moved);
    setDragIndex(null);
    setPhotos(reordered);
    await Promise.all(reordered.map((p, i) => supabase.from('gallery_photos').update({ sort_order: i }).eq('id', p.id)));
    showToast('Order updated.');
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#1f140f]">Photo Gallery</h2>
          <p className="text-sm text-gray-500">Manages the carousel on the public homepage. Drag thumbnails to reorder.</p>
        </div>
        <div>
          <input ref={fileInputRef} type="file" accept="image/*" onChange={handleUpload} className="hidden" id="gallery-upload-input" />
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="flex items-center gap-1.5 bg-[#ea580c] text-white px-4 py-2.5 rounded-lg font-semibold text-sm hover:bg-[#c2410c] transition disabled:opacity-50"
          >
            <IconUpload cls="w-4 h-4" /> {uploading ? 'Uploading…' : 'Upload Photo'}
          </button>
        </div>
      </div>

      {toast && (
        <div className="flex items-center gap-2 bg-green-50 border border-green-200 text-green-700 text-sm font-semibold px-4 py-2.5 rounded-lg">
          <IconCheck cls="w-4 h-4" /> {toast}
        </div>
      )}

      {loading ? (
        <p className="text-center text-gray-400 py-12">Loading photos…</p>
      ) : photos.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
          <IconImage cls="w-10 h-10 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-400 mb-1">No photos yet.</p>
          <p className="text-sm text-gray-400">Upload your first photo to start the homepage gallery.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {photos.map((photo, idx) => (
            <div
              key={photo.id}
              draggable
              onDragStart={() => handleDragStart(idx)}
              onDragOver={handleDragOver}
              onDrop={() => handleDrop(idx)}
              className={`bg-white rounded-xl border overflow-hidden shadow-sm transition cursor-move ${dragIndex === idx ? 'opacity-40' : 'border-gray-200'}`}
            >
              <div className="relative h-36 bg-gray-100">
                <img src={photo.image_url} alt={photo.caption || 'Gallery photo'} className="w-full h-full object-cover" />
                <div className="absolute top-1.5 left-1.5 bg-black/40 text-white rounded p-1">
                  <IconGrip cls="w-3.5 h-3.5" />
                </div>
                <button
                  onClick={() => setConfirmDelete(photo)}
                  className="absolute top-1.5 right-1.5 bg-black/50 hover:bg-red-600 text-white rounded p-1.5 transition"
                  title="Delete photo"
                >
                  <IconTrash cls="w-3.5 h-3.5" />
                </button>
              </div>
              <input
                type="text"
                placeholder="Add a caption…"
                value={photo.caption || ''}
                onChange={e => handleCaptionChange(photo.id, e.target.value)}
                onBlur={() => handleCaptionSave(photo)}
                className="w-full text-xs p-2 border-0 border-t border-gray-100 focus:outline-none focus:bg-orange-50"
              />
              {savingCaptionId === photo.id && <p className="text-[10px] text-gray-400 px-2 pb-1">Saving…</p>}
            </div>
          ))}
        </div>
      )}

      {confirmDelete && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setConfirmDelete(null)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6" onClick={e => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-[#1f140f] mb-2">Delete this photo?</h3>
            <p className="text-sm text-gray-500 mb-6">This removes it from the homepage gallery and deletes the file. This cannot be undone.</p>
            <div className="flex gap-2">
              <button onClick={() => setConfirmDelete(null)} className="flex-1 px-4 py-2.5 border border-gray-300 text-gray-700 rounded-lg font-semibold text-sm hover:bg-gray-50 transition">Cancel</button>
              <button onClick={() => handleDelete(confirmDelete)} className="flex-1 px-4 py-2.5 bg-red-600 text-white rounded-lg font-semibold text-sm hover:bg-red-700 transition">Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
