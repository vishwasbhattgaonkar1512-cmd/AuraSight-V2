// Gzip helpers (native CompressionStream). Used so a full page of OCR text still
// fits in a handful of QR codes. Payloads are tagged by the gzip magic bytes
// (0x1f 0x8b), so older uncompressed passports still decrypt.
async function gzip(bytes: Uint8Array): Promise<Uint8Array | null> {
  if (typeof CompressionStream === 'undefined') return null;
  const stream = new Blob([bytes as any]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function gunzip(bytes: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('This browser cannot open compressed passports. Please update your browser.');
  }
  const stream = new Blob([bytes as any]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export class QRPassport {
  private async deriveKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
    const enc = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey(
      'raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveKey']
    );
    return crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: salt as any, iterations: 100000, hash: 'SHA-256' },
      keyMaterial,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  async encryptPayload(data: unknown, passphrase: string): Promise<string> {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await this.deriveKey(passphrase, salt);
    const enc = new TextEncoder();
    const raw = enc.encode(JSON.stringify(data));
    const zipped = await gzip(raw);
    const plaintext = zipped && zipped.length < raw.length ? zipped : raw;
    const ciphertext = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv }, key, plaintext as any
    );
    // Pack salt + iv + ciphertext into one base64 string
    const combined = new Uint8Array(salt.length + iv.length + ciphertext.byteLength);
    combined.set(salt as any, 0);
    combined.set(iv, salt.length);
    combined.set(new Uint8Array(ciphertext), salt.length + iv.length);
    return btoa(String.fromCharCode(...combined));
  }

  // Cheap size check (no key derivation): length of the base64 string that
  // encryptPayload would produce for this data.
  async estimateEncryptedLength(data: unknown): Promise<number> {
    const raw = new TextEncoder().encode(JSON.stringify(data));
    const zipped = await gzip(raw);
    const bodyLen = zipped && zipped.length < raw.length ? zipped.length : raw.length;
    return Math.ceil((16 + 12 + bodyLen + 16) / 3) * 4; // salt + iv + body + GCM tag
  }

  async decryptPayload(encryptedBase64: string, passphrase: string): Promise<unknown> {
    const combined = Uint8Array.from(atob(encryptedBase64), c => c.charCodeAt(0));
    const salt = combined.slice(0, 16);
    const iv = combined.slice(16, 28);
    const ciphertext = combined.slice(28);
    const key = await this.deriveKey(passphrase, salt);
    const plaintext = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv }, key, ciphertext
    );
    let bytes = new Uint8Array(plaintext);
    if (bytes[0] === 0x1f && bytes[1] === 0x8b) bytes = await gunzip(bytes) as any;
    return JSON.parse(new TextDecoder().decode(bytes));
  }

  // Chunk a long base64 string into multiple QR-sized pieces if needed.
  // QR codes reliably hold ~1-2KB of alphanumeric data at medium error
  // correction; chunk at 1500 chars to be safe, and prefix each chunk
  // with "n/total:" so the scanner can reassemble in order.
  chunkForQR(payload: string, maxChunkSize = 1500): string[] {
    const chunks: string[] = [];
    for (let i = 0; i < payload.length; i += maxChunkSize) {
      chunks.push(payload.slice(i, i + maxChunkSize));
    }
    return chunks.map((c, i) => `${i + 1}/${chunks.length}:${c}`);
  }

  reassembleFromChunks(chunks: string[]): string {
    const sorted = chunks
      .map(c => {
        const [header, ...rest] = c.split(':');
        const [idx] = header.split('/').map(Number);
        return { idx, data: rest.join(':') };
      })
      .sort((a, b) => a.idx - b.idx);
    return sorted.map(s => s.data).join('');
  }
}


