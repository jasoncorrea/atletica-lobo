import type { VercelRequest, VercelResponse } from '@vercel/node';
import { extractDeclarationInfo } from '../server/gemini.ts';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { text, images } = req.body ?? {};
    const hasValidText = typeof text === 'string' && text.trim().length > 0;
    const hasValidImages =
      Array.isArray(images) &&
      images.length > 0 &&
      images.every((img: unknown) => typeof img === 'string');

    if (!hasValidText && !hasValidImages) {
      return res.status(400).json({ error: 'Conteúdo não fornecido' });
    }

    const result = await extractDeclarationInfo(
      hasValidText ? text : undefined,
      hasValidImages ? images : undefined
    );
    res.status(200).json(result);
  } catch (error: any) {
    console.error('Extraction error:', error);
    const status =
      typeof error?.status === 'number' && error.status >= 400 && error.status < 600
        ? error.status
        : 500;
    res.status(status).json({ error: error?.message || 'Erro na extração' });
  }
}
