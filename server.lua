-- dev_propattacheditor, server: Balkan Vice Roleplay — standalone komanda /pattach otvara editor na klijentu.
-- Zavisnosti: nema. Admin provera je preko Config.AdminAces (ili Config.AdminOnly = false).
local RES = GetCurrentResourceName()
local CMD = tostring(Config.Command or 'pattach'):gsub('^/', '')
local BRAND = tostring(Config.Brand or 'Balkan Vice Roleplay')

local function hasAccess(src)
	if Config.AdminOnly == false then return true end
	if type(IsPlayerAceAllowed) ~= 'function' then return false end
	for _, ace in ipairs(Config.AdminAces or { 'command', 'balkan.admin', 'propattacheditor.admin' }) do
		local ok, allowed = pcall(IsPlayerAceAllowed, src, tostring(ace))
		if ok and allowed == true then return true end
	end
	return false
end

local function tell(src, text, kind)
	local notifyRes = tostring(Config.NotifyResource or '')
	if notifyRes ~= '' and type(GetResourceState) == 'function' and GetResourceState(notifyRes) == 'started' then
		local ok = pcall(function() exports[notifyRes]:Notify(src, text, kind or 'info', 5000, tostring(Config.ResourceTag or BRAND)) end)
		if ok then return end
	end
	TriggerClientEvent('chat:addMessage', src, { args = { BRAND, text } })
end

local function deny(src)
	if not src or src <= 0 then
		print(('[%s] %s'):format(RES, L('cmd_admin_console', CMD)))
		return
	end
	tell(src, L('cmd_no_permission', CMD), 'error')
end

RegisterCommand(CMD, function(src)
	src = tonumber(src) or 0
	if src <= 0 then
		print(('[%s] %s'):format(RES, L('cmd_console_usage', CMD)))
		return
	end
	if not hasAccess(src) then return deny(src) end
	TriggerClientEvent('dev_propattacheditor:toggle', src)
end, false)

print(('[%s] %s'):format(RES, L('ready', CMD, BRAND)))
