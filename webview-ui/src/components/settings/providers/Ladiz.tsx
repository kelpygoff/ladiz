import { useCallback } from "react"
import { VSCodeTextField } from "@vscode/webview-ui-toolkit/react"

import type { ProviderSettings } from "@ladiz/types"

import { useAppTranslation } from "@src/i18n/TranslationContext"
import { VSCodeButtonLink } from "@src/components/common/VSCodeButtonLink"

import { inputEventTransform } from "../transforms"
import { LadizBalanceDisplay } from "./LadizBalanceDisplay"

type LadizProps = {
	apiConfiguration: ProviderSettings
	setApiConfigurationField: (field: keyof ProviderSettings, value: ProviderSettings[keyof ProviderSettings]) => void
	simplifySettings?: boolean
}

export const Ladiz = ({ apiConfiguration, setApiConfigurationField }: LadizProps) => {
	const { t } = useAppTranslation()
	const apiKey = apiConfiguration?.ladizApiKey || apiConfiguration?.openAiApiKey || ""

	const handleInputChange = useCallback(
		<K extends keyof ProviderSettings, E>(
			field: K,
			transform: (event: E) => ProviderSettings[K] = inputEventTransform,
		) =>
			(event: E | Event) => {
				setApiConfigurationField(field, transform(event as E))
			},
		[setApiConfigurationField],
	)

	return (
		<>
			<VSCodeTextField
				value={apiKey}
				type="password"
				onInput={handleInputChange("ladizApiKey")}
				placeholder={t("settings:placeholders.apiKey")}
				className="w-full">
				<div className="flex justify-between items-center mb-1">
					<label className="block font-medium">Ladiz API Key</label>
					{apiKey && <LadizBalanceDisplay apiKey={apiKey} />}
				</div>
			</VSCodeTextField>

			<div className="text-sm text-vscode-descriptionForeground -mt-2">
				{t("settings:providers.apiKeyStorageNotice")}
			</div>

			{!apiKey && (
				<VSCodeButtonLink href="https://ladizai.com/" appearance="secondary">
					Dapatkan API Key di ladizai.com
				</VSCodeButtonLink>
			)}
		</>
	)
}
