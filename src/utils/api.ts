export async function fetchApiJson<T>(
  url: string,
  options: RequestInit,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, options);
  } catch (err) {
    if (
      options.signal?.aborted ||
      (err instanceof DOMException && err.name === 'AbortError')
    ) {
      throw err;
    }
    throw new Error('Network error while contacting the server. Please check your connection and try again.');
  }

  const rawText = await response.text();
  const contentType = response.headers.get('content-type') || '';

  let parsed: unknown = null;
  if (rawText.trim()) {
    const looksLikeJson =
      contentType.includes('application/json') ||
      rawText.trim().startsWith('{') ||
      rawText.trim().startsWith('[');
    if (looksLikeJson) {
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = null;
      }
    }
  }

  if (!response.ok) {
    const serverMsg =
      parsed &&
      typeof parsed === 'object' &&
      'error' in parsed &&
      typeof (parsed as { error?: unknown }).error === 'string'
        ? (parsed as { error: string }).error
        : null;

    if (serverMsg) {
      throw new Error(serverMsg);
    }

    if (response.status === 502 || response.status === 504) {
      throw new Error(
        `The request timed out (HTTP ${response.status}). Try requesting fewer solutions (e.g., 2) or try again.`,
      );
    }
    if (response.status === 413) {
      throw new Error('The request payload is too large. Please shorten your prompt or code.');
    }
    if (rawText.trim().startsWith('<')) {
      throw new Error(
        `The server returned an unexpected web page instead of data (HTTP ${response.status}). Please retry in a moment.`,
      );
    }
    throw new Error(`Request failed (HTTP ${response.status}). Please try again.`);
  }

  if (parsed === null) {
    if (rawText.trim().startsWith('<')) {
      throw new Error(
        'The server returned an HTML page instead of JSON. Please refresh the preview or try again.',
      );
    }
    throw new Error('Received an invalid response from the server. Please try again.');
  }

  return parsed as T;
}
