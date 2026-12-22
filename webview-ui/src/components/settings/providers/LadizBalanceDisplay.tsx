import { useState } from "react"
import { useDebounce } from "react-use"
import { VSCodeLink } from "@vscode/webview-ui-toolkit/react"

import { formatCredits, formatExpiryDate, useLadizUsage } from "@/components/ui/hooks/useLadizUsage"

export const LadizBalanceDisplay = ({ apiKey }: { apiKey: string }) => {
	const trimmedApiKey = apiKey.trim()
	const [debouncedApiKey, setDebouncedApiKey] = useState(trimmedApiKey)

	useDebounce(
		() => {
			setDebouncedApiKey(trimmedApiKey)
		},
		400,
		[trimmedApiKey],
	)

	const { data: usage } = useLadizUsage(trimmedApiKey ? debouncedApiKey : "")

	if (!usage || trimmedApiKey !== debouncedApiKey) {
		return null
	}

	const details = [
		usage.used_credits != null ? `Terpakai: ${formatCredits(usage.used_credits)} kredit` : null,
		usage.expired_at ? `Berlaku hingga: ${formatExpiryDate(usage.expired_at)}` : null,
	]
		.filter(Boolean)
		.join(" • ")

	return (
		<VSCodeLink
			href="https://ladizai.com/dashboard"
			title={details || undefined}
			className={`${usage.low_balance ? "text-vscode-editorWarning-foreground" : "text-vscode-foreground"} hover:underline`}>
			{formatCredits(usage.remaining_credits)} kredit
		</VSCodeLink>
	)
}
