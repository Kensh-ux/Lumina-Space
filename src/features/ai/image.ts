import type { AiAttachment } from './sessions';
import { AI_IMAGE_DATA_URL_MAX_LENGTH } from './sessions';

const MAX_SOURCE_BYTES = 20 * 1024 * 1024;
const MAX_EDGE = 1024;
const FALLBACK_EDGES = [1024, 820, 640, 480];

function createAttachmentId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `image-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('图片读取失败，请换一张试试。'));
    };
    image.src = url;
  });
}

function drawCompressed(
  image: HTMLImageElement,
  maxEdge: number,
  quality: number,
): string {
  const scale = Math.min(1, maxEdge / Math.max(image.naturalWidth, image.naturalHeight));
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('当前浏览器无法压缩图片。');
  }
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, width, height);
  context.drawImage(image, 0, 0, width, height);
  return canvas.toDataURL('image/jpeg', quality);
}

/** 在浏览器里把图片压成 JPEG data URL；超过单张上限时逐档降低尺寸。 */
export async function prepareImage(file: File): Promise<AiAttachment> {
  if (!file.type.startsWith('image/')) {
    throw new Error('只能添加图片文件。');
  }
  if (file.size > MAX_SOURCE_BYTES) {
    throw new Error('图片超过 20MB，请先压缩再添加。');
  }
  const image = await loadImage(file);
  let dataUrl = '';
  for (const edge of FALLBACK_EDGES) {
    dataUrl = drawCompressed(image, Math.min(MAX_EDGE, edge), edge === MAX_EDGE ? 0.74 : 0.66);
    if (dataUrl.length <= AI_IMAGE_DATA_URL_MAX_LENGTH) {
      break;
    }
  }
  if (dataUrl.length > AI_IMAGE_DATA_URL_MAX_LENGTH) {
    throw new Error('图片压缩后仍太大，请换一张小一点的图片。');
  }
  return {
    id: createAttachmentId(),
    name: file.name || '粘贴的图片',
    dataUrl,
  };
}
