class ModelDownloadError extends Error {
  name = "ModelDownloadError";
}

async function download(url, cache, priority) {
  let response;
  try {
    response = await fetch(url, { cache, priority });
    if (response.ok) return await response.arrayBuffer();
  } catch (cause) {
    if (!(cause instanceof TypeError)) throw cause;
    throw new ModelDownloadError(`Could not download ${url.pathname}`, { cause });
  }

  const message = `${url.pathname} responded with HTTP ${response.status}`;
  if (response.status === 408 || response.status === 429 || response.status >= 500) {
    throw new ModelDownloadError(message);
  }
  throw new Error(message);
}

async function downloadWithRetry(url, priority) {
  const delays = [600, 1800];
  for (let attempt = 0; ; attempt++) {
    try {
      return await download(url, attempt === 0 ? "default" : "reload", priority);
    } catch (error) {
      if (!(error instanceof ModelDownloadError) || attempt === delays.length) throw error;
      await new Promise((resolve) => setTimeout(resolve, delays[attempt]));
    }
  }
}

export async function downloadModel(path, priority) {
  const url = new URL(path, import.meta.url);
  const bytes = await downloadWithRetry(url, priority);
  return { bytes, base: new URL(".", url).href };
}
