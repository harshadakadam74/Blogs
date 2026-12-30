import { useState } from "react";
import { Feather } from "lucide-react";
import appwriteService from "../services/api";

function EditorialImage({ fileId, alt = "", className = "", imageClassName = "", loading = "lazy" }) {
  const [failedFileId, setFailedFileId] = useState(null);
  const hasImage = Boolean(fileId) && failedFileId !== fileId;

  return (
    <div className={`relative overflow-hidden bg-[var(--surface-muted)] ${className}`}>
      {hasImage ? (
        <img
          src={appwriteService.getFilePreview(fileId)}
          alt={alt}
          loading={loading}
          onError={() => setFailedFileId(fileId)}
          className={`absolute inset-0 h-full w-full object-cover ${imageClassName}`}
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
          <Feather className="h-10 w-10 text-[var(--gold)]/70" strokeWidth={1} />
        </div>
      )}
    </div>
  );
}

export default EditorialImage;
