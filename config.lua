-- dev_propattacheditor — Balkan Vice Roleplay: standalone vizuelni alat za kačenje propova na ped kosti.
-- Nema obaveznih zavisnosti: radi na svakom VI:MP serveru (vimp-notify je opcion).
Config = {}

Config.Brand = 'Balkan Vice Roleplay'
Config.Eyebrow = '' -- prazno = automatski po jeziku (EN: DEV TOOL · BALKAN VICE / SR: DEV ALAT · BALKAN VICE)
Config.ResourceTag = 'Balkan Vice Roleplay — Prop Editor'

Config.Language = 'en'             -- 'en' = English (default), 'sr' = Serbian; prihvata i 'english'/'serbian'
Config.Command = 'pattach'         -- komanda koja otvara/zatvara editor (bez kosnice)
Config.AdminOnly = true             -- false = svaki igrač može da otvori (samo za lokalni dev server)
Config.AdminAces = {                -- dovoljan je bilo koji ACE (kada je AdminOnly = true)
	'command',
	'balkan.admin',
	'propattacheditor.admin',
}
Config.NotifyResource = 'vimp-notify' -- opciono; ako resurs nije pokrenut, poruke idu u konzolu/chat

Config.MaxProps = 10
Config.DefaultModel = 'prop_am_weedwacker_01a'
Config.DefaultBone = 'SKEL_R_Hand'

-- GTA VI skelet koristi joaat32 tagove kostiju (lowercase naziv). GetEntityBoneIndexByName prima tag.
Config.Bones = {
	{ name = 'SKEL_ROOT', tag = 0x6686685C, label = 'Root (feet / base)', labelSr = 'Root (noge / osnova)' },
	{ name = 'SKEL_Pelvis', tag = 0x8133DE19, label = 'Pelvis / hips', labelSr = 'Karlica / kukovi' },
	{ name = 'SKEL_Spine_Root', tag = 0x9E0FB7AF, label = 'Spine root (waist)', labelSr = 'Koren kičme (struk)' },
	{ name = 'SKEL_Spine0', tag = 0x41E5D6A1, label = 'Spine 0 — lower abdomen', labelSr = 'Kičma 0 — donji stomak' },
	{ name = 'SKEL_Spine1', tag = 0xE07293B0, label = 'Spine 1 — abdomen / waist', labelSr = 'Kičma 1 — stomak / struk' },
	{ name = 'SKEL_Spine2', tag = 0xF242374F, label = 'Spine 2 — abdomen / belly', labelSr = 'Kičma 2 — stomak / trbuh' },
	{ name = 'SKEL_Spine3', tag = 0x2B3FA955, label = 'Spine 3 — chest', labelSr = 'Kičma 3 — grudi' },
	{ name = 'SKEL_Spine4', tag = 0xFA0CC6E4, label = 'Spine 4 — upper chest', labelSr = 'Kičma 4 — gornje grudi' },
	{ name = 'SKEL_Spine5', tag = 0xA54D1D66, label = 'Spine 5 — top of chest', labelSr = 'Kičma 5 — gornji deo grudi' },
	{ name = 'SKEL_Spine6', tag = 0xA78F21EA, label = 'Spine 6 — base of neck', labelSr = 'Kičma 6 — baza vrata' },
	{ name = 'SKEL_Neck0', tag = 0x216B0232, label = 'Neck 0', labelSr = 'Vrat 0' },
	{ name = 'SKEL_Neck1', tag = 0x5F057D66, label = 'Neck 1', labelSr = 'Vrat 1' },
	{ name = 'SKEL_Neck2', tag = 0x4F97DE8B, label = 'Neck 2', labelSr = 'Vrat 2' },
	{ name = 'SKEL_Head', tag = 0x34C53E77, label = 'Head', labelSr = 'Glava' },
	{ name = 'SKEL_L_Clavicle', tag = 0xFB61FBB5, label = 'Left shoulder / clavicle', labelSr = 'Levo rame / klavikula' },
	{ name = 'SKEL_L_UpperArm', tag = 0x3363E579, label = 'Left upper arm', labelSr = 'Leva nadlaktica' },
	{ name = 'SKEL_L_Forearm', tag = 0x052EA8FA, label = 'Left forearm', labelSr = 'Leva podlaktica' },
	{ name = 'SKEL_L_Hand', tag = 0xA49BBD43, label = 'Left hand', labelSr = 'Leva šaka' },
	{ name = 'SKEL_R_Clavicle', tag = 0xB13045DC, label = 'Right shoulder / clavicle', labelSr = 'Desno rame / klavikula' },
	{ name = 'SKEL_R_UpperArm', tag = 0x0295D8F8, label = 'Right upper arm', labelSr = 'Desna nadlaktica' },
	{ name = 'SKEL_R_Forearm', tag = 0xB409B89D, label = 'Right forearm', labelSr = 'Desna podlaktica' },
	{ name = 'SKEL_R_Hand', tag = 0xB35ABA83, label = 'Right hand', labelSr = 'Desna šaka' },
	{ name = 'SKEL_L_Thigh', tag = 0x3314F242, label = 'Left thigh', labelSr = 'Leva butina' },
	{ name = 'SKEL_L_Calf', tag = 0xAF6F89C0, label = 'Left calf', labelSr = 'Leva potkolenica' },
	{ name = 'SKEL_L_Foot', tag = 0x3EC3BB37, label = 'Left foot', labelSr = 'Levo stopalo' },
	{ name = 'SKEL_L_Toe0', tag = 0x7E92B994, label = 'Left toe', labelSr = 'Prsti levog stopala' },
	{ name = 'SKEL_R_Thigh', tag = 0x364E7F26, label = 'Right thigh', labelSr = 'Desna butina' },
	{ name = 'SKEL_R_Calf', tag = 0xD1BD2D01, label = 'Right calf', labelSr = 'Desna potkolenica' },
	{ name = 'SKEL_R_Foot', tag = 0xAFCE3373, label = 'Right foot', labelSr = 'Desno stopalo' },
	{ name = 'SKEL_R_Toe0', tag = 0xC5AE0503, label = 'Right toe', labelSr = 'Prsti desnog stopala' },
	{ name = 'PH_L_Hand', tag = 0x3331F5D7, label = 'PH left hand (prop helper bone)', labelSr = 'PH leva ruka (pomoćna kost za prop)' },
	{ name = 'PH_R_Hand', tag = 0x81D2D8BE, label = 'PH right hand (prop helper bone)', labelSr = 'PH desna ruka (pomoćna kost za prop)' },
}

Config.Camera = {
	enabled = true,
	yaw = 180.0,     -- stepeni oko igrača (180 = ispred lica)
	pitch = 12.0,    -- stepeni gore
	dist = 2.6,      -- metara od igrača
	fov = 45.0,
	height = 1.15,   -- koliko iznad koordinata igrača je centar kamere
	minDist = 0.8,
	maxDist = 8.0,
	minPitch = -25.0,
	maxPitch = 70.0,
}

Config.Steps = {
	pos = { 0.005, 0.01, 0.025, 0.05, 0.1, 0.25 },
	rot = { 0.5, 1.0, 2.5, 5.0, 15.0, 45.0 },
}

Config.HistoryLimit = 60
Config.HistoryCoalesceMs = 420

-- Podrazumevani scenario za preview (nađen u vimp-trainer listi scena).
Config.DefaultScenario = {
	hash = 0x44A13EDA,
	name = 'Stand Weed Wacker Ground (Male)',
}
