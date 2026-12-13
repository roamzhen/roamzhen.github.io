const details=self.location.search==='?details';
const {atlas,models}=details
  ? (await import('./archive-models.js')).buildDetails()
  : (await import('./riverside.js')).buildWorld();
const bitmap=atlas?.transferToImageBitmap();
const transfer=models.map(model=>model.data.buffer);
if(bitmap) transfer.push(bitmap);
self.postMessage({models,atlas:bitmap},transfer);
