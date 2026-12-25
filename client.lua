-- dev_propattacheditor, client: vizuelni editor za kačenje propova na ped kosti.
-- Komanda /pattach (server proverava admin ACE). Editor drži NUI panel, živi preview propova,
-- orbit kameru, animacije, istoriju izmena, čuvanje scene (KVP) i izvoz podataka.
local RES = GetCurrentResourceName()

local sessionActive, panelOpen, testMode = false, false, false
local props = {}
local selected = 0
local nextPropId = 1
local defaultScenario = Config.DefaultScenario or { hash = 0x44A13EDA, name = 'Stand Weed Wacker Ground (Male)' }
local animState = { mode = 'anim', dict = '', name = '', speed = 1.0, playing = false, scenarioHash = defaultScenario.hash, scenarioName = defaultScenario.name }
local camState = {}
local cam, camNeedsRender, camRendering = nil, false, false
local history, histIndex, lastHistoryAt = {}, 0, 0

local function copyTable(t)
	local out = {}
	if type(t) ~= 'table' then return out end
	for k, v in pairs(t) do
		if type(v) == 'table' then out[k] = copyTable(v) else out[k] = v end
	end
	return out
end

for k, v in pairs(Config.Camera or {}) do camState[k] = v end

local function send(msg)
	if type(SendNUIMessage) == 'function' then SendNUIMessage(msg) end
end

local function toast(text, ok)
	send({ type = 'toast', text = tostring(text or ''), ok = ok == true })
end

local function notify(text, kind)
	if type(text) ~= 'string' or text == '' then return end
	local notifyRes = tostring(Config.NotifyResource or '')
	if notifyRes ~= '' and type(GetResourceState) == 'function' and GetResourceState(notifyRes) == 'started' then
		local ok = pcall(function() exports[notifyRes]:Notify(text, kind or 'info', 5000, Config.ResourceTag or 'Prop Editor') end)
		if ok then return end
	end
	print(('[%s] %s'):format(RES, text))
end

local function trim(v)
	v = tostring(v or '')
	return (v:gsub('^%s+', ''):gsub('%s+$', ''))
end

local function parseModel(raw)
	if type(raw) == 'number' then
		if raw ~= 0 then return raw end
		return nil
	end
	local s = trim(raw)
	if s == '' then return nil end
	local hex = s:match('^0[xX](%x+)$')
	if hex then
		local n = tonumber(hex, 16)
		if n and n ~= 0 then return n end
		return nil
	end
	if type(GetModelKey) == 'function' then
		local ok, key = pcall(GetModelKey, s)
		if ok and key then
			if type(key) == 'string' then
				local h = key:match('^0[xX](%x+)$')
				key = h and tonumber(h, 16) or tonumber(key)
			end
			if type(key) == 'number' and key ~= 0 then return key end
		end
	end
	return nil
end

local function loadModelKey(key)
	if type(RequestModel) ~= 'function' or type(HasModelLoaded) ~= 'function' then return true end
	if type(IsModelValid) == 'function' then
		local okV, valid = pcall(IsModelValid, key)
		if okV and valid == false then return false end
	end
	pcall(RequestModel, key, false)
	for _ = 1, 60 do
		local ok, loaded = pcall(HasModelLoaded, key)
		if ok and loaded == true then return true end
		Wait(50)
	end
	return false
end

local function findBoneConfig(keyOrName)
	for _, b in ipairs(Config.Bones or {}) do
		if b.name == keyOrName or b.tag == keyOrName then return b end
	end
	return nil
end

local function defaultBone()
	local b = findBoneConfig(Config.DefaultBone)
	if b then return b.name, b.tag end
	return 'SKEL_R_Hand', 0xB35ABA83
end

local function resolveBoneTag(ped, tag)
	tag = tonumber(tag)
	if not tag or tag == 0 then return nil end
	if type(GetEntityBoneIndexByName) == 'function' then
		local ok, b = pcall(GetEntityBoneIndexByName, ped, tag)
		if ok and type(b) == 'number' and b > 0 then return b end
	end
	if type(GetPedBoneIndex) == 'function' then
		local ok, b = pcall(GetPedBoneIndex, ped, tag)
		if ok and type(b) == 'number' and b > 0 then return b end
	end
	return nil
end

local function attachProp(prop)
	if not prop then return false end
	local ped = PlayerPedId()
	if not ped or ped == 0 or not DoesEntityExist(ped) then return false end
	if not prop.obj or prop.obj == 0 or not DoesEntityExist(prop.obj) then return false end
	if type(AttachEntityToEntity) ~= 'function' then return false end
	local bone = resolveBoneTag(ped, prop.boneTag) or 0
	prop.boneIndex = bone
	if type(SetEntityCollision) == 'function' then pcall(SetEntityCollision, prop.obj, false, false, false) end
	local ok = pcall(AttachEntityToEntity, prop.obj, ped, bone,
		vector3((tonumber(prop.x) or 0.0) + 0.0, (tonumber(prop.y) or 0.0) + 0.0, (tonumber(prop.z) or 0.0) + 0.0),
		vector3((tonumber(prop.rx) or 0.0) + 0.0, (tonumber(prop.ry) or 0.0) + 0.0, (tonumber(prop.rz) or 0.0) + 0.0),
		true, true, false, false, 0)
	return ok
end

local function createPropObject(prop)
	if not prop or prop.spawning then return false end
	prop.spawning = true
	local key = parseModel(prop.model)
	if not key then prop.spawning = false; return false end
	if not loadModelKey(key) then prop.spawning = false; return false end
	local ped = PlayerPedId()
	local c = (ped ~= 0 and DoesEntityExist(ped)) and GetEntityCoords(ped, false) or nil
	local ox = c and c.x or 0.0
	local oy = c and c.y or 0.0
	local oz = (c and c.z or 0.0) + 1.2
	if type(CreateObject) ~= 'function' then prop.spawning = false; return false end
	local ok, obj = pcall(CreateObject, key, ox, oy, oz, false, false, true)
	prop.spawning = false
	if not ok or not obj or obj == 0 or not DoesEntityExist(obj) then return false end
	prop.obj = obj
	if type(SetEntityAsMissionEntity) == 'function' then pcall(SetEntityAsMissionEntity, obj, true, true) end
	if type(SetEntityCollision) == 'function' then pcall(SetEntityCollision, obj, false, false, false) end
	attachProp(prop)
	return true
end

local function ensurePropObject(prop)
	if not prop or not sessionActive then return false end
	if prop.obj and prop.obj ~= 0 and DoesEntityExist(prop.obj) then
		return true
	end
	return createPropObject(prop)
end

local function destroyPropObject(prop)
	if prop and prop.obj and prop.obj ~= 0 then
		if DoesEntityExist(prop.obj) then
			if type(DetachEntity) == 'function' then pcall(DetachEntity, prop.obj, true, true) end
			pcall(DeleteEntity, prop.obj)
		end
	end
	if prop then prop.obj = 0 end
end

local function publicProps()
	local out = {}
	for i, p in ipairs(props) do
		out[i] = {
			id = p.id, model = p.model, boneName = p.boneName, boneTag = p.boneTag, boneIndex = p.boneIndex,
			x = p.x, y = p.y, z = p.z, rx = p.rx, ry = p.ry, rz = p.rz,
		}
	end
	return out
end

local function sendScenarios()
	local data = Config.Scenarios
	if type(data) ~= 'table' then send({ type = 'scenarios', groups = {}, list = {} }); return end
	local list = {}
	for i, a in ipairs(data.anims or {}) do
		list[i] = { n = tostring(a.name or ''), h = tonumber(a.hash) or 0, g = tonumber(a.group) or 1 }
	end
	send({ type = 'scenarios', groups = data.groups or {}, list = list })
end

local function sendState()
	selected = math.max(0, math.min(selected, #props))
	send({
		type = 'state',
		sessionActive = sessionActive, panelOpen = panelOpen, testMode = testMode,
		selected = selected, props = publicProps(), bones = Config.Bones or {},
		anim = animState, cam = camState,
		defaultScenario = defaultScenario,
		animCategories = Config.AnimCategories or {},
		propCatalog = Config.PropCatalog or {},
		lang = LocaleCode(),
		brand = Config.Brand or 'Balkan Vice Roleplay',
		eyebrow = (Config.Eyebrow and tostring(Config.Eyebrow) ~= '') and tostring(Config.Eyebrow) or L('eyebrow'),
		command = tostring(Config.Command or 'pattach'):gsub('^/', ''),
		steps = Config.Steps or {},
		defaultModel = Config.DefaultModel, defaultBone = Config.DefaultBone,
		history = { canUndo = histIndex > 1, canRedo = histIndex < #history, index = histIndex, count = #history },
		maxProps = Config.MaxProps or 10,
	})
end

local function snapshotProps()
	local out = {}
	for i, p in ipairs(props) do
		out[i] = {
			id = p.id, model = p.model, boneName = p.boneName, boneTag = p.boneTag,
			x = p.x, y = p.y, z = p.z, rx = p.rx, ry = p.ry, rz = p.rz,
		}
	end
	return out
end

local function recordHistory(coalesce)
	if not sessionActive then return end
	local now = GetGameTimer()
	local snap = snapshotProps()
	if coalesce and histIndex == #history and histIndex > 0 and now - lastHistoryAt < (Config.HistoryCoalesceMs or 420) then
		history[histIndex] = snap
	else
		if histIndex < #history then
			for i = #history, histIndex + 1, -1 do history[i] = nil end
		end
		history[#history + 1] = snap
		local limit = tonumber(Config.HistoryLimit) or 60
		if #history > limit then table.remove(history, 1) end
		histIndex = #history
	end
	lastHistoryAt = now
end

local function applySnapshot(snap)
	for _, p in ipairs(props) do destroyPropObject(p) end
	props = {}
	for i, s in ipairs(snap or {}) do
		local p = {
			id = tonumber(s.id) or (i + 0), model = tostring(s.model or Config.DefaultModel),
			boneName = tostring(s.boneName or 'SKEL_R_Hand'), boneTag = tonumber(s.boneTag) or 0xB35ABA83,
			x = tonumber(s.x) or 0.0, y = tonumber(s.y) or 0.0, z = tonumber(s.z) or 0.0,
			rx = tonumber(s.rx) or 0.0, ry = tonumber(s.ry) or 0.0, rz = tonumber(s.rz) or 0.0,
			obj = 0, spawning = false, boneIndex = 0,
		}
		props[#props + 1] = p
		if p.id >= nextPropId then nextPropId = p.id + 1 end
		if sessionActive then ensurePropObject(p) end
	end
	if #props == 0 then selected = 0 else selected = math.max(1, math.min(selected, #props)) end
end

-- ---- Kamera ---------------------------------------------------------------------------------------
local function ensureCam()
	if cam and type(DoesCamExist) == 'function' then
		local ok, exists = pcall(DoesCamExist, cam)
		if ok and exists then return cam end
	end
	cam = nil
	if type(CreateCamera) == 'function' then
		local ok, c = pcall(CreateCamera, 'DEFAULT_SCRIPTED_CAMERA', false)
		if ok and c and c ~= 0 then cam = c; camNeedsRender = true; return cam end
	end
	if type(CreateCameraWithParams) == 'function' then
		local ok, c = pcall(CreateCameraWithParams, 0x019286A9, vector3(0.0, 0.0, 10.0), vector3(0.0, 0.0, 0.0), 45.0, false, 2)
		if ok and c and c ~= 0 then cam = c; camNeedsRender = true; return cam end
	end
	return nil
end

local function stopCameraRender()
	if camRendering and type(RenderScriptCams) == 'function' then
		pcall(RenderScriptCams, false, false, 0, true, false, 0)
	end
	camRendering = false
end

local function updateCamera()
	if not sessionActive or not camState.enabled then stopCameraRender(); return end
	local ped = PlayerPedId()
	if not ped or ped == 0 or not DoesEntityExist(ped) then return end
	local c = ensureCam()
	if not c then return end
	local pc = GetEntityCoords(ped, false)
	local tx, ty, tz = pc.x, pc.y, pc.z + (tonumber(Config.Camera.height) or 1.15)
	local yaw = math.rad(tonumber(camState.yaw) or 180.0)
	local pitch = math.rad(tonumber(camState.pitch) or 12.0)
	local dist = math.max(0.3, tonumber(camState.dist) or 2.6)
	local cx = tx + math.cos(pitch) * math.sin(yaw) * dist
	local cy = ty - math.cos(pitch) * math.cos(yaw) * dist
	local cz = tz + math.sin(pitch) * dist
	pcall(SetCamCoord, c, vector3(cx, cy, cz), false)
	pcall(SetCamFov, c, math.max(20.0, math.min(90.0, tonumber(camState.fov) or 45.0)))
	pcall(PointCamAtCoord, c, vector3(tx, ty, tz))
	if camNeedsRender or not camRendering then
		pcall(SetCamActive, c, true)
		pcall(RenderScriptCams, true, false, 0, true, false, 0)
		camNeedsRender = false
		camRendering = true
	end
end

local function destroyCamera()
	stopCameraRender()
	if cam and type(DestroyCam) == 'function' then
		local ok, exists = pcall(DoesCamExist, cam)
		if not ok or exists then pcall(DestroyCam, cam, false) end
	end
	cam = nil
end

local function stopAnim()
	animState.playing = false
	local ped = PlayerPedId()
	if ped ~= 0 then
		if type(ClearPedTasksImmediately) == 'function' then pcall(ClearPedTasksImmediately, ped, false, false) end
		if type(ClearPedTasks) == 'function' then pcall(ClearPedTasks, ped, false, false) end
	end
end

-- ---- Sesija / panel --------------------------------------------------------------------------------
local function addPropNow(model, boneName, boneTag)
	if #props >= (tonumber(Config.MaxProps) or 10) then
		toast(L('max_props', tostring(Config.MaxProps or 10)), false)
		return nil
	end
	local def = trim(model)
	if def == '' then def = Config.DefaultModel end
	if not parseModel(def) then toast(L('unknown_model', def), false); return nil end
	local defName, defTag = defaultBone()
	local prop = {
		id = nextPropId, model = def,
		boneName = boneName or defName, boneTag = tonumber(boneTag) or defTag,
		x = 0.0, y = 0.0, z = 0.0, rx = 0.0, ry = 0.0, rz = 0.0,
		obj = 0, spawning = false, boneIndex = 0,
	}
	nextPropId = nextPropId + 1
	props[#props + 1] = prop
	selected = #props
	if not ensurePropObject(prop) then
		table.remove(props, #props)
		selected = math.max(0, math.min(selected, #props))
		toast(L('prop_create_failed', def), false)
		return nil
	end
	return prop
end

local function startSession()
	if sessionActive then return end
	sessionActive, panelOpen, testMode = true, true, false
	props, selected, nextPropId = {}, 0, 1
	history, histIndex, lastHistoryAt = {}, 0, 0
	for k, v in pairs(Config.Camera or {}) do camState[k] = v end
	animState = { mode = 'anim', dict = '', name = '', speed = 1.0, playing = false, scenarioHash = defaultScenario.hash, scenarioName = defaultScenario.name }
	camNeedsRender = true
	addPropNow(Config.DefaultModel)
	recordHistory()
	if type(SetNuiFocus) == 'function' then pcall(SetNuiFocus, true, true) end
	sendScenarios()
	sendState()
end

local function closeSession(notifyNui)
	stopAnim()
	for _, p in ipairs(props) do destroyPropObject(p) end
	props, selected = {}, 0
	destroyCamera()
	sessionActive, panelOpen, testMode = false, false, false
	if type(SetNuiFocus) == 'function' then pcall(SetNuiFocus, false, false) end
	if notifyNui ~= false then sendState() end
end

local function setPanelOpen(openPanel)
	if not sessionActive then return end
	panelOpen = openPanel == true
	testMode = not panelOpen
	if type(SetNuiFocus) == 'function' then pcall(SetNuiFocus, panelOpen, panelOpen) end
	sendState()
end

local function saveScene()
	local data = { version = 1, props = snapshotProps(), anim = animState, cam = camState }
	if type(json) ~= 'table' or type(json.encode) ~= 'function' then toast(L('json_unavailable'), false); return end
	local raw = json.encode(data)
	local ok = pcall(SetResourceKvp, 'scene_v1', raw)
	toast(ok and L('scene_saved') or L('scene_save_failed'), ok)
end

local function loadScene()
	if type(GetResourceKvpString) ~= 'function' or type(json) ~= 'table' then toast(L('kvp_json_unavailable'), false); return end
	local okR, raw = pcall(GetResourceKvpString, 'scene_v1')
	if not okR or type(raw) ~= 'string' or raw == '' then toast(L('no_saved_scene'), false); return end
	local okJ, data = pcall(json.decode, raw)
	if not okJ or type(data) ~= 'table' or type(data.props) ~= 'table' then toast(L('saved_scene_invalid'), false); return end
	if sessionActive then
		applySnapshot(data.props)
		if type(data.cam) == 'table' then for k, v in pairs(data.cam) do camState[k] = v end end
		if type(data.anim) == 'table' then
			animState.mode = tostring(data.anim.mode or 'anim')
			animState.dict = tostring(data.anim.dict or '')
			animState.name = tostring(data.anim.name or '')
			animState.speed = tonumber(data.anim.speed) or 1.0
			animState.scenarioHash = tonumber(data.anim.scenarioHash) or defaultScenario.hash
			animState.scenarioName = tostring(data.anim.scenarioName or defaultScenario.name)
			animState.playing = false
		end
		recordHistory()
		sendState()
		toast(L('scene_loaded'), true)
	end
end

local function resetScene()
	for _, p in ipairs(props) do destroyPropObject(p) end
	props, selected = {}, 0
	stopAnim()
	addPropNow(Config.DefaultModel)
	recordHistory()
	sendState()
end

-- ---- NUI callbackovi ------------------------------------------------------------------------------
RegisterNUICallback('ready', function(_, cb)
	sendScenarios()
	sendState()
	cb({ ok = true })
end)

RegisterNUICallback('addProp', function(data, cb)
	cb({ ok = true })
	CreateThread(function()
		if not sessionActive then return end
		local model = type(data) == 'table' and tostring(data.model or '') or ''
		local prop = addPropNow(model)
		if prop then recordHistory(); sendState() end
	end)
end)

RegisterNUICallback('duplicateProp', function(_, cb)
	cb({ ok = true })
	CreateThread(function()
		if not sessionActive or not props[selected] then return end
		if #props >= (tonumber(Config.MaxProps) or 10) then toast(L('max_props_dup'), false); return end
		local src = props[selected]
		local prop = {
			id = nextPropId, model = src.model, boneName = src.boneName, boneTag = src.boneTag,
			x = src.x, y = src.y, z = src.z, rx = src.rx, ry = src.ry, rz = src.rz,
			obj = 0, spawning = false, boneIndex = 0,
		}
		nextPropId = nextPropId + 1
		props[#props + 1] = prop
		selected = #props
		if not ensurePropObject(prop) then
			table.remove(props, #props)
			selected = math.max(1, math.min(selected, #props))
			toast(L('clone_failed'), false)
			return
		end
		recordHistory()
		sendState()
	end)
end)

RegisterNUICallback('removeProp', function(_, cb)
	if not sessionActive then return cb({ ok = false }) end
	local p = props[selected]
	if p then destroyPropObject(p); table.remove(props, selected) end
	selected = #props == 0 and 0 or math.max(1, math.min(selected, #props))
	recordHistory()
	sendState()
	cb({ ok = true })
end)

RegisterNUICallback('selectProp', function(data, cb)
	if type(data) == 'table' then
		local idx = tonumber(data.index)
		if idx and props[idx] then selected = idx; sendState() end
	end
	cb({ ok = true })
end)

RegisterNUICallback('setPropModel', function(data, cb)
	cb({ ok = true })
	CreateThread(function()
		if not sessionActive or type(data) ~= 'table' then return end
		local idx = tonumber(data.index) or selected
		local p = props[idx]
		if not p then return end
		local model = trim(data.model)
		if model == '' or not parseModel(model) then toast(L('unknown_model', tostring(model)), false); return end
		destroyPropObject(p)
		p.model = model
		if not ensurePropObject(p) then
			toast(L('model_load_failed', model), false)
			-- vrati prethodni model ako je moguće
			sendState()
			return
		end
		selected = idx
		recordHistory()
		sendState()
	end)
end)

RegisterNUICallback('setBone', function(data, cb)
	if sessionActive and type(data) == 'table' then
		local idx = tonumber(data.index) or selected
		local p = props[idx]
		if p then
			local tag = tonumber(data.boneTag) or 0
			p.boneName = tostring(data.boneName or p.boneName or '')
			p.boneTag = tag
			attachProp(p)
			selected = idx
			recordHistory()
			sendState()
		end
	end
	cb({ ok = true })
end)

RegisterNUICallback('setTransform', function(data, cb)
	if sessionActive and type(data) == 'table' then
		local idx = tonumber(data.index) or selected
		local p = props[idx]
		if p then
			for _, field in ipairs({ 'x', 'y', 'z', 'rx', 'ry', 'rz' }) do
				if data[field] ~= nil and tonumber(data[field]) then p[field] = tonumber(data[field]) end
			end
			attachProp(p)
			recordHistory(true)
		end
	end
	cb({ ok = true })
end)

RegisterNUICallback('setCamera', function(data, cb)
	if type(data) == 'table' then
		if data.enabled ~= nil then camState.enabled = data.enabled == true end
		for _, field in ipairs({ 'yaw', 'pitch', 'dist', 'fov' }) do
			if data[field] ~= nil and tonumber(data[field]) then camState[field] = tonumber(data[field]) end
		end
		if camState.enabled then camNeedsRender = true end
		updateCamera()
	end
	cb({ ok = true })
end)

RegisterNUICallback('animPlay', function(data, cb)
	cb({ ok = true })
	CreateThread(function()
		if not sessionActive or type(data) ~= 'table' then return end
		local dict = trim(data.dict)
		local name = trim(data.name)
		animState.mode = 'anim'
		animState.dict, animState.name = dict, name
		animState.speed = math.max(0.1, math.min(4.0, tonumber(data.speed) or 1.0))
		if dict == '' or name == '' then
			stopAnim()
			sendState()
			toast(L('anim_enter'), false)
			return
		end
		local dictHash = dict
		if type(GetHashKey) == 'function' then
			local okH, h = pcall(GetHashKey, dict)
			if okH and h and h ~= 0 then dictHash = h end
		end
		if type(DoesAnimDictExist) == 'function' then
			local okE, exists = pcall(DoesAnimDictExist, dictHash)
			if okE and exists == false then
				animState.playing = false
				toast(L('anim_dict_missing', dict), false)
				sendState()
				return
			end
		end
		local loaded = false
		if type(RequestAnimDict) == 'function' and type(HasAnimDictLoaded) == 'function' then
			pcall(RequestAnimDict, dictHash)
			for _ = 1, 60 do
				local okL, isLoaded = pcall(HasAnimDictLoaded, dictHash)
				if okL and isLoaded == true then loaded = true; break end
				Wait(50)
			end
		else
			loaded = true
		end
		if not loaded then
			animState.playing = false
			toast(L('anim_dict_load_failed', dict), false)
			sendState()
			return
		end
		local ped = PlayerPedId()
		if ped == 0 or type(TaskPlayAnim) ~= 'function' then
			animState.playing = false
			toast(L('task_play_anim_unavailable'), false)
			sendState()
			return
		end
		-- Prvo očisti prethodni task, pa pusti animaciju sa istim parametrima kao VI:MP emote primer (8.0, -8.0, -1).
		if type(ClearPedTasksImmediately) == 'function' then pcall(ClearPedTasksImmediately, ped, false, false) end
		if type(ClearPedTasks) == 'function' then pcall(ClearPedTasks, ped, false, false) end
		Wait(80)
		local okCall, okPlay, reason = pcall(TaskPlayAnim, ped, dictHash, name, 8.0, -8.0, -1)
		animState.playing = okCall and okPlay == true
		if animState.playing then
			toast(L('anim_started'), true)
		else
			toast(L('anim_start_failed', tostring(reason or okPlay or okCall)), false)
		end
		sendState()
	end)
end)

RegisterNUICallback('scenarioPlay', function(data, cb)
	cb({ ok = true })
	CreateThread(function()
		if not sessionActive or type(data) ~= 'table' then return end
		local rawHash = data.hash
		local hash = tonumber(rawHash)
		if not hash and type(rawHash) == 'string' then
			local hex = rawHash:match('^%s*0[xX](%x+)%s*$')
			hash = hex and tonumber(hex, 16) or tonumber(rawHash)
		end
		local scenName = trim(data.name or '')
		animState.mode = 'scenario'
		animState.scenarioHash = hash or defaultScenario.hash
		animState.scenarioName = scenName ~= '' and scenName or defaultScenario.name
		local ped = PlayerPedId()
		if not hash or hash == 0 then
			animState.playing = false
			toast(L('invalid_scenario_hash'), false)
			sendState()
			return
		end
		if ped == 0 or type(TaskStartScenarioInPlaceHash) ~= 'function' then
			animState.playing = false
			toast(L('scenario_unavailable'), false)
			sendState()
			return
		end
		if type(ClearPedTasksImmediately) == 'function' then pcall(ClearPedTasksImmediately, ped, false, false) end
		if type(ClearPedTasks) == 'function' then pcall(ClearPedTasks, ped, false, false) end
		Wait(80)
		local okCall, okPlay, reason = pcall(TaskStartScenarioInPlaceHash, ped, hash, -1, true, false, 0, false)
		animState.playing = okCall and okPlay ~= false
		if animState.playing then
			toast(L('scenario_started', animState.scenarioName, hash), true)
		else
			toast(L('scenario_failed', tostring(reason or okPlay or okCall)), false)
		end
		sendState()
	end)
end)

RegisterNUICallback('animStop', function(_, cb)
	stopAnim()
	sendState()
	cb({ ok = true })
end)

RegisterNUICallback('undo', function(_, cb)
	cb({ ok = true })
	CreateThread(function()
		if sessionActive and histIndex > 1 then
			histIndex = histIndex - 1
			applySnapshot(history[histIndex])
			sendState()
		end
	end)
end)

RegisterNUICallback('redo', function(_, cb)
	cb({ ok = true })
	CreateThread(function()
		if sessionActive and histIndex < #history then
			histIndex = histIndex + 1
			applySnapshot(history[histIndex])
			sendState()
		end
	end)
end)

RegisterNUICallback('saveScene', function(_, cb)
	saveScene()
	cb({ ok = true })
end)

RegisterNUICallback('loadScene', function(_, cb)
	cb({ ok = true })
	CreateThread(function() loadScene() end)
end)

RegisterNUICallback('resetScene', function(_, cb)
	cb({ ok = true })
	CreateThread(function()
		if sessionActive then resetScene() end
	end)
end)

RegisterNUICallback('testMode', function(data, cb)
	if sessionActive then
		local hide = not (type(data) == 'table' and data.on == false)
		setPanelOpen(not hide)
	end
	cb({ ok = true })
end)

RegisterNUICallback('closeSession', function(_, cb)
	closeSession(true)
	cb({ ok = true })
end)

-- ---- Pretraga animacija iz ragetools/vi-data kataloga (TSV po kategorijama) ------------------------
local animCache = {}

local function findAnimCategory(id)
	for _, c in ipairs(Config.AnimCategories or {}) do
		if c.id == id then return c end
	end
	return nil
end

local function loadAnimCategory(cat)
	if not cat then return nil end
	if animCache[cat.id] then return animCache[cat.id] end
	if type(LoadResourceFile) ~= 'function' then return nil end
	local ok, content = pcall(LoadResourceFile, RES, cat.file)
	if not ok or type(content) ~= 'string' or content == '' then return nil end
	animCache[cat.id] = content
	return content
end

local function searchAnimations(categoryId, query, limit)
	local cat = findAnimCategory(tostring(categoryId or ''))
	if not cat then return {} end
	local content = loadAnimCategory(cat)
	if not content then return {} end
	query = trim(query):lower()
	limit = math.max(10, math.min(250, tonumber(limit) or 150))
	local out = {}
	for line in content:gmatch('[^\n]+') do
		local dict, clip, dur = line:match('^([^\t]+)\t([^\t]+)\t([^\t]*)$')
		if dict then
			if query == '' or dict:lower():find(query, 1, true) or clip:lower():find(query, 1, true) then
				out[#out + 1] = { dict = dict, clip = clip, dur = tonumber(dur) or 0 }
				if #out >= limit then break end
			end
		end
	end
	return out
end

RegisterNUICallback('searchAnims', function(data, cb)
	if type(data) ~= 'table' then return cb({ ok = false, items = {} }) end
	local items = searchAnimations(data.category, data.query, data.limit)
	cb({ ok = true, items = items, category = tostring(data.category or '') })
end)

-- ---- Pretraga svih prop/object modela iz ragetools/vi-data kataloga (data/props.tsv) -----------------
local propRowsCache = nil

local function loadPropRows()
	if propRowsCache then return propRowsCache end
	propRowsCache = {}
	local meta = Config.PropCatalog
	if type(meta) ~= 'table' or type(meta.file) ~= 'string' then return propRowsCache end
	if type(LoadResourceFile) ~= 'function' then return propRowsCache end
	local ok, content = pcall(LoadResourceFile, RES, meta.file)
	if not ok or type(content) ~= 'string' or content == '' then return propRowsCache end
	for line in content:gmatch('[^\n]+') do
		local name, group, kind = line:match('^([^\t]+)\t([^\t]+)\t([^\t]*)$')
		if name then
			propRowsCache[#propRowsCache + 1] = { name = name, group = group, kind = kind or '' }
		end
	end
	return propRowsCache
end

local function searchObjects(groupId, query, limit)
	local rows = loadPropRows()
	groupId = trim(groupId)
	query = trim(query):lower()
	limit = math.max(1, math.min(500, tonumber(limit) or 150))
	local tokens = {}
	for tok in query:gmatch('%S+') do tokens[#tokens + 1] = tok end
	local out, total = {}, 0
	for _, r in ipairs(rows) do
		if groupId == '' or r.group == groupId then
			local matched = true
			if #tokens > 0 then
				local hay = (r.name .. ' ' .. r.group):lower()
				for _, tok in ipairs(tokens) do
					if not hay:find(tok, 1, true) then matched = false; break end
				end
			end
			if matched then
				total = total + 1
				if #out < limit then
					out[#out + 1] = { name = r.name, group = r.group, kind = r.kind }
				end
			end
		end
	end
	return out, total
end

RegisterNUICallback('searchProps', function(data, cb)
	if type(data) ~= 'table' then return cb({ ok = false, items = {}, total = 0 }) end
	local items, total = searchObjects(data.group, data.query, data.limit)
	cb({ ok = true, items = items, total = total })
end)

RegisterNUICallback('copy', function(data, cb)
	if type(data) == 'table' then
		local text = tostring(data.text or '')
		if text ~= '' then
			print(('[%s] %s'):format(RES, L('export_log', tostring(data.format or 'lua'), text)))
		end
	end
	cb({ ok = true })
end)

-- ---- Komanda / sesija -----------------------------------------------------------------------------
RegisterNetEvent('dev_propattacheditor:toggle', function()
	if not sessionActive then
		CreateThread(function() startSession() end)
	elseif not panelOpen then
		setPanelOpen(true)
	else
		closeSession(true)
	end
end)

-- ---- Glavna petlja: kamera + održavanje propova ----------------------------------------------------
CreateThread(function()
	local tick = 0
	while true do
		Wait(45)
		tick = tick + 1
		if sessionActive then
			updateCamera()
			if tick % 4 == 0 then
				local ped = PlayerPedId()
				if ped ~= 0 and DoesEntityExist(ped) then
					for _, p in ipairs(props) do
						if not p.obj or p.obj == 0 or not DoesEntityExist(p.obj) then
							if not p.spawning then
								CreateThread(function()
									if ensurePropObject(p) and panelOpen then sendState() end
								end)
							end
						else
							local attached = false
							if type(IsEntityAttachedToEntity) == 'function' then
								local ok, a = pcall(IsEntityAttachedToEntity, p.obj, ped)
								attached = ok and a == true
							end
							if not attached then attachProp(p) end
						end
					end
				end
			end
		end
	end
end)

AddEventHandler('onClientResourceStop', function(resource)
	if resource ~= RES then return end
	stopAnim()
	for _, p in ipairs(props) do destroyPropObject(p) end
	props = {}
	destroyCamera()
	if type(SetNuiFocus) == 'function' then pcall(SetNuiFocus, false, false) end
end)
