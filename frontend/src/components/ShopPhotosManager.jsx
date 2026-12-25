import React, { useState } from "react";
import { addShopPhotos, deleteShopPhoto, photoUrl } from "../services/api";
import { useLang } from "../i18n";
import { PhotoTile, AddPhotoTile } from "./PhotoPicker";
import { MIN_PHOTOS, MAX_PHOTOS, MAX_PHOTO_MB } from "../shopVerification";

// The logged-in shop's saved photos. Changes are uploaded straight away.
// onUpdated(user) receives the shop with its new photo list.
const ShopPhotosManager = ({ shopkeeper, onUpdated }) => {
  const { t, errorText } = useLang();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const photos = shopkeeper.photos || [];

  const run = async (action) => {
    setBusy(true);
    setError("");
    try {
      onUpdated(await action());
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const handleAdd = (files) => {
    const room = MAX_PHOTOS - photos.length;
    const chosen = files.slice(0, room);
    if (chosen.some((f) => f.size > MAX_PHOTO_MB * 1024 * 1024)) {
      setError(t("v.photoSize"));
      return;
    }
    if (chosen.length) run(() => addShopPhotos(chosen));
  };

  return (
    <div>
      <div className="grid grid-cols-3 gap-3">
        {photos.map((photo) => (
          <PhotoTile
            key={photo.id}
            src={photoUrl(photo.url)}
            busy={busy}
            // The shop must always keep at least MIN_PHOTOS photos
            onRemove={photos.length > MIN_PHOTOS ? () => run(() => deleteShopPhoto(photo.id)) : null}
          />
        ))}
        {photos.length < MAX_PHOTOS && <AddPhotoTile busy={busy} onFiles={handleAdd} />}
      </div>
      <p className="mt-2 text-xs text-gray-500">
        {t("photos.count", { n: photos.length })}
        {photos.length <= MIN_PHOTOS && photos.length > 0 && ` · ${t("photos.minNote")}`}
      </p>
      {error && (
        <p className="mt-3 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-sm font-medium">{error}</p>
      )}
    </div>
  );
};

export default ShopPhotosManager;
