import { clearDriveAccessToken, getOrRequestDriveAccessToken } from './firebase';

const DRIVE_FOLDER_NAME = 'E-Rapor Foto Profil';

export interface DriveUploadedPhoto {
  fileId: string;
  fileName: string;
  viewUrl: string;
  permissionShared: boolean;
}

async function processProfileImageToBlob(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Pilih file gambar (JPG, PNG, WEBP, atau GIF).');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Ukuran file gambar maksimal 10 MB.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Gagal membaca file gambar.'));
      el.src = objectUrl;
    });

    const targetSize = 512;
    const canvas = document.createElement('canvas');
    canvas.width = targetSize;
    canvas.height = targetSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Browser tidak mendukung pemrosesan gambar.');
    }

    const naturalW = img.naturalWidth || img.width;
    const naturalH = img.naturalHeight || img.height;
    const srcMin = Math.min(naturalW, naturalH);
    const sx = Math.max(0, (naturalW - srcMin) / 2);
    const sy = Math.max(0, (naturalH - srcMin) / 2);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetSize, targetSize);
    ctx.drawImage(img, sx, sy, srcMin, srcMin, 0, 0, targetSize, targetSize);

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((result) => resolve(result), 'image/jpeg', 0.9);
    });
    if (!blob) {
      throw new Error('Gagal menyiapkan file gambar untuk diunggah.');
    }
    return blob;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function findOrCreateAvatarFolder(accessToken: string): Promise<string | null> {
  try {
    const query = `name='${DRIVE_FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`;
    const listRes = await fetch(
      `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id,name)&spaces=drive`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      }
    );

    if (listRes.status === 401 || listRes.status === 403) {
      throw new DriveAuthError('Token Google Drive tidak memiliki izin atau kedaluwarsa.');
    }
    if (listRes.ok) {
      const listData = (await listRes.json()) as { files?: Array<{ id?: string }> };
      const existingId = listData.files?.[0]?.id;
      if (existingId) return existingId;
    }

    const createRes = await fetch('https://www.googleapis.com/drive/v3/files?fields=id', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: DRIVE_FOLDER_NAME,
        mimeType: 'application/vnd.google-apps.folder',
      }),
    });

    if (createRes.status === 401 || createRes.status === 403) {
      throw new DriveAuthError('Token Google Drive tidak memiliki izin atau kedaluwarsa.');
    }
    if (!createRes.ok) return null;
    const created = (await createRes.json()) as { id?: string };
    return created.id ?? null;
  } catch (err) {
    if (err instanceof DriveAuthError) throw err;
    return null;
  }
}

class DriveAuthError extends Error {}

async function performDriveUpload(
  accessToken: string,
  imageBlob: Blob,
  fileName: string
): Promise<DriveUploadedPhoto> {
  const folderId = await findOrCreateAvatarFolder(accessToken);

  const metadata: { name: string; mimeType: string; parents?: string[] } = {
    name: fileName,
    mimeType: 'image/jpeg',
  };
  if (folderId) {
    metadata.parents = [folderId];
  }

  const boundary = `erapor_drive_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const metadataPart =
    `--${boundary}\r\n` +
    'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
    JSON.stringify(metadata) +
    '\r\n';
  const mediaPartHeader =
    `--${boundary}\r\n` + `Content-Type: ${imageBlob.type || 'image/jpeg'}\r\n\r\n`;
  const closingBoundary = `\r\n--${boundary}--`;

  const multipartBody = new Blob([metadataPart, mediaPartHeader, imageBlob, closingBoundary], {
    type: `multipart/related; boundary=${boundary}`,
  });

  const uploadRes = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: multipartBody,
    }
  );

  if (uploadRes.status === 401 || uploadRes.status === 403) {
    throw new DriveAuthError('Sesi izin Google Drive perlu diperbarui.');
  }

  if (!uploadRes.ok) {
    let detail = '';
    try {
      const errBody = (await uploadRes.json()) as { error?: { message?: string } };
      detail = errBody.error?.message || '';
    } catch {
      // Ignore parse failures
    }
    throw new Error(
      detail
        ? `Gagal mengunggah ke Google Drive: ${detail}`
        : `Gagal mengunggah foto ke Google Drive (HTTP ${uploadRes.status}).`
    );
  }

  const uploaded = (await uploadRes.json()) as { id?: string; name?: string };
  const fileId = uploaded.id?.trim();
  if (!fileId) {
    throw new Error('Google Drive tidak mengembalikan ID file.');
  }

  // Grant read access ("anyone with link") on this uploaded avatar file only so it renders across the app
  let permissionShared = false;
  try {
    const permRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/permissions`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          role: 'reader',
          type: 'anyone',
        }),
      }
    );
    permissionShared = permRes.ok;
  } catch {
    permissionShared = false;
  }

  return {
    fileId,
    fileName: uploaded.name || fileName,
    viewUrl: `https://drive.google.com/file/d/${fileId}/view`,
    permissionShared,
  };
}

export async function uploadProfilePhotoToGoogleDrive(
  file: File
): Promise<DriveUploadedPhoto> {
  const imageBlob = await processProfileImageToBlob(file);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const fileName = `foto-profil-erapor-${stamp}.jpg`;

  let token = await getOrRequestDriveAccessToken(false);
  try {
    return await performDriveUpload(token, imageBlob, fileName);
  } catch (err) {
    if (err instanceof DriveAuthError) {
      clearDriveAccessToken();
      token = await getOrRequestDriveAccessToken(true);
      return await performDriveUpload(token, imageBlob, fileName);
    }
    throw err;
  }
}
