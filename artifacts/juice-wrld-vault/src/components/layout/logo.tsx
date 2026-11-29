import { cn } from "@/lib/utils";

/** Circular Juice WRLD portrait mark for Wrldify. */
export function VaultMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "relative inline-block size-8 shrink-0 overflow-hidden rounded-full bg-zinc-900 ring-1 ring-white/20 select-none",
        className,
      )}
    >
      <img
        src="/wrldify-logo.jpg"
        alt=""
        className="size-full object-cover object-[50%_22%]"
      />
    </span>
  );
}

export function VaultWordmark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <VaultMark className="size-8" />
      <span className="font-display text-lg font-extrabold tracking-tight text-white">
        Wrld<span className="text-primary">ify</span>
      </span>
    </span>
  );
}
