import type { Context, Next } from 'hono';

const MIN_SIZE_TO_COMPRESS = 1024; // 1KB

/**
 * Middleware de compressão de respostas
 */
export async function compressionMiddleware(c: Context, next: Next) {
  await next();

  const response = c.res;
  const contentType = response.headers.get('content-type') || '';

  // Apenas comprime JSON e texto
  if (!contentType.includes('application/json') && !contentType.includes('text/')) {
    return;
  }

  // Verifica se o cliente aceita compressão
  const acceptEncoding = c.req.header('accept-encoding') || '';
  if (!acceptEncoding.includes('gzip') && !acceptEncoding.includes('deflate')) {
    return;
  }

  // Lê o body da resposta
  const body = await response.clone().text();
  
  // Apenas comprime se o tamanho for maior que o mínimo
  if (body.length < MIN_SIZE_TO_COMPRESS) {
    return;
  }

  // Comprime usando Bun (gzip nativo)
  try {
    // @ts-ignore - Bun global is available at runtime
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const BunGlobal = (globalThis as any).Bun;
    if (BunGlobal && typeof BunGlobal.gzipSync === 'function') {
      const compressed = BunGlobal.gzipSync(new TextEncoder().encode(body));
      
      // Cria nova resposta com conteúdo comprimido
      const newResponse = new Response(compressed, {
        status: response.status,
        statusText: response.statusText,
        headers: {
          ...Object.fromEntries(response.headers.entries()),
          'Content-Encoding': 'gzip',
          'Content-Length': compressed.length.toString(),
        },
      });

      return newResponse;
    }
  } catch (error) {
    // Se falhar, retorna resposta original
    console.warn('Compression failed:', error);
  }
}

