import React, { useEffect, useMemo, useRef } from "react";
import { useLang } from "../i18n";
import { MAX_PHOTOS } from "../shopVerification";

// Square photo with a remove (×) button
export const PhotoTile = ({ src, onRemove, busy }) => {
  const { t } = useLang();
  return (
    <div className="relative aspect-square rounded-2xl overflow-hidden border border-gray-100 bg-gray-50">
      <img src={src} alt="" className="w-full h-full object-cover" />
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          disabled={busy}
          aria-label={t("photos.remove")}
          className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-white/90 text-gray-700 font-bold shadow hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
        >
          ×
        </button>
      )}
    </div>
  );
};

// "+ Add photo" tile that opens the phone camera or gallery
export const AddPhotoTile = ({ onFiles, busy, multiple = true }) => {
  const { t } = useLang();
  const inputRef = useRef(null);
  return (
    <button
      type="button"
      onClick={() => inputRef.current?.click()}
      disabled={busy}
      className="aspect-square rounded-2xl border-2 border-dashed border-gray-200 text-sm font-bold text-gray-500 hover:border-purple-300 hover:text-purple-600 disabled:opacity-50 flex flex-col items-center justify-center gap-1"
    >
      <span className="text-2xl">📷</span>
      {busy ? t("photos.uploading") : t("photos.add")}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple={multiple}
        className="hidden"
        onChange={(e) => {
          onFiles(Array.from(e.target.files || []));
          e.target.value = ""; // lets the same file be picked again after removing it
        }}
      />
    </button>
  );
};

// Photos picked on this device but not uploaded yet (used while registering).
// value: array of File; onChange(newArray)
const PhotoPicker = ({ value, onChange }) => {
  const previews = useMemo(() => value.map((file) => URL.createObjectURL(file)), [value]);
  useEffect(() => () => previews.forEach((url) => URL.revokeObjectURL(url)), [previews]);

  return (
    <div className="grid grid-cols-3 gap-3">
      {previews.map((src, i) => (
        <PhotoTile key={src} src={src} onRemove={() => onChange(value.filter((_, j) => j !== i))} />
      ))}
      {value.length < MAX_PHOTOS && (
        <AddPhotoTile onFiles={(files) => onChange([...value, ...files].slice(0, MAX_PHOTOS))} />
      )}
    </div>
  );
};

export default PhotoPicker;
