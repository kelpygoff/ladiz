import { useEffect, useState } from "react"
import { RotateCw } from "lucide-react"
import { VSCodeLink } from "@vscode/webview-ui-toolkit/react"

import { cn } from "@src/lib/utils"
import { Popover, PopoverContent, PopoverTrigger, StandardTooltip } from "@src/components/ui"
import { useRooPortal } from "@src/components/ui/hooks/useRooPortal"
import { formatCredits, formatExpiryDate, useLadizUsage } from "@src/components/ui/hooks/useLadizUsage"

interface LadizQuotaIndicatorProps {
	apiKey: string
	/** Render inside its own hairline row when the model selector is inline on wide viewports. */
	standalone?: boolean
}

export const LadizQuotaIndicator = ({ apiKey, standalone = false }: LadizQuotaIndicatorProps) => {
	const [open, setOpen] = useState(false)
	const portalContainer = useRooPortal("roo-portal")
	const { data: usage, isLoading, isFetching, isError, refetch } = useLadizUsage(apiKey)

	useEffect(() => {
		setOpen(false)
	}, [apiKey])

	const wrap = (content: React.ReactNode) =>
		standalone ? (
			<div
				className="flex items-center justify-end w-full min-w-0 pt-1 border-t border-vscode-panel-border/40"
				data-testid="ladiz-quota-row">
				{content}
			</div>
		) : (
			content
		)

	if (isLoading) {
		return wrap(
			<div
				role="status"
				aria-label="Memuat kuota Ladiz AI"
				data-testid="ladiz-quota-loading"
				className="inline-flex items-center gap-1.5 h-6.5 px-2 shrink-0 select-none">
				<span
					aria-hidden="true"
					className="size-1.5 rounded-none bg-vscode-descriptionForeground/50 animate-[pulse_1.4s_steps(2,end)_infinite] motion-reduce:animate-none"
				/>
				<span className="h-2.5 w-14 rounded-[2px] bg-vscode-foreground/10 animate-[pulse_1.4s_steps(2,end)_infinite] motion-reduce:animate-none" />
			</div>,
		)
	}

	if (!usage) {
		return null
	}

	const isLow = !!usage.low_balance
	const formattedRemaining = formatCredits(usage.remaining_credits)
	const formattedExpiry = usage.expired_at ? formatExpiryDate(usage.expired_at) : null
	const tooltipText = isLow
		? `Saldo menipis: ${formattedRemaining} kredit. Klik untuk detail.`
		: `Sisa kuota: ${formattedRemaining} kredit. Klik untuk detail.`

	return wrap(
		<Popover open={open} onOpenChange={setOpen}>
			<StandardTooltip content={tooltipText}>
				<PopoverTrigger
					type="button"
					data-testid="ladiz-quota-trigger"
					aria-label={`Sisa kuota Ladiz AI ${formattedRemaining} kredit`}
					className={cn(
						"inline-flex items-center gap-1.5 h-6.5 px-2 min-w-0 shrink-0 whitespace-nowrap rounded border text-[11px] font-medium select-none cursor-pointer",
						"transition-colors duration-150 focus:outline-none focus-visible:ring-1 focus-visible:ring-vscode-focusBorder",
						isLow
							? "bg-vscode-editorWarning-background/35 border-vscode-charts-yellow/55 text-vscode-foreground hover:bg-vscode-editorWarning-background/55"
							: "bg-transparent border-transparent text-vscode-descriptionForeground hover:text-vscode-foreground hover:bg-vscode-list-hoverBackground hover:border-vscode-panel-border/80",
					)}>
					<span
						aria-hidden="true"
						className={cn("size-1.5 rounded-none shrink-0", isLow && "bg-vscode-charts-yellow")}
						style={
							isLow
								? undefined
								: {
										backgroundColor:
											"var(--vscode-testing-iconPassed, var(--vscode-charts-green, #3fb950))",
									}
						}
					/>
					<span className="font-mono tabular-nums">{formattedRemaining}</span>
					<span className="opacity-75">kredit</span>
				</PopoverTrigger>
			</StandardTooltip>

			<PopoverContent
				align="end"
				side="top"
				sideOffset={6}
				container={portalContainer}
				data-testid="ladiz-quota-popover"
				className="p-0 overflow-hidden w-[256px] max-w-[calc(100vw-24px)] bg-popover border border-vscode-panel-border shadow-md rounded-lg flex flex-col font-sans text-popover-foreground">
				<div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-vscode-panel-border/70 bg-vscode-sideBar-background/60">
					<span className="text-xs font-semibold text-vscode-foreground truncate">Kuota Ladiz AI</span>
					<button
						type="button"
						onClick={() => void refetch()}
						disabled={isFetching}
						aria-label="Muat ulang kuota"
						title="Muat ulang kuota"
						className="inline-flex items-center justify-center p-1 rounded border-none bg-transparent text-vscode-descriptionForeground hover:text-vscode-foreground hover:bg-vscode-list-hoverBackground transition-colors duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-1 focus-visible:ring-vscode-focusBorder">
						<RotateCw
							className={cn("size-3", isFetching && "animate-spin text-vscode-focusBorder")}
							aria-hidden="true"
						/>
					</button>
				</div>

				<dl className="m-0 px-3 py-2.5 flex flex-col gap-2 text-xs">
					<div className="flex items-baseline justify-between gap-3">
						<dt className="text-vscode-descriptionForeground">Sisa kredit</dt>
						<dd
							className={cn(
								"m-0 font-mono tabular-nums font-semibold text-right",
								isLow ? "text-vscode-editorWarning-foreground" : "text-vscode-foreground",
							)}>
							{formattedRemaining}
						</dd>
					</div>

					{usage.used_credits != null && (
						<div className="flex items-baseline justify-between gap-3">
							<dt className="text-vscode-descriptionForeground">Terpakai</dt>
							<dd className="m-0 font-mono tabular-nums text-vscode-foreground/90 text-right">
								{formatCredits(usage.used_credits)}
							</dd>
						</div>
					)}

					{formattedExpiry && (
						<div className="flex items-baseline justify-between gap-3">
							<dt className="text-vscode-descriptionForeground">Berlaku hingga</dt>
							<dd className="m-0 font-mono tabular-nums text-vscode-foreground/90 text-right">
								{formattedExpiry}
							</dd>
						</div>
					)}
				</dl>

				{isError && (
					<div
						role="alert"
						className="mx-3 mb-2 text-[11px] leading-snug text-vscode-editorWarning-foreground">
						Gagal memuat ulang kuota. Menampilkan data terakhir.
					</div>
				)}

				{isLow && (
					<div className="mx-3 mb-2.5 px-2.5 py-1.5 rounded border border-vscode-charts-yellow/45 bg-vscode-editorWarning-background/30 text-[11px] leading-snug text-vscode-foreground">
						Saldo di bawah batas{" "}
						{usage.low_balance_threshold != null
							? `${formatCredits(usage.low_balance_threshold)} kredit`
							: "minimum"}
						. Segera top-up di Dashboard.
					</div>
				)}

				<div className="flex items-center justify-between px-3 py-2 border-t border-vscode-panel-border/60 bg-vscode-sideBar-background/40">
					<VSCodeLink
						href="https://ladizai.com/dashboard"
						className="text-[11px] font-medium text-vscode-foreground hover:underline">
						Kelola di Dashboard
					</VSCodeLink>
					<span className="text-[10px] font-mono text-vscode-descriptionForeground/80">Ladiz AI</span>
				</div>
			</PopoverContent>
		</Popover>,
	)
}
