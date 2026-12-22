import axios from "axios"
import { z } from "zod"
import { useQuery, UseQueryOptions } from "@tanstack/react-query"

export const LADIZ_USAGE_URL = "https://ladizai.com/api/v1/usage"

const ladizUsageSchema = z.object({
	remaining_credits: z.number(),
	used_credits: z.number().nullish(),
	expired_at: z.string().nullish(),
	low_balance: z.boolean().nullish(),
	low_balance_threshold: z.number().nullish(),
})

export type LadizUsage = z.infer<typeof ladizUsageSchema>

export const formatCredits = (value: number) => value.toLocaleString("id-ID", { maximumFractionDigits: 2 })

export const formatExpiryDate = (value: string) => {
	// Parse YYYY-MM-DD as local calendar date to avoid UTC off-by-one shifts.
	const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
	if (!match) return value
	const year = Number(match[1])
	const month = Number(match[2])
	const day = Number(match[3])
	const date = new Date(year, month - 1, day)
	if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
		return value
	}
	return date.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })
}

async function getLadizUsage(apiKey?: string, signal?: AbortSignal) {
	const normalizedApiKey = apiKey?.trim()
	if (!normalizedApiKey) return null

	try {
		const response = await axios.get(LADIZ_USAGE_URL, {
			headers: {
				Authorization: `Bearer ${normalizedApiKey}`,
			},
			timeout: 10_000,
			signal,
		})

		const result = ladizUsageSchema.safeParse(response.data)
		if (!result.success) {
			console.error("Ladiz API usage validation failed:", result.error.issues.length, "issue(s)")
			throw new Error("Ladiz API usage validation failed")
		}

		return result.data
	} catch (error) {
		if (!signal?.aborted) {
			// Avoid logging the full AxiosError because it includes config.headers.Authorization.
			const status = (error as { response?: { status?: number } })?.response?.status
			const message = error instanceof Error ? error.message : "Unknown error"
			console.error("Error fetching Ladiz usage:", status ?? message)
		}
		throw error
	}
}

type UseLadizUsageOptions = Omit<UseQueryOptions<LadizUsage | null>, "queryKey" | "queryFn">

export const useLadizUsage = (apiKey?: string, options?: UseLadizUsageOptions) => {
	const normalizedApiKey = apiKey?.trim() || ""

	return useQuery<LadizUsage | null>({
		queryKey: ["ladiz-usage", normalizedApiKey],
		queryFn: ({ signal }) => getLadizUsage(normalizedApiKey, signal),
		staleTime: 30 * 1000,
		retry: false,
		enabled: !!normalizedApiKey,
		...options,
	})
}
