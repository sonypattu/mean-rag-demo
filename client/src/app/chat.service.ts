import { Injectable } from '@angular/core';

export interface Source {
  source: string;
  title: string;
  score: number;
}

export interface AskHandlers {
  onSources: (sources: Source[]) => void;
  onToken: (token: string) => void;
  onDone: (info: { cached: boolean; ms: number }) => void;
  onError: (message: string) => void;
}

/**
 * Talks to the Express API using Server-Sent Events (EventSource),
 * so the answer streams in word by word.
 */
@Injectable({ providedIn: 'root' })
export class ChatService {
  ask(question: string, handlers: AskHandlers): () => void {
    const url = `/api/ask?q=${encodeURIComponent(question)}`;
    const es = new EventSource(url);

    es.addEventListener('sources', (e) =>
      handlers.onSources(JSON.parse((e as MessageEvent).data)),
    );
    es.addEventListener('token', (e) =>
      handlers.onToken(JSON.parse((e as MessageEvent).data)),
    );
    es.addEventListener('done', (e) => {
      handlers.onDone(JSON.parse((e as MessageEvent).data));
      es.close();
    });
    es.addEventListener('app-error', (e) => {
      handlers.onError(JSON.parse((e as MessageEvent).data));
      es.close();
    });
    es.onerror = () => {
      handlers.onError('Lost connection to the server. Is the API running on port 3000?');
      es.close();
    };

    // Caller can cancel the stream
    return () => es.close();
  }
}
