export type DSteemModule = typeof import('@blazeapps/dsteem');
export type BufferConstructor = typeof import('buffer').Buffer;

let cachedBuffer: BufferConstructor | null = null;
let inflightBuffer: Promise<BufferConstructor> | null = null;

let cachedDSteem: DSteemModule | null = null;
let inflightDSteem: Promise<DSteemModule> | null = null;

export function loadBuffer(): Promise<BufferConstructor> {
  if (cachedBuffer) return Promise.resolve(cachedBuffer);
  if (typeof window !== 'undefined' && (window as any).Buffer) {
    cachedBuffer = (window as any).Buffer as BufferConstructor;
    return Promise.resolve(cachedBuffer);
  }
  if (!inflightBuffer) {
    inflightBuffer = import('buffer')
      .then((mod) => {
        const Buf = mod.Buffer;
        cachedBuffer = Buf;
        if (typeof window !== 'undefined' && typeof (window as any).Buffer === 'undefined') {
          (window as any).Buffer = Buf;
        }
        return Buf;
      })
      .catch((err) => {
        inflightBuffer = null;
        throw err;
      });
  }
  return inflightBuffer;
}

export function getLoadedDSteem(): DSteemModule | null {
  return cachedDSteem;
}

export async function loadDSteem(): Promise<DSteemModule> {
  if (cachedDSteem) return cachedDSteem;
  if (!inflightDSteem) {
    inflightDSteem = Promise.all([loadBuffer(), import('@blazeapps/dsteem')])
      .then(([, mod]) => {
        cachedDSteem = mod;
        return mod;
      })
      .catch((err) => {
        inflightDSteem = null;
        throw err;
      });
  }
  return inflightDSteem;
}
