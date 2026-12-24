/* CardVestra local OCR helper. User photos never leave the browser. */
const BASE = new URL('./', import.meta.url);
const asset = name => new URL(name, BASE).href;
const supportedMime = /^image\/(?:png|jpeg|webp|bmp|x-ms-bmp|gif|avif)$/i;
const abortError = () => new DOMException('Texterkennung abgebrochen.', 'AbortError');
const throwIfAborted = signal => { if (signal?.aborted) throw abortError(); };
const notify = (fn,value) => { try { fn?.(value); } catch { /* never affect processing */ } };

export function cardSearchSuggestions(text) {
  const lines=String(text ?? '').split(/\r?\n/).map(x=>x.trim().replace(/\s+/g,' ')).filter(Boolean);
  const codes=[];
  for (const match of lines.join('\n').matchAll(/\b(?:[A-Z]{1,5}\d{1,3}[-_]\d{1,4}[A-Z]?|[A-Z]?\d{1,4}\/\d{1,4})\b/gi)) {
    const code=match[0].toUpperCase(); if(!codes.includes(code)) codes.push(code);
  }
  const name=lines.find(x=>x.length>=3&&x.length<=70&&/\p{L}{2}/u.test(x)&&!/^\d|^(?:BASIC|TRAINER|ENERGY|STAGE\s*\d|HP\b|CARDVESTRA OCR TEST|SYNTHETIC TEST IMAGE)$/i.test(x)&&!codes.some(c=>x.toUpperCase()===c));
  return [...new Set([name,...codes].filter(Boolean))].slice(0,5);
}

async function toCanvas(file, signal) {
  if (!(file instanceof Blob) || !supportedMime.test(file.type) || file.size===0 || file.size>10*1024*1024) throw new Error('Wähle ein JPEG-, PNG-, WebP-, GIF-, BMP- oder AVIF-Bild mit maximal 10 MB.');
  throwIfAborted(signal);
  let bitmap;
  try { bitmap=await createImageBitmap(file); }
  catch { throw new Error('Dieses Bild konnte nicht verarbeitet werden. Bitte wähle ein JPEG oder PNG.'); }
  try {
    throwIfAborted(signal);
    if (!bitmap.width||!bitmap.height||bitmap.width*bitmap.height>40_000_000) throw new Error('Das Bild ist zu groß. Bitte verkleinere es zunächst.');
    const scale=Math.min(1,2048/Math.max(bitmap.width,bitmap.height));
    const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
    const context=canvas.getContext('2d',{alpha:false});if(!context) throw new Error('Bildverarbeitung ist in diesem Browser nicht verfügbar.');
    context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(bitmap,0,0,canvas.width,canvas.height);
    return canvas;
  } finally { bitmap.close(); }
}

/**
 * Recognize visible text locally with a same-origin Web Worker and WASM.
 * User must review and confirm any suggestion. Never uploads an image.
 * Returns { text, confidence, suggestions }, where confidence is OCR confidence,
 * not probability of card identity. One call creates one isolated worker.
 */
export async function recognizeCardPhoto(file,{signal,onProgress,timeoutMs=90_000}={}) {
  if (!globalThis.Worker||!globalThis.WebAssembly||!globalThis.createImageBitmap) throw new Error('Lokale Texterkennung benötigt einen aktuellen Browser.');
  throwIfAborted(signal);
  const canvas=await toCanvas(file,signal);
  let worker,stopped=false,timer,abort,fail;
  const stop=async()=>{if(worker){try{await worker.terminate();}catch{} worker=null;}};
  const guard = new Promise((_,reject)=>{
    fail=error=>{stopped=true;void stop();reject(error);};
    abort=()=>fail(abortError());
    signal?.addEventListener('abort',abort,{once:true});
    if(signal?.aborted) abort();
    timer=setTimeout(()=>{stopped=true;void stop();reject(new Error('Texterkennung hat zu lange gedauert. Versuche ein kleineres Foto oder suche manuell.'));},Math.max(1000,Math.min(180_000,Number(timeoutMs)||90_000)));
  });
  const job = (async()=>{
    notify(onProgress,{status:'initializing',progress:0});
    const library=await import(asset('tesseract.esm.min.js'));
    if(stopped)throw abortError();
    const createWorker=library.createWorker??library.default?.createWorker;
    if(typeof createWorker!=='function') throw new Error('OCR-Modul konnte nicht geladen werden.');
    const pending=await createWorker('eng',1,{
      workerPath:asset('worker.min.js'),
      corePath:asset('tesseract-core-lstm.wasm.js'),
      langPath:BASE.href.replace(/\/$/,''),
      workerBlobURL:false,
      gzip:true,
      logger:message=>{if(!stopped)notify(onProgress,{status:String(message.status||''),progress:Number(message.progress)||0});},
      errorHandler:error=>fail(new Error('OCR-Modul konnte nicht ausgeführt werden: '+String(error).slice(0,160)))
    });
    if(stopped){await pending.terminate();throw abortError();}
    worker=pending;
    await worker.setParameters({tessedit_pageseg_mode:11});
    throwIfAborted(signal);
    const result=await worker.recognize(canvas);
    const text=String(result?.data?.text??'').trim();
    return {text,confidence:Math.max(0,Math.min(100,Number(result?.data?.confidence)||0)),suggestions:cardSearchSuggestions(text)};
  })();
  try { return await Promise.race([job,guard]); }
  finally { stopped=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);await stop(); }
}
