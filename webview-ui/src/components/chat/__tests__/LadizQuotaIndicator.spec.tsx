import axios from "axios"
import { fireEvent, render, screen, waitFor } from "@/utils/test-utils"

import { LADIZ_USAGE_URL } from "@src/components/ui/hooks/useLadizUsage"
import { LadizQuotaIndicator } from "../LadizQuotaIndicator"

vi.mock("@vscode/webview-ui-toolkit/react", () => ({
	VSCodeLink: ({ children, href, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
		<a href={href} {...props}>
			{children}
		</a>
	),
}))

vi.mock("axios", () => ({
	default: {
		get: vi.fn(),
	},
}))

const mockedGet = vi.mocked(axios.get)

describe("LadizQuotaIndicator", () => {
	beforeEach(() => {
		mockedGet.mockReset()
	})

	it("shows loading skeleton before usage resolves", () => {
		mockedGet.mockReturnValueOnce(new Promise(() => {}))

		render(<LadizQuotaIndicator apiKey="sk-lad-loading-key" />)

		expect(screen.getByTestId("ladiz-quota-loading")).toBeInTheDocument()
	})

	it("renders formatted credits and opens popover with usage details and refresh", async () => {
		mockedGet
			.mockResolvedValueOnce({
				data: {
					remaining_credits: 5303.2303,
					used_credits: 296.7697,
					total_credits: 200.0,
					expired_at: "2028-02-10",
					low_balance: false,
					low_balance_threshold: 50.0,
					api_key: "sk-lad-redacted",
				},
			})
			.mockResolvedValueOnce({
				data: {
					remaining_credits: 5299.0,
					used_credits: 301.0,
					expired_at: "2028-02-10",
					low_balance: false,
				},
			})

		render(<LadizQuotaIndicator apiKey="sk-lad-fake-key" standalone />)

		const trigger = await screen.findByTestId("ladiz-quota-trigger")
		expect(screen.getByTestId("ladiz-quota-row")).toBeInTheDocument()
		expect(trigger).toHaveTextContent("5.303,23")
		expect(trigger).toHaveTextContent("kredit")
		expect(mockedGet).toHaveBeenCalledWith(LADIZ_USAGE_URL, {
			headers: { Authorization: "Bearer sk-lad-fake-key" },
			timeout: 10_000,
			signal: expect.any(AbortSignal),
		})

		fireEvent.click(trigger)

		const popover = await screen.findByTestId("ladiz-quota-popover")
		expect(popover).toHaveTextContent("Kuota Ladiz AI")
		expect(popover).toHaveTextContent("296,77")
		expect(popover).toHaveTextContent("10 Feb 2028")
		expect(screen.getByRole("link", { name: "Kelola di Dashboard" })).toHaveAttribute(
			"href",
			"https://ladizai.com/dashboard",
		)

		fireEvent.click(screen.getByRole("button", { name: "Muat ulang kuota" }))
		await waitFor(() => expect(screen.getByTestId("ladiz-quota-trigger")).toHaveTextContent("5.299"))
	})

	it("keeps previous balance and shows error notice when manual refresh fails", async () => {
		const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})
		mockedGet
			.mockResolvedValueOnce({
				data: {
					remaining_credits: 5303.23,
					low_balance: false,
				},
			})
			.mockRejectedValueOnce({
				message: "Network Error",
				config: { headers: { Authorization: "Bearer sk-lad-secret-refresh-key" } },
			})

		render(<LadizQuotaIndicator apiKey="sk-lad-secret-refresh-key" />)

		const trigger = await screen.findByTestId("ladiz-quota-trigger")
		fireEvent.click(trigger)
		await screen.findByTestId("ladiz-quota-popover")

		fireEvent.click(screen.getByRole("button", { name: "Muat ulang kuota" }))

		await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Gagal memuat ulang kuota"))
		expect(screen.getByTestId("ladiz-quota-trigger")).toHaveTextContent("5.303,23")
		expect(JSON.stringify(errorSpy.mock.calls)).not.toContain("sk-lad-secret-refresh-key")

		errorSpy.mockRestore()
	})

	it("shows low balance warning and threshold recovery message", async () => {
		mockedGet.mockResolvedValueOnce({
			data: {
				remaining_credits: 12.5,
				expired_at: null,
				low_balance: true,
				low_balance_threshold: 50,
			},
		})

		render(<LadizQuotaIndicator apiKey="sk-lad-low-key" />)

		const trigger = await screen.findByTestId("ladiz-quota-trigger")
		expect(trigger.className).toContain("border-vscode-charts-yellow/55")

		fireEvent.click(trigger)
		const popover = await screen.findByTestId("ladiz-quota-popover")
		expect(popover).toHaveTextContent("Saldo di bawah batas 50 kredit. Segera top-up di Dashboard.")
	})

	it("accepts null optional fields and keeps impossible calendar dates unchanged", async () => {
		mockedGet.mockResolvedValueOnce({
			data: {
				remaining_credits: 100,
				used_credits: null,
				expired_at: "2028-02-31",
				low_balance: true,
				low_balance_threshold: null,
			},
		})

		render(<LadizQuotaIndicator apiKey="sk-lad-null-fields" />)

		const trigger = await screen.findByTestId("ladiz-quota-trigger")
		expect(trigger).toHaveTextContent("100")

		fireEvent.click(trigger)
		const popover = await screen.findByTestId("ladiz-quota-popover")
		expect(popover).not.toHaveTextContent("Terpakai")
		expect(popover).toHaveTextContent("2028-02-31")
		expect(popover).toHaveTextContent("Saldo di bawah batas minimum.")
	})

	it("closes the popover when apiKey changes instead of reopening after load", async () => {
		mockedGet
			.mockResolvedValueOnce({
				data: { remaining_credits: 1000, low_balance: false },
			})
			.mockResolvedValueOnce({
				data: { remaining_credits: 250, low_balance: false },
			})

		const { rerender } = render(<LadizQuotaIndicator apiKey="sk-lad-key-one" />)

		fireEvent.click(await screen.findByTestId("ladiz-quota-trigger"))
		await screen.findByTestId("ladiz-quota-popover")

		rerender(<LadizQuotaIndicator apiKey="sk-lad-key-two" />)

		await waitFor(() => expect(screen.getByTestId("ladiz-quota-trigger")).toHaveTextContent("250"))
		expect(screen.queryByTestId("ladiz-quota-popover")).not.toBeInTheDocument()
	})

	it("renders nothing (and no standalone row border) on request error without logging the api key", async () => {
		const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})
		mockedGet.mockRejectedValueOnce({
			response: { status: 401 },
			config: { headers: { Authorization: "Bearer sk-lad-bad-key" } },
		})

		const { container } = render(<LadizQuotaIndicator apiKey="sk-lad-bad-key" standalone />)

		await waitFor(() => expect(mockedGet).toHaveBeenCalledTimes(1))
		await waitFor(() => expect(container).toBeEmptyDOMElement())
		expect(errorSpy).toHaveBeenCalledWith("Error fetching Ladiz usage:", 401)
		expect(JSON.stringify(errorSpy.mock.calls)).not.toContain("sk-lad-bad-key")

		errorSpy.mockRestore()
	})
})
