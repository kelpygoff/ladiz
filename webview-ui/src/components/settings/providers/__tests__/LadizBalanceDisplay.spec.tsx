import axios from "axios"
import { render, screen, waitFor } from "@/utils/test-utils"

import { LADIZ_USAGE_URL } from "@/components/ui/hooks/useLadizUsage"
import { LadizBalanceDisplay } from "../LadizBalanceDisplay"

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

describe("LadizBalanceDisplay", () => {
	beforeEach(() => {
		mockedGet.mockReset()
	})

	it("renders remaining credits and details tooltip from usage response", async () => {
		mockedGet.mockResolvedValueOnce({
			data: {
				remaining_credits: 5303.2303,
				used_credits: 296.7697,
				total_credits: 200.0,
				expired_at: "2028-02-10",
				low_balance: false,
				api_key: "sk-lad-redacted",
			},
		})

		render(<LadizBalanceDisplay apiKey="sk-lad-fake-key" />)

		const link = await screen.findByText(/5\.303,23 kredit/)
		expect(mockedGet).toHaveBeenCalledWith(LADIZ_USAGE_URL, {
			headers: { Authorization: "Bearer sk-lad-fake-key" },
			timeout: 10_000,
			signal: expect.any(AbortSignal),
		})
		expect(link).toHaveAttribute("href", "https://ladizai.com/dashboard")
		expect(link).toHaveAttribute("title", "Terpakai: 296,77 kredit • Berlaku hingga: 10 Feb 2028")
		expect(link.className).toContain("text-vscode-foreground")
	})

	it("highlights low balance and handles null expiry and optional fields", async () => {
		mockedGet.mockResolvedValueOnce({
			data: {
				remaining_credits: 12.5,
				used_credits: null,
				expired_at: null,
				low_balance: true,
				low_balance_threshold: null,
			},
		})

		render(<LadizBalanceDisplay apiKey="sk-lad-low-key" />)

		const link = await screen.findByText(/12,5 kredit/)
		expect(link).not.toHaveAttribute("title")
		expect(link.className).toContain("text-vscode-editorWarning-foreground")
	})

	it("debounces rapid apiKey edits, hides stale balance, and clears immediately when emptied", async () => {
		mockedGet
			.mockResolvedValueOnce({
				data: { remaining_credits: 100, low_balance: false },
			})
			.mockResolvedValueOnce({
				data: { remaining_credits: 200, low_balance: false },
			})

		const { container, rerender } = render(<LadizBalanceDisplay apiKey="sk-lad-start" />)
		await screen.findByText(/100 kredit/)
		expect(mockedGet).toHaveBeenCalledTimes(1)

		rerender(<LadizBalanceDisplay apiKey="sk-lad-f" />)
		rerender(<LadizBalanceDisplay apiKey="sk-lad-fi" />)
		rerender(<LadizBalanceDisplay apiKey="  sk-lad-final  " />)

		// While debouncing, stale balance is hidden and no intermediate requests were fired.
		expect(container).toBeEmptyDOMElement()
		expect(mockedGet).toHaveBeenCalledTimes(1)

		await screen.findByText(/200 kredit/)
		expect(mockedGet).toHaveBeenCalledTimes(2)
		expect(mockedGet).toHaveBeenLastCalledWith(LADIZ_USAGE_URL, {
			headers: { Authorization: "Bearer sk-lad-final" },
			timeout: 10_000,
			signal: expect.any(AbortSignal),
		})

		rerender(<LadizBalanceDisplay apiKey="   " />)
		expect(container).toBeEmptyDOMElement()
		expect(mockedGet).toHaveBeenCalledTimes(2)
	})

	it("renders nothing on invalid response payload or request error without logging the api key", async () => {
		const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})
		mockedGet.mockResolvedValueOnce({ data: { invalid: true } })

		const { container, rerender } = render(<LadizBalanceDisplay apiKey="sk-lad-bad-payload" />)
		await waitFor(() => expect(mockedGet).toHaveBeenCalledTimes(1))
		expect(container).toBeEmptyDOMElement()

		mockedGet.mockRejectedValueOnce({
			response: { status: 401 },
			config: { headers: { Authorization: "Bearer sk-lad-bad-key" } },
		})
		rerender(<LadizBalanceDisplay apiKey="sk-lad-bad-key" />)
		await waitFor(() => expect(mockedGet).toHaveBeenCalledTimes(2))
		expect(container).toBeEmptyDOMElement()
		expect(JSON.stringify(errorSpy.mock.calls)).not.toContain("sk-lad-bad-key")

		errorSpy.mockRestore()
	})
})
