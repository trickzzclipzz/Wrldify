import { createFileRoute } from "@tanstack/react-router";
import { ListMusic } from "lucide-react";
import { QueueList } from "@/components/layout/queue-list";

export const Route = createFileRoute("/queue")({ component: QueuePage });

function QueuePage() {
  return (
    <main className="min-h-full px-4 pb-12 pt-7 sm:px-6">
      <header className="mb-7 flex items-center gap-3">
        <div className="grid size-12 place-items-center rounded-full bg-primary/15 text-primary">
          <ListMusic className="size-6" aria-hidden />
        </div>
        <div>
          <p className="text-sm text-subdued">Playback</p>
          <h1 className="font-display text-3xl font-black">Queue</h1>
        </div>
      </header>
      <div className="mx-auto max-w-3xl">
        <QueueList limit={1000} />
      </div>
    </main>
  );
}
