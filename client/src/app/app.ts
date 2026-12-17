import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ChatService, Source } from './chat.service';

interface Turn {
  question: string;
  answer: string;
  sources: Source[];
  status: 'thinking' | 'streaming' | 'done' | 'error';
  meta?: string;
}

@Component({
  selector: 'app-root',
  imports: [FormsModule],
  template: `
    <main>
      <header>
        <h1>Ask the PulseSense docs</h1>
        <p class="sub">MEAN stack + RAG: MongoDB Atlas Vector Search · Express · Angular · Node</p>
      </header>

      <section class="turns">
        @for (t of turns(); track $index) {
          <article class="turn">
            <p class="q">{{ t.question }}</p>
            @if (t.status === 'thinking') {
              <p class="muted">Searching the docs…</p>
            }
            @if (t.answer) {
              <p class="a">{{ t.answer }}@if (t.status === 'streaming') {<span class="cursor">▍</span>}</p>
            }
            @if (t.sources.length) {
              <div class="sources">
                @for (s of t.sources; track s.source + $index) {
                  <span class="chip" [title]="'similarity ' + s.score.toFixed(3)">{{ s.title }}</span>
                }
              </div>
            }
            @if (t.meta) {
              <p class="meta">{{ t.meta }}</p>
            }
          </article>
        } @empty {
          <div class="empty">
            <p>Try one of these:</p>
            @for (s of suggestions; track s) {
              <button class="suggest" (click)="ask(s)">{{ s }}</button>
            }
          </div>
        }
      </section>

      <form (ngSubmit)="ask(question())">
        <input
          name="q"
          [ngModel]="question()"
          (ngModelChange)="question.set($event)"
          placeholder="Ask a question about the PulseSense sensor…"
          [disabled]="busy()"
          autocomplete="off"
        />
        <button type="submit" [disabled]="busy() || !question().trim()">Ask</button>
      </form>
    </main>
  `,
  styles: [
    `
      main { max-width: 760px; margin: 0 auto; padding: 32px 20px 120px; }
      header h1 { margin: 0; font-size: 1.6rem; }
      .sub { color: #5b6472; margin: 6px 0 28px; font-size: 0.9rem; }
      .turn { border: 1px solid #e3e6ea; border-radius: 12px; padding: 16px 18px; margin-bottom: 16px; background: #fff; }
      .q { font-weight: 600; margin: 0 0 10px; }
      .a { white-space: pre-wrap; line-height: 1.55; margin: 0; }
      .muted, .meta { color: #7a8391; font-size: 0.85rem; }
      .meta { margin: 10px 0 0; }
      .cursor { animation: blink 1s steps(1) infinite; }
      @keyframes blink { 50% { opacity: 0; } }
      .sources { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 12px; }
      .chip { background: #eef3ff; color: #2f4fb3; border-radius: 999px; padding: 3px 10px; font-size: 0.78rem; }
      .empty { color: #5b6472; }
      .suggest { display: block; margin: 8px 0; background: #fff; border: 1px solid #d6dae0; border-radius: 8px; padding: 8px 12px; cursor: pointer; text-align: left; }
      form { position: fixed; left: 0; right: 0; bottom: 0; display: flex; gap: 8px; padding: 14px max(20px, calc(50% - 360px)); background: #f6f7f9; border-top: 1px solid #e3e6ea; }
      input { flex: 1; padding: 12px 14px; border: 1px solid #ccd2da; border-radius: 10px; font-size: 1rem; }
      button[type='submit'] { padding: 0 20px; border: 0; border-radius: 10px; background: #2f4fb3; color: #fff; font-size: 1rem; cursor: pointer; }
      button:disabled { opacity: 0.5; cursor: default; }
    `,
  ],
})
export class App {
  private chat = inject(ChatService);

  protected readonly question = signal('');
  protected readonly turns = signal<Turn[]>([]);
  protected readonly busy = signal(false);

  protected readonly suggestions = [
    'How often does the sensor send vibration data?',
    'What does a red blinking LED mean?',
    'How do I set up an overheating alert?',
  ];

  ask(q: string) {
    const question = q.trim();
    if (!question || this.busy()) return;

    this.busy.set(true);
    this.question.set('');
    const index = this.turns().length;
    this.turns.update((ts) => [...ts, { question, answer: '', sources: [], status: 'thinking' }]);

    const patch = (fn: (t: Turn) => Turn) =>
      this.turns.update((ts) => ts.map((t, i) => (i === index ? fn(t) : t)));

    this.chat.ask(question, {
      onSources: (sources) => patch((t) => ({ ...t, sources, status: 'streaming' })),
      onToken: (token) => patch((t) => ({ ...t, answer: t.answer + token, status: 'streaming' })),
      onDone: ({ cached, ms }) => {
        patch((t) => ({ ...t, status: 'done', meta: `${cached ? 'From cache' : 'Generated'} in ${ms} ms` }));
        this.busy.set(false);
      },
      onError: (message) => {
        patch((t) => ({ ...t, status: 'error', answer: t.answer || message }));
        this.busy.set(false);
      },
    });
  }
}
