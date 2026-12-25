-- Lokalizacija za dev_propattacheditor (EN = podrazumevano, SR = srpski).
-- Jezik se bira u config.lua: Config.Language = 'en' ili 'sr' (prihvata i 'english'/'serbian').
Locales = {
	en = {
		eyebrow = 'DEV TOOL · BALKAN VICE',

		max_props = 'Maximum number of props reached (%s).',
		max_props_dup = 'Maximum number of props reached.',
		unknown_model = 'Unknown model: %s',
		prop_create_failed = 'Prop could not be created (model not loaded): %s',
		json_unavailable = 'json.encode is not available.',
		scene_saved = 'Scene saved (KVP).',
		scene_save_failed = 'Scene could not be saved.',
		kvp_json_unavailable = 'KVP/json is not available.',
		no_saved_scene = 'No saved scene found.',
		saved_scene_invalid = 'Saved scene is invalid.',
		scene_loaded = 'Scene loaded.',
		clone_failed = 'Clone could not be created.',
		model_load_failed = 'Model could not be loaded: %s',
		anim_enter = 'Enter an animation (dict and clip name).',
		anim_dict_missing = 'Animation not found (dict): %s',
		anim_dict_load_failed = 'Animation dict failed to load: %s',
		task_play_anim_unavailable = 'TaskPlayAnim is not available.',
		anim_started = 'Animation started (speed is recorded for export; VI:MP TaskPlayAnim does not use rate).',
		anim_start_failed = 'Animation could not be started: %s',
		invalid_scenario_hash = 'Invalid scenario hash (enter e.g. 0x44A13EDA).',
		scenario_unavailable = 'TaskStartScenarioInPlaceHash is not available.',
		scenario_started = 'Scenario started: %s (0x%08X)',
		scenario_failed = 'Scenario could not be started: %s',

		cmd_admin_console = '/%s is available to an admin in game.',
		cmd_no_permission = 'You do not have permission for /%s — this is a dev/admin tool.',
		cmd_console_usage = '/%s is used by an admin in game (opens Prop Attachment Editor).',
		ready = 'ready (/%s — %s).',
		export_log = 'Export (%s):\n%s',
	},
	sr = {
		eyebrow = 'DEV ALAT · BALKAN VICE',

		max_props = 'Dostignut maksimum propova (%s).',
		max_props_dup = 'Dostignut maksimum propova.',
		unknown_model = 'Nepoznat model: %s',
		prop_create_failed = 'Prop nije mogao da se stvori (model nije učitan): %s',
		json_unavailable = 'json.encode nije dostupan.',
		scene_saved = 'Scena je sačuvana (KVP).',
		scene_save_failed = 'Scena nije mogla da se sačuva.',
		kvp_json_unavailable = 'KVP/json nije dostupan.',
		no_saved_scene = 'Nema sačuvane scene.',
		saved_scene_invalid = 'Sačuvana scena je neispravna.',
		scene_loaded = 'Scena je učitana.',
		clone_failed = 'Klon nije mogao da se stvori.',
		model_load_failed = 'Model nije mogao da se učita: %s',
		anim_enter = 'Unesi animaciju (dict i naziv klipa).',
		anim_dict_missing = 'Animacija nije nađena (dict): %s',
		anim_dict_load_failed = 'Anim dict se nije učitao: %s',
		task_play_anim_unavailable = 'TaskPlayAnim nije dostupan.',
		anim_started = 'Animacija pokrenuta (brzina se beleži za izvoz; VI:MP TaskPlayAnim ne koristi rate).',
		anim_start_failed = 'Animacija nije mogla da se pokrene: %s',
		invalid_scenario_hash = 'Neispravan scenario hash (unesi npr. 0x44A13EDA).',
		scenario_unavailable = 'TaskStartScenarioInPlaceHash nije dostupan.',
		scenario_started = 'Scenario pokrenut: %s (0x%08X)',
		scenario_failed = 'Scenario nije mogao da se pokrene: %s',

		cmd_admin_console = '/%s je dostupan samo adminu u igri.',
		cmd_no_permission = 'Nemaš dozvolu za /%s — to je dev/admin alat.',
		cmd_console_usage = '/%s koristi admin u igri (otvara Prop Attachment Editor).',
		ready = 'spreman (/%s — %s).',
		export_log = 'Izvoz (%s):\n%s',
	},
}

function LocaleCode()
	local raw = tostring(Config and Config.Language or 'en'):lower()
	if raw == 'sr' or raw == 'serbian' or raw == 'srpski' or raw == 'rs' then return 'sr' end
	return 'en'
end

function L(key, ...)
	local loc = Locales[LocaleCode()] or Locales.en
	local s = loc[key]
	if s == nil then s = Locales.en[key] end
	if s == nil then return tostring(key) end
	if select('#', ...) > 0 then
		local ok, out = pcall(string.format, s, ...)
		if ok then return out end
	end
	return s
end
