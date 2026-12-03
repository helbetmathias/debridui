"use client";

import { useRouter } from "@bprogress/next/app";
import { Clock, Film, Star, Tv, X } from "lucide-react";
import { memo, useState } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import {
    useClearSearchHistory,
    useRecordSearchPick,
    useRemoveFromSearchHistory,
    useSearchHistory,
} from "@/features/search/hooks/use-search-history";
import { cn } from "@/lib/utils";
import type { SearchHistoryEntry } from "@/types";
import { SearchItemWrapper } from "./search-item-wrapper";

interface SearchHistorySectionProps {
    variant?: "modal" | "page";
    onItemClick?: () => void;
    /** Maximum entries to render. Defaults: 20 on page, 8 in modal. */
    limit?: number;
}

/** Derive the route URL for a history entry. URL structure lives here so it can change without a backfill. */
function deriveHref(entry: SearchHistoryEntry): string {
    const metadata = entry.metadata;
    return `/${metadata.type}s/${metadata.slug ?? metadata.imdbId ?? entry.providerId}`;
}

function deriveKicker(entry: SearchHistoryEntry): string {
    return entry.metadata.type === "movie" ? "Film" : "Series";
}

const HistoryRow = memo(function HistoryRow({
    entry,
    variant,
    onSelect,
    onRemove,
}: {
    entry: SearchHistoryEntry;
    variant: "modal" | "page";
    onSelect: (entry: SearchHistoryEntry) => void;
    onRemove: () => void;
}) {
    const [failedPoster, setFailedPoster] = useState<string | null>(null);
    const poster = entry.metadata.posterUrl;
    const kicker = deriveKicker(entry);
    const subtitle = entry.metadata.subtitle;
    const year = entry.metadata.year;
    const rating = entry.metadata.rating;
    const isMovie = entry.metadata.type === "movie";
    const Icon = isMovie ? Film : Tv;

    return (
        <SearchItemWrapper
            data={entry}
            variant={variant}
            onSelect={onSelect}
            commandValue={`history-${entry.provider}-${entry.providerId}`}
            commandKeywords={[entry.title, kicker, subtitle ?? ""]}>
            <div className="shrink-0 w-12 h-[72px] sm:w-14 sm:h-[84px] overflow-hidden rounded-sm bg-muted/50 ring-1 ring-border/30">
                {poster && poster !== failedPoster ? (
                    <img
                        key={poster}
                        src={poster}
                        alt={entry.title}
                        className="w-full h-full object-cover"
                        loading="lazy"
                        decoding="async"
                        onError={() => setFailedPoster(poster)}
                    />
                ) : (
                    <div className="w-full h-full flex items-center justify-center">
                        <Icon aria-hidden="true" className="size-4 text-muted-foreground" />
                    </div>
                )}
            </div>
            <div className="flex-1 min-w-0">
                <h4 className="font-light truncate text-sm sm:text-base">{entry.title}</h4>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] sm:text-[11px] text-muted-foreground mt-0.5">
                    <span
                        className={cn("tracking-[0.2em] uppercase", isMovie ? "text-amber-400/90" : "text-sky-400/90")}>
                        {kicker}
                    </span>
                    {year && (
                        <>
                            <span className="text-border">·</span>
                            <span className="tabular-nums">{year}</span>
                        </>
                    )}
                    {!!rating && (
                        <>
                            <span className="text-border">·</span>
                            <span className="inline-flex items-center gap-1">
                                <Star className="size-3 fill-[#F5C518] text-[#F5C518] -translate-y-px" />
                                <span className="tabular-nums">{rating.toFixed(1)}</span>
                            </span>
                        </>
                    )}
                </div>
                {subtitle && (
                    <p className="text-xs text-muted-foreground/80 leading-relaxed line-clamp-2 mt-1.5 max-w-2xl">
                        {subtitle}
                    </p>
                )}
            </div>
            <button
                type="button"
                onClick={(e) => {
                    e.stopPropagation();
                    onRemove();
                }}
                onPointerDown={(e) => e.stopPropagation()}
                aria-label="Remove from history"
                className="shrink-0 inline-flex items-center justify-center size-7 rounded-sm text-muted-foreground/50 hover:text-destructive hover:bg-destructive/10 transition-colors opacity-100 sm:opacity-0 sm:group-hover/row:opacity-100 focus-visible:opacity-100 cursor-pointer">
                <X className="size-3.5" />
            </button>
        </SearchItemWrapper>
    );
});

export const SearchHistorySection = memo(function SearchHistorySection({
    variant = "page",
    onItemClick,
    limit,
}: SearchHistorySectionProps) {
    const isModal = variant === "modal";
    const router = useRouter();
    const { data: history = [] } = useSearchHistory();
    const { mutate: removeEntry } = useRemoveFromSearchHistory();
    const { mutate: clearAll } = useClearSearchHistory();
    const { mutateAsync: recordPick } = useRecordSearchPick();
    const [confirmOpen, setConfirmOpen] = useState(false);

    if (history.length === 0) return null;

    const cap = limit ?? (isModal ? 8 : 20);
    const entries = history.slice(0, cap);

    const handleSelect = async (entry: SearchHistoryEntry) => {
        try {
            await recordPick({
                provider: "tmdb",
                providerId: entry.providerId,
                title: entry.title,
                metadata: { ...entry.metadata, kind: "tmdb" },
            });
        } catch {
            // Navigation should still work if refreshing the history timestamp fails.
        }
        router.push(deriveHref(entry));
        onItemClick?.();
    };

    const listClass = isModal
        ? "divide-y divide-border/30"
        : "-mx-4 lg:mx-0 divide-y divide-border/30 lg:border lg:border-border/40 lg:rounded-sm lg:overflow-hidden";
    const headerPadding = isModal ? "px-4 lg:px-5" : undefined;

    return (
        <section className="space-y-4 sm:space-y-5">
            <div className={cn("flex items-center justify-between gap-2", headerPadding)}>
                <div className="flex items-center gap-2">
                    <Clock className="size-3.5 text-muted-foreground/70 shrink-0" />
                    <h3 className="text-[10px] sm:text-xs tracking-[0.25em] uppercase text-muted-foreground">Recent</h3>
                    <span className="text-[10px] sm:text-xs text-muted-foreground/60 tabular-nums">
                        · {String(entries.length).padStart(2, "0")}
                    </span>
                </div>
                <button
                    type="button"
                    onClick={() => setConfirmOpen(true)}
                    className="text-[10px] tracking-[0.25em] uppercase text-muted-foreground/60 hover:text-destructive transition-colors cursor-pointer">
                    Clear
                </button>
            </div>

            <div className={listClass}>
                {entries.map((entry) => (
                    <HistoryRow
                        key={`${entry.provider}-${entry.providerId}`}
                        entry={entry}
                        variant={variant}
                        onSelect={handleSelect}
                        onRemove={() => removeEntry({ provider: "tmdb", providerId: entry.providerId })}
                    />
                ))}
            </div>

            <ConfirmDialog
                open={confirmOpen}
                onOpenChange={setConfirmOpen}
                title="Clear search history?"
                description="This removes the search history stored in this browser. This action cannot be undone."
                confirmText="Clear all"
                variant="destructive"
                onConfirm={() => clearAll()}
            />
        </section>
    );
});
